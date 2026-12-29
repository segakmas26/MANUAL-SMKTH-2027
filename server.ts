import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { ensureSeeded, getDb, getSchoolProfileData } from './server/db.ts';
import {
  attachOptionalUser,
  hashPassword,
  requireAuth,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
  type AppRole,
} from './server/auth.ts';
import { answerManualQuestion, suggestAdditionalDutiesWithAI } from './server/gemini.ts';
import {
  generateLetterDocxBuffer,
  generateLetterPdfBuffer,
  generateLettersZipBuffer,
  generateMergedOfficialLettersPdfBuffer,
  generateOfficialLetterDocxBuffer,
  generateOfficialLetterPdfBuffer,
  generateOfficialLettersPdfZipBuffer,
  generateOfficialLettersZipBuffer,
  type LetterRecordForExport,
} from './server/letterExport.ts';
import {
  buildOfficialLetterForTeacher,
  buildOfficialLetterWithAI,
  type OfficialLetterData,
} from './server/officialLetter.ts';
import {
  comparePdfAgainstVerificationDoc,
  extractDocumentBuffer,
  extractPdfPagesFromFile,
  getCanonicalPdfPath,
} from './server/data/manualExtractor.ts';
import { runSystemAcceptanceTests } from './server/tests/acceptanceRunner.ts';
import { runPhase2AccuracyTests } from './server/tests/phase2AccuracyRunner.ts';
import {
  runPhase3ChatbotTests,
  runTanyaManual21StatisticsTests,
} from './server/tests/phase3ChatbotRunner.ts';
import { runBenchmark50Suite } from './server/tests/benchmarkRunner.ts';
import {
  getIngestionProgress,
  resumePhasedIngestion,
  startPhasedIngestion,
  stopPhasedIngestion,
} from './server/ingestionEngine.ts';
import {
  generateExportFile,
  type ExportCategory,
  type ExportFormat,
} from './server/dataExport.ts';
import { registerSmartLetterRoutes } from './server/smartLetterRoutes.ts';
import { runSmartLetterQaTests } from './server/tests/smartLetterQaRunner.ts';

const parsedPort = Number(process.env.PORT);
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.pdf' || ext === '.docx' || ext === '.doc') {
      cb(null, true);
    } else {
      cb(new Error('Hanya fail .pdf, .docx, atau .doc dibenarkan.'));
    }
  },
});

function logAudit(
  actor: { id?: string | null; fullName: string; role: string },
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown> = {}
) {
  const db = getDb();
  db.prepare(
    `INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    actor.id || null,
    actor.fullName,
    actor.role,
    action,
    targetType,
    targetId,
    JSON.stringify(details)
  );
}

async function startServer() {
  await ensureSeeded();
  const db = getDb();
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '5mb' }));
  app.use(attachOptionalUser);

  // =========================================================================
  // HEALTH & AUTHENTICATION (Server-side scrypt + Signed HMAC Bearer Tokens)
  // =========================================================================
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'e-MANUAL360 AI', school: 'SMK TERIANG HILIR 2027' });
  });

  app.get('/api/auth/status', (req: AuthenticatedRequest, res) => {
    const superAdminCount = (
      db.prepare(`SELECT COUNT(*) as c FROM profiles WHERE role = 'SUPER_ADMIN' AND is_active = 1`).get() as { c: number }
    ).c;
    const totalProfiles = (db.prepare(`SELECT COUNT(*) as c FROM profiles`).get() as { c: number }).c;
    res.json({
      bootstrapRequired: superAdminCount === 0,
      totalProfiles,
      user: req.user || null,
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const { fullName, email, password, bootstrapPasscode } = req.body || {};
    const existingSuperAdmin = (
      db.prepare(`SELECT COUNT(*) as c FROM profiles WHERE role = 'SUPER_ADMIN' AND is_active = 1`).get() as { c: number }
    ).c;

    const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE;
    if (existingSuperAdmin > 0) {
      if (!envPasscode || bootstrapPasscode !== envPasscode) {
        res.status(409).json({
          error: 'Akaun Super Admin telah diaktifkan. Sila log masuk atau hubungi Super Admin sedia ada.',
        });
        return;
      }
    }

    if (!fullName || !email || !password || String(password).length < 6) {
      res.status(400).json({ error: 'Nama penuh, e-mel, dan kata laluan (minimum 6 aksara) diperlukan.' });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const dup = db.prepare(`SELECT id FROM profiles WHERE email = ?`).get(cleanEmail);
    if (dup) {
      res.status(409).json({ error: 'E-mel ini telah didaftarkan.' });
      return;
    }

    const id = crypto.randomUUID();
    const passwordHash = hashPassword(String(password));
    db.prepare(
      `INSERT INTO profiles (id, full_name, email, password_hash, role, teacher_id, is_active)
       VALUES (?, ?, ?, ?, 'SUPER_ADMIN', NULL, 1)`
    ).run(id, String(fullName).trim(), cleanEmail, passwordHash);

    const authUser = {
      id,
      email: cleanEmail,
      fullName: String(fullName).trim(),
      role: 'SUPER_ADMIN' as AppRole,
      teacherId: null,
    };
    const token = signSessionToken(authUser);
    logAudit(authUser, 'SUPER_ADMIN_SETUP', 'profiles', id, { email: cleanEmail });
    res.status(201).json({ token, user: authUser });
  });

  app.post('/api/auth/register', (_req, res) => {
    res.status(403).json({
      error:
        'Pendaftaran akaun guru telah dimatikan. Semua guru boleh menggunakan aplikasi tanpa log masuk; log masuk hanya untuk Pentadbir.',
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      res.status(400).json({ error: 'E-mel dan kata laluan diperlukan.' });
      return;
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const row = db
      .prepare(`SELECT id, full_name, email, password_hash, role, teacher_id, is_active FROM profiles WHERE email = ?`)
      .get(cleanEmail) as
      | {
          id: string;
          full_name: string;
          email: string;
          password_hash: string;
          role: AppRole;
          teacher_id: string | null;
          is_active: number;
        }
      | undefined;

    if (!row || !row.is_active || !verifyPassword(String(password), row.password_hash)) {
      res.status(401).json({ error: 'E-mel atau kata laluan tidak sah.' });
      return;
    }

    if (!['SUPER_ADMIN', 'ADMIN', 'PENTADBIR'].includes(row.role)) {
      res.status(403).json({
        error:
          'Log masuk hanya dibenarkan untuk akaun Admin. Guru boleh terus menggunakan aplikasi tanpa log masuk.',
      });
      return;
    }

    const authUser = {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      role: row.role,
      teacherId: row.teacher_id,
    };
    const token = signSessionToken(authUser);
    logAudit(authUser, 'USER_LOGIN', 'profiles', row.id);
    res.json({ token, user: authUser });
  });

  // =========================================================================
  // DASHBOARD & NOTIFICATIONS
  // =========================================================================
  app.get('/api/dashboard', (_req, res) => {
    const counts = {
      teachers: (db.prepare(`SELECT COUNT(*) as c FROM teachers`).get() as { c: number }).c,
      staff: (db.prepare(`SELECT COUNT(*) as c FROM staff`).get() as { c: number }).c,
      committees: (db.prepare(`SELECT COUNT(*) as c FROM committees`).get() as { c: number }).c,
      portfolios: (db.prepare(`SELECT COUNT(*) as c FROM teacher_portfolios`).get() as { c: number }).c,
      events: (db.prepare(`SELECT COUNT(*) as c FROM school_events`).get() as { c: number }).c,
      sections: (db.prepare(`SELECT COUNT(*) as c FROM manual_sections`).get() as { c: number }).c,
      letters: (db.prepare(`SELECT COUNT(*) as c FROM generated_letters`).get() as { c: number }).c,
      lettersApproved: (
        db.prepare(`SELECT COUNT(*) as c FROM generated_letters WHERE status = 'DILULUSKAN'`).get() as { c: number }
      ).c,
      pendingVerifications: (
        db.prepare(`SELECT COUNT(*) as c FROM admin_approvals WHERE status IN ('Belum disemak', 'PERLU PENGESAHAN')`).get() as {
          c: number;
        }
      ).c,
    };

    const bidangStats = db
      .prepare(
        `SELECT unit_bidang as bidang, COUNT(*) as count FROM teachers GROUP BY unit_bidang ORDER BY count DESC`
      )
      .all();

    const committeeStats = db
      .prepare(
        `SELECT category, COUNT(*) as count FROM committees GROUP BY category ORDER BY count DESC`
      )
      .all();

    const upcomingEvents = db
      .prepare(
        `SELECT id, title, event_type, unit_category, start_date, date_label_verbatim, source_page_pdf, source_page_printed
         FROM school_events
         WHERE start_date IS NOT NULL AND event_type != 'TAKWIM_HARIAN'
         ORDER BY start_date ASC
         LIMIT 8`
      )
      .all();

    const notifications = db
      .prepare(
        `SELECT id, record_name, role_or_category, status, source_page_pdf, source_page_printed, discrepancy_reason
         FROM admin_approvals
         WHERE status IN ('Belum disemak', 'PERLU PENGESAHAN')
         ORDER BY created_at DESC
         LIMIT 6`
      )
      .all();

    res.json({
      schoolProfile: getSchoolProfileData(),
      counts,
      bidangStats,
      committeeStats,
      upcomingEvents,
      notifications,
    });
  });

  // =========================================================================
  // MANUAL DIGITAL (A - J)
  // =========================================================================
  app.get('/api/manual/sections', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    let sql = `SELECT id, category_code, category_title, section_code, section_title, content_verbatim,
                      page_pdf_start, page_pdf_end, page_printed_start, page_printed_end, verification_status
               FROM manual_sections WHERE 1=1`;
    const params: unknown[] = [];

    if (category) {
      sql += ` AND category_code = ?`;
      params.push(category);
    }
    if (q) {
      sql += ` AND (LOWER(section_title) LIKE ? OR LOWER(content_verbatim) LIKE ?)`;
      params.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
    }
    sql += ` ORDER BY page_pdf_start ASC`;

    const sections = db.prepare(sql).all(...params);
    const categories = db
      .prepare(
        `SELECT category_code, category_title, COUNT(*) as page_count, MIN(page_pdf_start) as min_pdf, MAX(page_pdf_end) as max_pdf
         FROM manual_sections
         GROUP BY category_code, category_title
         ORDER BY category_code ASC`
      )
      .all();

    res.json({ categories, sections });
  });

  app.get('/api/manual/page/:pagePdf', (req, res) => {
    const pagePdf = Number(req.params.pagePdf);
    if (!Number.isFinite(pagePdf) || pagePdf <= 0) {
      res.status(400).json({ error: 'Nombor halaman PDF tidak sah.' });
      return;
    }

    const sec = db
      .prepare(
        `SELECT id, category_code, category_title, section_code, section_title, content_verbatim,
                page_pdf_start, page_pdf_end, page_printed_start, page_printed_end, verification_status
         FROM manual_sections
         WHERE page_pdf_start <= ? AND page_pdf_end >= ?
         ORDER BY page_pdf_start ASC
         LIMIT 1`
      )
      .get(pagePdf, pagePdf) as Record<string, unknown> | undefined;

    const dp = db
      .prepare(
        `SELECT dp.page_pdf, dp.page_printed, dp.raw_text, dp.heading_detected, md.file_name
         FROM document_pages dp
         LEFT JOIN manual_documents md ON md.id = dp.document_id
         WHERE dp.page_pdf = ?
         ORDER BY CASE WHEN md.role_type = 'CANONICAL' THEN 0 ELSE 1 END
         LIMIT 1`
      )
      .get(pagePdf) as Record<string, unknown> | undefined;

    if (!sec && !dp) {
      res.status(404).json({ error: 'Halaman manual tidak ditemui.' });
      return;
    }

    res.json({
      pagePdf,
      pagePrinted: dp?.page_printed ?? sec?.page_printed_start ?? null,
      sectionTitle: sec?.section_title ?? dp?.heading_detected ?? `Halaman PDF ${pagePdf}`,
      categoryTitle: sec?.category_title ?? 'Buku Manual Pengurusan SMKTH 2027',
      documentName: dp?.file_name ?? 'MANUAL PENGURUSAN SMKTH 2027.pdf',
      verificationStatus: sec?.verification_status ?? 'Disahkan',
      rawText: dp?.raw_text || sec?.content_verbatim || '',
    });
  });

  // =========================================================================
  // DIREKTORI GURU & STAF + MYTEACHER360
  // =========================================================================
  app.get('/api/directory', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const bidang = typeof req.query.bidang === 'string' ? req.query.bidang : '';
    const jawatan = typeof req.query.jawatan === 'string' ? req.query.jawatan : '';
    const panitia = typeof req.query.panitia === 'string' ? req.query.panitia : '';
    const sort = req.query.sort === 'alpha' ? 'alpha' : 'bil';

    let teacherSql = `
      SELECT t.*,
             (SELECT COUNT(*) FROM teacher_portfolios tp WHERE tp.teacher_id = t.id) as portfolio_count,
             (SELECT COUNT(*) FROM committee_members cm WHERE cm.teacher_id = t.id) as committee_count
      FROM teachers t
      WHERE 1=1`;
    const params: unknown[] = [];

    if (q) {
      teacherSql += ` AND (LOWER(t.full_name) LIKE ? OR LOWER(t.jawatan_hakiki) LIKE ? OR LOWER(COALESCE(t.opsyen,'')) LIKE ? OR LOWER(t.panitia_list) LIKE ?)`;
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (bidang) {
      teacherSql += ` AND t.unit_bidang = ?`;
      params.push(bidang);
    }
    if (jawatan) {
      teacherSql += ` AND t.jawatan_hakiki = ?`;
      params.push(jawatan);
    }
    if (panitia) {
      teacherSql += ` AND t.panitia_list LIKE ?`;
      params.push(`%${panitia}%`);
    }
    teacherSql += sort === 'alpha' ? ` ORDER BY t.full_name ASC` : ` ORDER BY t.bil_manual ASC`;

    const teachers = db.prepare(teacherSql).all(...params) as Array<Record<string, unknown>>;

    let staffSql = `SELECT * FROM staff WHERE 1=1`;
    const staffParams: unknown[] = [];
    if (q) {
      staffSql += ` AND (LOWER(full_name) LIKE ? OR LOWER(jawatan) LIKE ?)`;
      staffParams.push(`%${q}%`, `%${q}%`);
    }
    staffSql += sort === 'alpha' ? ` ORDER BY full_name ASC` : ` ORDER BY bil_manual ASC`;
    const staff = db.prepare(staffSql).all(...staffParams);

    const filters = {
      bidang: db.prepare(`SELECT DISTINCT unit_bidang FROM teachers ORDER BY unit_bidang`).all(),
      jawatan: db.prepare(`SELECT DISTINCT jawatan_hakiki FROM teachers ORDER BY jawatan_hakiki`).all(),
    };

    res.json({
      teachers: teachers.map((t) => ({
        ...t,
        panitia_list: JSON.parse(String(t.panitia_list || '[]')),
      })),
      staff,
      filters,
    });
  });

  app.get('/api/directory/teachers/:id', (req: AuthenticatedRequest, res) => {
    const teacher = db.prepare(`SELECT * FROM teachers WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!teacher) {
      res.status(404).json({ error: 'Rekod guru tidak ditemui.' });
      return;
    }

    const portfolios = db
      .prepare(`SELECT * FROM teacher_portfolios WHERE teacher_id = ? ORDER BY source_page_pdf ASC`)
      .all(req.params.id);

    const committees = db
      .prepare(
        `SELECT cm.id as membership_id, cm.role_title, cm.member_name_verbatim, cm.source_page_pdf, cm.source_page_printed, cm.verification_status,
                c.id as committee_id, c.code, c.name as committee_name, c.category
         FROM committee_members cm
         JOIN committees c ON c.id = cm.committee_id
         WHERE cm.teacher_id = ?
         ORDER BY cm.source_page_pdf ASC`
      )
      .all(req.params.id) as Array<{ committee_id: string }>;

    const committeeIds = Array.from(new Set(committees.map((c) => c.committee_id)));
    let duties: unknown[] = [];
    if (committeeIds.length > 0) {
      const placeholders = committeeIds.map(() => '?').join(',');
      duties = db
        .prepare(
          `SELECT td.*, c.code as committee_code, c.name as committee_name
           FROM teacher_duties td
           JOIN committees c ON c.id = td.committee_id
           WHERE td.committee_id IN (${placeholders})
           ORDER BY c.source_page_pdf ASC, td.duty_order ASC`
        )
        .all(...committeeIds);
    }

    const isAdmin = req.user && (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN' || req.user.role === 'PENTADBIR');
    const letters = isAdmin
      ? db.prepare(`SELECT * FROM generated_letters WHERE teacher_id = ? ORDER BY created_at DESC`).all(req.params.id)
      : db
          .prepare(
            `SELECT * FROM generated_letters WHERE teacher_id = ? AND status = 'DILULUSKAN' ORDER BY created_at DESC`
          )
          .all(req.params.id);

    const lastWord = String(teacher.full_name).split(/\s+/)[0] || '';
    const relatedEvents = db
      .prepare(
        `SELECT * FROM school_events
         WHERE LOWER(COALESCE(secretary,'')) LIKE ? OR LOWER(COALESCE(coordinator,'')) LIKE ?
         ORDER BY start_date ASC LIMIT 12`
      )
      .all(`%${lastWord.toLowerCase()}%`, `%${lastWord.toLowerCase()}%`);

    const orgHierarchy = db
      .prepare(
        `SELECT op.id, op.chart_type, op.position_title, op.holder_name, op.original_name, op.verified_name,
                op.tier_level, op.source_page_pdf, op.source_page_printed, op.source_section, op.verification_status,
                parent.position_title as parent_position_title, parent.holder_name as parent_holder_name
         FROM organizational_positions op
         LEFT JOIN organization_relationships rel ON rel.child_position_id = op.id
         LEFT JOIN organizational_positions parent ON parent.id = COALESCE(rel.parent_position_id, op.parent_id)
         WHERE op.teacher_id = ?
         ORDER BY op.chart_type ASC, op.tier_level ASC`
      )
      .all(req.params.id);

    res.json({
      teacher: {
        ...teacher,
        original_name: teacher.original_name || teacher.full_name,
        verified_name: teacher.verified_name || null,
        panitia_list: JSON.parse(String(teacher.panitia_list || '[]')),
      },
      portfolios,
      committees,
      duties,
      letters,
      relatedEvents,
      orgHierarchy,
    });
  });

  // =========================================================================
  // CARTA ORGANISASI & JAWATANKUASA
  // =========================================================================
  app.get('/api/org-chart', (req, res) => {
    const chartType = typeof req.query.chart === 'string' ? req.query.chart.toUpperCase() : 'INDUK';
    const positions = db
      .prepare(
        `SELECT op.*, t.gred as teacher_gred, t.opsyen as teacher_opsyen, t.unit_bidang as teacher_bidang
         FROM organizational_positions op
         LEFT JOIN teachers t ON t.id = op.teacher_id
         WHERE op.chart_type = ?
         ORDER BY op.tier_level ASC, op.sort_order ASC`
      )
      .all(chartType);

    const chartTypes = db
      .prepare(`SELECT DISTINCT chart_type, source_page_pdf, source_page_printed, source_section FROM organizational_positions`)
      .all();

    res.json({ chartType, positions, chartTypes });
  });

  app.get('/api/committees', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let sql = `
      SELECT c.*,
             (SELECT COUNT(*) FROM committee_members cm WHERE cm.committee_id = c.id) as member_count,
             (SELECT COUNT(*) FROM teacher_duties td WHERE td.committee_id = c.id) as duty_count
      FROM committees c
      WHERE 1=1`;
    const params: unknown[] = [];

    if (category) {
      sql += ` AND c.category = ?`;
      params.push(category);
    }
    if (q) {
      sql += ` AND (LOWER(c.name) LIKE ? OR LOWER(c.code) LIKE ?)`;
      params.push(`%${q}%`, `%${q}%`);
    }
    sql += ` ORDER BY c.source_page_pdf ASC`;

    const committees = db.prepare(sql).all(...params);
    const categories = db.prepare(`SELECT DISTINCT category FROM committees ORDER BY category`).all();
    res.json({ committees, categories });
  });

  app.get('/api/committees/:id', (req, res) => {
    const committee = db.prepare(`SELECT * FROM committees WHERE id = ?`).get(req.params.id);
    if (!committee) {
      res.status(404).json({ error: 'Jawatankuasa tidak ditemui.' });
      return;
    }
    const members = db
      .prepare(
        `SELECT cm.*, t.full_name as teacher_name, t.gred as teacher_gred, t.jawatan_hakiki,
                s.full_name as staff_name
         FROM committee_members cm
         LEFT JOIN teachers t ON t.id = cm.teacher_id
         LEFT JOIN staff s ON s.id = cm.staff_id
         WHERE cm.committee_id = ?
         ORDER BY cm.id ASC`
      )
      .all(req.params.id);
    const duties = db
      .prepare(`SELECT * FROM teacher_duties WHERE committee_id = ? ORDER BY duty_order ASC`)
      .all(req.params.id);

    res.json({ committee, members, duties });
  });

  // =========================================================================
  // TAKWIM SEKOLAH 2027
  // =========================================================================
  app.get('/api/events', (req, res) => {
    const month = typeof req.query.month === 'string' ? req.query.month : '';
    const unit = typeof req.query.unit === 'string' ? req.query.unit : '';
    const type = typeof req.query.type === 'string' ? req.query.type : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let sql = `SELECT * FROM school_events WHERE 1=1`;
    const params: unknown[] = [];

    if (month && /^\d{2}$/.test(month)) {
      sql += ` AND start_date LIKE ?`;
      params.push(`2027-${month}-%`);
    }
    if (unit) {
      sql += ` AND unit_category = ?`;
      params.push(unit);
    }
    if (type) {
      sql += ` AND event_type = ?`;
      params.push(type);
    }
    if (q) {
      sql += ` AND (LOWER(title) LIKE ? OR LOWER(date_label_verbatim) LIKE ? OR LOWER(COALESCE(coordinator,'')) LIKE ? OR LOWER(COALESCE(secretary,'')) LIKE ?)`;
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    sql += ` ORDER BY COALESCE(start_date, '2027-12-31') ASC, source_page_pdf ASC`;

    const events = db.prepare(sql).all(...params);
    res.json({ events });
  });

  // =========================================================================
  // TANYA MANUAL AI (FASE 3: HYBRID RAG, PERSONALIZED QUERY & FEEDBACK)
  // =========================================================================
  app.get('/api/chat/conversations', (req: AuthenticatedRequest, res) => {
    const userId = req.user?.id || null;
    const rows = userId
      ? db
          .prepare(`SELECT * FROM chatbot_conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30`)
          .all(userId)
      : db
          .prepare(`SELECT * FROM chatbot_conversations WHERE user_id IS NULL ORDER BY updated_at DESC LIMIT 20`)
          .all();
    res.json({ conversations: rows });
  });

  app.post('/api/chat/conversations', (req: AuthenticatedRequest, res) => {
    const id = crypto.randomUUID();
    const title = String(req.body?.title || 'Perbualan Manual Baharu').slice(0, 80);
    const categoryFilter = typeof req.body?.categoryFilter === 'string' ? req.body.categoryFilter : 'SEMUA';
    db.prepare(
      `INSERT INTO chatbot_conversations (id, user_id, title, category_filter) VALUES (?, ?, ?, ?)`
    ).run(id, req.user?.id || null, title, categoryFilter);
    res.status(201).json({ id, title, categoryFilter });
  });

  app.get('/api/chat/conversations/:id/messages', (req: AuthenticatedRequest, res) => {
    const conv = db
      .prepare(`SELECT id, user_id FROM chatbot_conversations WHERE id = ?`)
      .get(req.params.id) as { id: string; user_id: string | null } | undefined;
    if (!conv) {
      res.status(404).json({ error: 'Perbualan tidak ditemui.' });
      return;
    }
    const isAdmin = req.user && (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN' || req.user.role === 'PENTADBIR');
    const isOwner = conv.user_id ? req.user?.id === conv.user_id : !req.user;
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Akses ditolak bagi perbualan pengguna lain.' });
      return;
    }

    const messages = db
      .prepare(`SELECT * FROM chatbot_messages WHERE conversation_id = ? ORDER BY created_at ASC`)
      .all(req.params.id) as Array<Record<string, unknown>>;
    res.json({
      messages: messages.map((m) => ({
        ...m,
        citations: JSON.parse(String(m.citations || '[]')),
        source_ids: JSON.parse(String(m.source_ids || '[]')),
        statusMaklumat: m.response_status || undefined,
        queryType: m.query_type || undefined,
      })),
    });
  });

  app.post('/api/chat/ask', async (req: AuthenticatedRequest, res) => {
    const rawQuestion = typeof req.body?.question === 'string' ? req.body.question : '';
    const question = rawQuestion.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!question) {
      res.status(400).json({ error: 'Sila masukkan soalan terlebih dahulu.' });
      return;
    }
    if (question.length > 600) {
      res.status(400).json({ error: 'Soalan terlalu panjang (maksimum 600 aksara).' });
      return;
    }

    const categoryFilter =
      typeof req.body?.categoryFilter === 'string' && req.body.categoryFilter.trim()
        ? req.body.categoryFilter.trim().slice(0, 40)
        : 'SEMUA';

    let conversationId = typeof req.body?.conversationId === 'string' ? req.body.conversationId : '';
    if (!conversationId) {
      conversationId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO chatbot_conversations (id, user_id, title, category_filter) VALUES (?, ?, ?, ?)`
      ).run(conversationId, req.user?.id || null, question.slice(0, 65), categoryFilter);
    } else {
      const existingConv = db
        .prepare(`SELECT id, user_id FROM chatbot_conversations WHERE id = ?`)
        .get(conversationId) as { id: string; user_id: string | null } | undefined;
      if (!existingConv) {
        res.status(404).json({ error: 'Perbualan tidak ditemui.' });
        return;
      }
      if (existingConv.user_id && req.user?.id !== existingConv.user_id) {
        res.status(403).json({ error: 'Anda tidak dibenarkan mengakses perbualan ini.' });
        return;
      }
      db.prepare(`UPDATE chatbot_conversations SET updated_at = datetime('now'), category_filter = ? WHERE id = ?`).run(
        categoryFilter,
        conversationId
      );
    }

    const history = db
      .prepare(`SELECT role, content FROM chatbot_messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 6`)
      .all(conversationId) as Array<{ role: string; content: string }>;

    db.prepare(
      `INSERT INTO chatbot_messages (id, conversation_id, role, content) VALUES (?, ?, 'user', ?)`
    ).run(crypto.randomUUID(), conversationId, question);

    const startTime = Date.now();
    const rag = await answerManualQuestion(question, history.reverse(), {
      user: req.user || null,
      categoryFilter,
    });
    const latencyMs = Date.now() - startTime;
    const assistantMsgId = crypto.randomUUID();
    const logId = crypto.randomUUID();

    db.prepare(
      `INSERT INTO chatbot_messages (id, conversation_id, role, content, citations, certainty_level, query_type, response_status, source_ids)
       VALUES (?, ?, 'assistant', ?, ?, ?, ?, ?, ?)`
    ).run(
      assistantMsgId,
      conversationId,
      rag.answerText,
      JSON.stringify(rag.citations),
      rag.tahapKepastian,
      rag.queryType,
      rag.statusMaklumat,
      JSON.stringify(rag.sourceIds)
    );

    db.prepare(
      `INSERT INTO retrieval_logs (
         id, user_id, conversation_id, question, query_type, category_filter,
         source_ids, source_tables, chunk_count, response_status, latency_ms,
         intent_category, answer_type, entities_json, confidence_score,
         has_evidence, has_conflict, invalid_citation_flag, irrelevant_retrieval_flag,
         unsupported_claim_flag, admin_review_status, answer_excerpt, citations_json
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'BELUM_DISEMAK', ?, ?)`
    ).run(
      logId,
      req.user?.id || null,
      conversationId,
      question.slice(0, 300),
      rag.queryType,
      categoryFilter,
      JSON.stringify(rag.sourceIds),
      JSON.stringify(rag.sourceTables),
      rag.citations.length,
      rag.statusMaklumat,
      latencyMs,
      rag.queryType,
      rag.answerType,
      JSON.stringify(rag.entities || {}),
      Number(rag.confidenceScore || 0),
      rag.hasEvidence ? 1 : 0,
      rag.hasConflict ? 1 : 0,
      rag.validationGate?.invalidCitationFlag ? 1 : 0,
      rag.validationGate?.irrelevantRetrievalFlag ? 1 : 0,
      rag.validationGate?.unsupportedClaimFlag ? 1 : 0,
      rag.jawapan.slice(0, 500),
      JSON.stringify(rag.citations)
    );

    res.json({
      conversationId,
      messageId: assistantMsgId,
      logId,
      ...rag,
    });
  });

  app.post('/api/chat/feedback', (req: AuthenticatedRequest, res) => {
    const { conversationId, messageId, question, answerExcerpt, rating, comment } = req.body || {};
    const validRatings = new Set(['MEMBANTU', 'TIDAK_TEPAT', 'TIDAK_LENGKAP']);
    if (!validRatings.has(String(rating || ''))) {
      res.status(400).json({ error: 'Penilaian maklum balas tidak sah.' });
      return;
    }

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO chatbot_feedback (id, conversation_id, message_id, user_id, user_name, question, answer_excerpt, rating, comment, admin_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'BARU')`
    ).run(
      id,
      typeof conversationId === 'string' ? conversationId : null,
      typeof messageId === 'string' ? messageId : null,
      req.user?.id || null,
      req.user?.fullName || 'Pengguna Tetamu',
      String(question || '-').slice(0, 300),
      String(answerExcerpt || '-').slice(0, 400),
      String(rating),
      typeof comment === 'string' && comment.trim() ? comment.trim().slice(0, 500) : null
    );

    res.status(201).json({ ok: true, id });
  });

  // =========================================================================
  // SMART LETTER GENERATOR AI & WORKFLOW
  // =========================================================================
  app.get('/api/letters/official/:teacherId', async (req, res) => {
    const rujKami = typeof req.query.rujKami === 'string' ? req.query.rujKami : undefined;
    const tarikh = typeof req.query.tarikh === 'string' ? req.query.tarikh : undefined;
    const useAi = req.query.useAi !== '0';
    const forceRefresh = req.query.refreshAi === '1';
    const data = useAi
      ? await buildOfficialLetterWithAI(req.params.teacherId, { rujKami, tarikh, forceRefresh })
      : buildOfficialLetterForTeacher(req.params.teacherId, { rujKami, tarikh });
    if (!data) {
      res.status(404).json({ error: 'Rekod guru tidak ditemui.' });
      return;
    }
    res.json({ letter: data });
  });

  app.post('/api/letters/official/:teacherId/ai-sync', async (req, res) => {
    const { rujKami, tarikh } = req.body || {};
    const data = await buildOfficialLetterWithAI(req.params.teacherId, {
      rujKami: typeof rujKami === 'string' ? rujKami : undefined,
      tarikh: typeof tarikh === 'string' ? tarikh : undefined,
      forceRefresh: true,
    });
    if (!data) {
      res.status(404).json({ error: 'Rekod guru tidak ditemui.' });
      return;
    }
    res.json({ letter: data });
  });

  app.get('/api/letters/official/:teacherId/docx', async (req, res) => {
    const rujKami = typeof req.query.rujKami === 'string' ? req.query.rujKami : undefined;
    const tarikh = typeof req.query.tarikh === 'string' ? req.query.tarikh : undefined;
    const data = await buildOfficialLetterWithAI(req.params.teacherId, { rujKami, tarikh });
    if (!data) {
      res.status(404).json({ error: 'Rekod guru tidak ditemui.' });
      return;
    }
    const buf = await generateOfficialLetterDocxBuffer(data);
    const safeName = data.teacherName.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="Surat_Lantikan_${safeName}_2027.docx"`);
    res.send(buf);
  });

  app.get('/api/letters/official/:teacherId/pdf', async (req, res) => {
    const rujKami = typeof req.query.rujKami === 'string' ? req.query.rujKami : undefined;
    const tarikh = typeof req.query.tarikh === 'string' ? req.query.tarikh : undefined;
    const useAi = req.query.useAi !== '0';
    const data = useAi
      ? await buildOfficialLetterWithAI(req.params.teacherId, { rujKami, tarikh })
      : buildOfficialLetterForTeacher(req.params.teacherId, { rujKami, tarikh });
    if (!data) {
      res.status(404).json({ error: 'Rekod guru tidak ditemui.' });
      return;
    }
    const buf = await generateOfficialLetterPdfBuffer(data);
    const safeName = data.teacherName.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Surat_Lantikan_${safeName}_2027.pdf"`);
    res.send(buf);
  });

  app.post('/api/letters/official-zip', requireAuth(['SUPER_ADMIN', 'ADMIN', 'PENTADBIR']), async (req: AuthenticatedRequest, res) => {
    const { teacherIds, rujKami, tarikh, format } = req.body || {};
    const exportFormat =
      format === 'pdf-merged' ? 'pdf-merged' : format === 'pdf' ? 'pdf' : 'docx';
    let ids: string[] = Array.isArray(teacherIds) ? teacherIds.map(String) : [];
    if (ids.length === 0) {
      ids = (db.prepare(`SELECT id FROM teachers ORDER BY bil_manual ASC`).all() as Array<{ id: string }>).map(
        (r) => r.id
      );
    }
    const letters: OfficialLetterData[] = [];
    for (const id of ids) {
      const built = buildOfficialLetterForTeacher(id, {
        rujKami: typeof rujKami === 'string' && rujKami.trim() ? rujKami.trim() : undefined,
        tarikh: typeof tarikh === 'string' && tarikh.trim() ? tarikh.trim() : undefined,
      });
      if (built) letters.push(built);
    }
    if (letters.length === 0) {
      res.status(404).json({ error: 'Tiada rekod guru ditemui.' });
      return;
    }

    if (exportFormat === 'pdf-merged') {
      const pdfBuf = await generateMergedOfficialLettersPdfBuffer(letters);
      logAudit(req.user!, 'EXPORT_OFFICIAL_LETTERS_MERGED_PDF', 'teachers', null, {
        count: letters.length,
        format: exportFormat,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Surat_Lantikan_Rasmi_SMKTH_2027_Gabungan.pdf"'
      );
      res.send(pdfBuf);
      return;
    }

    const zipBuf =
      exportFormat === 'pdf'
        ? await generateOfficialLettersPdfZipBuffer(letters)
        : await generateOfficialLettersZipBuffer(letters);
    logAudit(req.user!, 'EXPORT_OFFICIAL_LETTERS_ZIP', 'teachers', null, {
      count: letters.length,
      format: exportFormat,
    });
    const outName =
      exportFormat === 'pdf'
        ? 'Surat_Lantikan_Rasmi_SMKTH_2027_PDF.zip'
        : 'Surat_Lantikan_Rasmi_SMKTH_2027_DOCX.zip';
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${outName}"`);
    res.send(zipBuf);
  });

  app.get('/api/letters/templates', (_req, res) => {
    const templates = db.prepare(`SELECT * FROM letter_templates WHERE is_active = 1`).all();
    res.json({ templates });
  });

  app.put('/api/letters/templates/:id', requireAuth(['SUPER_ADMIN', 'ADMIN', 'PENTADBIR']), (req: AuthenticatedRequest, res) => {
    const { name, subjectTemplate, bodyTemplate, footerNote } = req.body || {};
    db.prepare(
      `UPDATE letter_templates
       SET name = COALESCE(?, name),
           subject_template = COALESCE(?, subject_template),
           body_template = COALESCE(?, body_template),
           footer_note = COALESCE(?, footer_note),
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(name || null, subjectTemplate || null, bodyTemplate || null, footerNote || null, req.params.id);

    logAudit(req.user!, 'UPDATE_LETTER_TEMPLATE', 'letter_templates', req.params.id);
    res.json({ ok: true });
  });

  app.get('/api/letters', (req: AuthenticatedRequest, res) => {
    const isAdmin = req.user && (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN' || req.user.role === 'PENTADBIR');
    const rows = isAdmin
      ? db.prepare(`SELECT * FROM generated_letters ORDER BY created_at DESC`).all()
      : db
          .prepare(`SELECT * FROM generated_letters WHERE status = 'DILULUSKAN' ORDER BY created_at DESC`)
          .all();
    res.json({ letters: rows, isAdmin: Boolean(isAdmin) });
  });

  app.post('/api/letters/suggest-duties', requireAuth(['SUPER_ADMIN', 'ADMIN', 'PENTADBIR']), async (req, res) => {
    const { portfolioTitle, unitBidang, officialDuties } = req.body || {};
    const suggestions = await suggestAdditionalDutiesWithAI(
      String(portfolioTitle || ''),
      String(unitBidang || ''),
      String(officialDuties || '')
    );
    res.json({ suggestions });
  });

  app.post('/api/letters/generate', requireAuth(['SUPER_ADMIN', 'ADMIN', 'PENTADBIR']), (req: AuthenticatedRequest, res) => {
    const {
      mode,
      templateId,
      teacherIds,
      committeeId,
      portfolioTitleOverride,
      referenceNumber,
      letterDate,
      aiSuggestedDuties,
    } = req.body || {};

    const tpl = (
      templateId
        ? db.prepare(`SELECT * FROM letter_templates WHERE id = ?`).get(templateId)
        : db.prepare(`SELECT * FROM letter_templates LIMIT 1`).get()
    ) as
      | {
          id: string;
          subject_template: string;
          body_template: string;
        }
      | undefined;

    if (!tpl) {
      res.status(400).json({ error: 'Templat surat tidak ditemui.' });
      return;
    }

    let targets: Array<{
      teacherId: string;
      recipientName: string;
      recipientJawatan: string;
      unitBidang: string;
      portfolioTitle: string;
      officialDuties: string;
      pagePdf: number;
      pagePrinted: number | null;
      section: string;
    }> = [];

    if (mode === 'BATCH' && committeeId) {
      const comm = db.prepare(`SELECT * FROM committees WHERE id = ?`).get(committeeId) as
        | { id: string; code: string; name: string; category: string; source_page_pdf: number; source_page_printed: number | null; source_section: string }
        | undefined;
      if (!comm) {
        res.status(404).json({ error: 'Jawatankuasa tidak ditemui.' });
        return;
      }
      const duties = (
        db.prepare(`SELECT duty_text FROM teacher_duties WHERE committee_id = ? ORDER BY duty_order ASC`).all(comm.id) as Array<{
          duty_text: string;
        }>
      )
        .map((d) => d.duty_text)
        .join('\n');

      const members = db
        .prepare(
          `SELECT cm.teacher_id, cm.role_title, t.full_name, t.jawatan_hakiki, t.unit_bidang
           FROM committee_members cm
           JOIN teachers t ON t.id = cm.teacher_id
           WHERE cm.committee_id = ?`
        )
        .all(comm.id) as Array<{
        teacher_id: string;
        role_title: string;
        full_name: string;
        jawatan_hakiki: string;
        unit_bidang: string;
      }>;

      const selectedSet = Array.isArray(teacherIds) && teacherIds.length > 0 ? new Set(teacherIds) : null;
      targets = members
        .filter((m) => !selectedSet || selectedSet.has(m.teacher_id))
        .map((m) => ({
          teacherId: m.teacher_id,
          recipientName: m.full_name,
          recipientJawatan: m.jawatan_hakiki,
          unitBidang: comm.category,
          portfolioTitle: `${m.role_title} — ${comm.name}`,
          officialDuties: duties || 'Melaksanakan tugas seperti yang diarahkan dalam Buku Manual Pengurusan 2027.',
          pagePdf: comm.source_page_pdf,
          pagePrinted: comm.source_page_printed,
          section: comm.source_section,
        }));
    } else if (Array.isArray(teacherIds) && teacherIds.length > 0) {
      for (const tid of teacherIds) {
        const t = db.prepare(`SELECT * FROM teachers WHERE id = ?`).get(tid) as
          | {
              id: string;
              full_name: string;
              jawatan_hakiki: string;
              unit_bidang: string;
              source_page_pdf: number;
              source_page_printed: number | null;
            }
          | undefined;
        if (!t) continue;

        const firstPortfolio = db
          .prepare(`SELECT * FROM teacher_portfolios WHERE teacher_id = ? AND category != 'Jawatan Hakiki' ORDER BY source_page_pdf ASC LIMIT 1`)
          .get(t.id) as { portfolio_title: string; category: string; source_page_pdf: number; source_page_printed: number | null; source_section: string } | undefined;

        const commDuties = db
          .prepare(
            `SELECT td.duty_text
             FROM teacher_duties td
             JOIN committee_members cm ON cm.committee_id = td.committee_id
             WHERE cm.teacher_id = ?
             ORDER BY td.duty_order ASC
             LIMIT 10`
          )
          .all(t.id) as Array<{ duty_text: string }>;

        const portfolio = portfolioTitleOverride || firstPortfolio?.portfolio_title || t.jawatan_hakiki;
        const duties = commDuties.length
          ? commDuties.map((d) => d.duty_text).join('\n')
          : 'Melaksanakan tugas rasmi jawatan seperti yang tercatat dalam Buku Manual Pengurusan SMK Teriang Hilir 2027.';

        targets.push({
          teacherId: t.id,
          recipientName: t.full_name,
          recipientJawatan: t.jawatan_hakiki,
          unitBidang: firstPortfolio?.category || t.unit_bidang,
          portfolioTitle: portfolio,
          officialDuties: duties,
          pagePdf: firstPortfolio?.source_page_pdf || t.source_page_pdf,
          pagePrinted: firstPortfolio?.source_page_printed ?? t.source_page_printed,
          section: firstPortfolio?.source_section || 'Senarai Nama Guru 2027',
        });
      }
    }

    if (targets.length === 0) {
      res.status(400).json({ error: 'Tiada penerima guru dipilih untuk dijana.' });
      return;
    }

    const aiBlock =
      aiSuggestedDuties && String(aiSuggestedDuties).trim()
        ? `\n[CADANGAN TUGAS SOKONGAN AI — BUKAN TEKS MANUAL ASAL]\n${String(aiSuggestedDuties).trim()}`
        : '';

    const created: Array<Record<string, unknown>> = [];
    const insertStmt = db.prepare(
      `INSERT INTO generated_letters (id, template_id, teacher_id, recipient_name, recipient_jawatan, portfolio_title, reference_number, letter_date, subject, official_duties, ai_suggested_duties, rendered_body, status, source_page_pdf, source_page_printed, source_section, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DRAF', ?, ?, ?, ?)`
    );

    for (const item of targets) {
      const id = crypto.randomUUID();
      const rujukanManual = `${item.section}, MS Bercetak ${item.pagePrinted ?? '-'} (PDF m/s ${item.pagePdf})`;
      const subject = tpl.subject_template.replace(/\{\{PORTFOLIO\}\}/g, item.portfolioTitle.toUpperCase());
      const renderedBody = tpl.body_template
        .replace(/\{\{PORTFOLIO\}\}/g, item.portfolioTitle)
        .replace(/\{\{UNIT_BIDANG\}\}/g, item.unitBidang)
        .replace(/\{\{RUJUKAN_MANUAL\}\}/g, rujukanManual)
        .replace(/\{\{SENARAI_TUGAS_RASMI\}\}/g, item.officialDuties)
        .replace(/\{\{CADANGAN_TUGAS_AI_BLOK\}\}/g, aiBlock)
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      insertStmt.run(
        id,
        tpl.id,
        item.teacherId,
        item.recipientName,
        item.recipientJawatan,
        item.portfolioTitle,
        referenceNumber ? String(referenceNumber).trim() : null,
        letterDate ? String(letterDate).trim() : null,
        subject,
        item.officialDuties,
        aiSuggestedDuties ? String(aiSuggestedDuties).trim() : null,
        renderedBody,
        item.pagePdf,
        item.pagePrinted,
        item.section,
        req.user!.id
      );

      created.push(db.prepare(`SELECT * FROM generated_letters WHERE id = ?`).get(id) as Record<string, unknown>);
    }

    logAudit(req.user!, 'GENERATE_LETTERS', 'generated_letters', created[0]?.id as string, {
      mode: mode || 'INDIVIDUAL',
      count: created.length,
    });

    res.status(201).json({ letters: created });
  });

  app.patch('/api/letters/:id', requireAuth(['SUPER_ADMIN', 'ADMIN', 'PENTADBIR']), (req: AuthenticatedRequest, res) => {
    const { status, subject, renderedBody, referenceNumber, letterDate } = req.body || {};
    const existing = db.prepare(`SELECT * FROM generated_letters WHERE id = ?`).get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Surat tidak ditemui.' });
      return;
    }

    const approvedBy = status === 'DILULUSKAN' ? req.user!.id : null;
    const approvedAt = status === 'DILULUSKAN' ? new Date().toISOString() : null;

    db.prepare(
      `UPDATE generated_letters
       SET status = COALESCE(?, status),
           subject = COALESCE(?, subject),
           rendered_body = COALESCE(?, rendered_body),
           reference_number = COALESCE(?, reference_number),
           letter_date = COALESCE(?, letter_date),
           approved_by = COALESCE(?, approved_by),
           approved_at = COALESCE(?, approved_at)
       WHERE id = ?`
    ).run(
      status || null,
      subject || null,
      renderedBody || null,
      referenceNumber !== undefined ? referenceNumber : null,
      letterDate !== undefined ? letterDate : null,
      approvedBy,
      approvedAt,
      req.params.id
    );

    const updated = db.prepare(`SELECT * FROM generated_letters WHERE id = ?`).get(req.params.id);
    logAudit(req.user!, 'UPDATE_LETTER', 'generated_letters', req.params.id, { status });
    res.json({ letter: updated });
  });

  app.get('/api/letters/:id/docx', async (req: AuthenticatedRequest, res) => {
    const letter = db.prepare(`SELECT * FROM generated_letters WHERE id = ?`).get(req.params.id) as
      | LetterRecordForExport
      | undefined;
    if (!letter) {
      res.status(404).json({ error: 'Surat tidak ditemui.' });
      return;
    }

    const isAdmin = req.user && (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN' || req.user.role === 'PENTADBIR');
    if (!isAdmin && letter.status !== 'DILULUSKAN') {
      res.status(403).json({ error: 'Hanya surat berstatus DILULUSKAN boleh dimuat turun oleh guru.' });
      return;
    }

    const buf = await generateLetterDocxBuffer(letter);
    const filename = `Surat_Lantikan_${letter.recipient_name.replace(/[^A-Za-z0-9]+/g, '_')}.docx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buf);
  });

  app.get('/api/letters/:id/pdf', async (req: AuthenticatedRequest, res) => {
    const letter = db.prepare(`SELECT * FROM generated_letters WHERE id = ?`).get(req.params.id) as
      | LetterRecordForExport
      | undefined;
    if (!letter) {
      res.status(404).json({ error: 'Surat tidak ditemui.' });
      return;
    }

    const isAdmin = req.user && (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN' || req.user.role === 'PENTADBIR');
    if (!isAdmin && letter.status !== 'DILULUSKAN') {
      res.status(403).json({ error: 'Hanya surat berstatus DILULUSKAN boleh dimuat turun oleh guru.' });
      return;
    }

    const buf = await generateLetterPdfBuffer(letter);
    const filename = `Surat_Lantikan_${letter.recipient_name.replace(/[^A-Za-z0-9]+/g, '_')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buf);
  });

  app.post('/api/letters/batch-zip', requireAuth(['SUPER_ADMIN', 'ADMIN', 'PENTADBIR']), async (req: AuthenticatedRequest, res) => {
    const ids = Array.isArray(req.body?.letterIds) ? (req.body.letterIds as string[]) : [];
    if (ids.length === 0) {
      res.status(400).json({ error: 'Sila pilih sekurang-kurangnya satu surat untuk eksport ZIP.' });
      return;
    }
    const placeholders = ids.map(() => '?').join(',');
    const letters = db
      .prepare(`SELECT * FROM generated_letters WHERE id IN (${placeholders})`)
      .all(...ids) as LetterRecordForExport[];
    if (letters.length === 0) {
      res.status(404).json({ error: 'Tiada surat ditemui.' });
      return;
    }
    const zipBuf = await generateLettersZipBuffer(letters);
    logAudit(req.user!, 'EXPORT_LETTERS_ZIP', 'generated_letters', null, { count: letters.length });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="Surat_Lantikan_Kelompok_SMKTH_2027.zip"');
    res.send(zipBuf);
  });

  // =========================================================================
  // PENGURUSAN ADMIN (INGESTION, VERIFICATION QUEUE, RBAC, AUDIT, TESTS)
  // =========================================================================
  app.get('/api/admin/overview', requireAuth(['SUPER_ADMIN', 'ADMIN', 'PENTADBIR']), (_req, res) => {
    const documents = db.prepare(`SELECT * FROM manual_documents ORDER BY uploaded_at DESC`).all();
    const approvals = db.prepare(`SELECT * FROM admin_approvals ORDER BY created_at DESC`).all();
    const users = db
      .prepare(`SELECT id, full_name, email, role, teacher_id, is_active, created_at FROM profiles ORDER BY created_at DESC`)
      .all();
    const auditLogs = db.prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60`).all();

    const stats = {
      documentsCount: documents.length,
      chunksCount: (db.prepare(`SELECT COUNT(*) as c FROM document_chunks`).get() as { c: number }).c,
      pendingApprovals: (
        db.prepare(`SELECT COUNT(*) as c FROM admin_approvals WHERE status IN ('Belum disemak', 'PERLU PENGESAHAN')`).get() as {
          c: number;
        }
      ).c,
      verifiedApprovals: (
        db.prepare(`SELECT COUNT(*) as c FROM admin_approvals WHERE status = 'Disahkan'`).get() as { c: number }
      ).c,
      draftLetters: (
        db.prepare(`SELECT COUNT(*) as c FROM generated_letters WHERE status != 'DILULUSKAN'`).get() as { c: number }
      ).c,
      approvedLetters: (
        db.prepare(`SELECT COUNT(*) as c FROM generated_letters WHERE status = 'DILULUSKAN'`).get() as { c: number }
      ).c,
    };

    res.json({ stats, documents, approvals, users, auditLogs });
  });

  app.post(
    '/api/admin/ingest',
    requireAuth(['SUPER_ADMIN', 'PENTADBIR']),
    upload.single('file'),
    async (req: AuthenticatedRequest, res) => {
      if (!req.file) {
        res.status(400).json({ error: 'Tiada fail dimuat naik.' });
        return;
      }

      const extRaw = path.extname(req.file.originalname).toLowerCase();
      const fileType = extRaw === '.pdf' ? 'PDF' : extRaw === '.docx' ? 'DOCX' : 'DOC';
      const roleType = req.body?.roleType === 'CANONICAL' ? 'CANONICAL' : 'VERIFICATION';

      try {
        const extracted = await extractDocumentBuffer(req.file.buffer, fileType);
        const checksum = crypto.createHash('sha256').update(req.file.buffer).digest('hex').slice(0, 16);
        const docId = crypto.randomUUID();

        db.prepare(
          `INSERT INTO manual_documents (id, title, file_name, file_type, role_type, total_pages_pdf, checksum, uploaded_by, verification_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Belum disemak')`
        ).run(
          docId,
          String(req.body?.title || req.file.originalname),
          req.file.originalname,
          fileType,
          roleType,
          extracted.pages.length,
          checksum,
          req.user!.id
        );

        let conflictsFound = 0;
        if (roleType === 'VERIFICATION' || fileType !== 'PDF') {
          const pdfPages = await extractPdfPagesFromFile(getCanonicalPdfPath());
          const conflicts = comparePdfAgainstVerificationDoc(pdfPages, extracted.fullText);
          const insertConflict = db.prepare(
            `INSERT INTO admin_approvals (id, entity_type, entity_id, record_name, role_or_category, source_label, source_page_pdf, source_page_printed, pdf_value, word_or_alt_value, discrepancy_reason, status)
             VALUES (?, 'doc_comparison', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Belum disemak')`
          );
          const insertSourceConflict = db.prepare(
            `INSERT INTO source_conflicts (id, conflict_category, entity_key, record_title, field_name, pdf_value, secondary_value, source_pdf_page, source_printed_page, source_section, explanation, status)
             VALUES (?, 'SOURCE_CONFLICT', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PERLU_PENGESAHAN')`
          );
          for (const c of conflicts) {
            insertConflict.run(
              crypto.randomUUID(),
              docId,
              c.recordName,
              c.roleOrCategory,
              `Semakan ${req.file.originalname}`,
              c.pagePdf,
              c.pagePrinted,
              c.pdfValue,
              c.wordValue,
              c.reason
            );
            insertSourceConflict.run(
              crypto.randomUUID(),
              `WORD_DIFF_${docId.slice(0, 8)}_${c.recordName.slice(0, 24)}`,
              c.recordName,
              c.roleOrCategory,
              c.pdfValue,
              c.wordValue,
              c.pagePdf,
              c.pagePrinted,
              `Semakan Silang ${req.file.originalname}`,
              c.reason
            );
            conflictsFound++;
          }
        }

        logAudit(req.user!, 'INGEST_DOCUMENT', 'manual_documents', docId, {
          fileName: req.file.originalname,
          fileType,
          roleType,
          pagesExtracted: extracted.pages.length,
          conflictsFound,
        });

        res.status(201).json({
          documentId: docId,
          fileName: req.file.originalname,
          pagesExtracted: extracted.pages.length,
          charactersExtracted: extracted.fullText.length,
          conflictsFound,
        });
      } catch (err) {
        res.status(500).json({
          error: `Gagal mengekstrak dokumen: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }
  );

  app.patch('/api/admin/approvals/:id', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (req: AuthenticatedRequest, res) => {
    const { status, reviewerNotes } = req.body || {};
    const valid = ['Belum disemak', 'Disahkan', 'Perlu pembetulan', 'Ditolak', 'PERLU PENGESAHAN'];
    if (!valid.includes(status)) {
      res.status(400).json({ error: 'Status pengesahan tidak sah.' });
      return;
    }

    db.prepare(
      `UPDATE admin_approvals
       SET status = ?,
           reviewer_notes = COALESCE(?, reviewer_notes),
           reviewed_by = ?,
           reviewed_at = datetime('now')
       WHERE id = ?`
    ).run(status, reviewerNotes || null, req.user!.id, req.params.id);

    logAudit(req.user!, 'REVIEW_VERIFICATION_ITEM', 'admin_approvals', req.params.id, { status, reviewerNotes });
    res.json({ ok: true });
  });

  app.patch('/api/admin/users/:id/role', requireAuth(['SUPER_ADMIN']), (req: AuthenticatedRequest, res) => {
    const { role } = req.body || {};
    if (!['SUPER_ADMIN', 'ADMIN', 'PENTADBIR', 'PENYEDIA_SURAT', 'GURU', 'PENGGUNA'].includes(role)) {
      res.status(400).json({ error: 'Peranan tidak sah.' });
      return;
    }
    db.prepare(`UPDATE profiles SET role = ?, updated_at = datetime('now') WHERE id = ?`).run(role, req.params.id);
    logAudit(req.user!, 'CHANGE_USER_ROLE', 'profiles', req.params.id, { role });
    res.json({ ok: true });
  });

  app.post('/api/admin/tests/run', requireAuth(['SUPER_ADMIN', 'ADMIN', 'PENTADBIR']), async (req: AuthenticatedRequest, res) => {
    const report = await runSystemAcceptanceTests();
    logAudit(req.user!, 'RUN_ACCEPTANCE_TESTS', 'system', null, {
      passed: report.passed,
      total: report.total,
    });
    res.json(report);
  });

  // =========================================================================
  // FASA 2: PHASED INGESTION ENGINE, VERIFICATION CENTER, EXPORT & 10 TESTS
  // =========================================================================
  app.get('/api/admin/phase2/progress', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (_req, res) => {
    res.json(getIngestionProgress());
  });

  app.post(
    '/api/admin/phase2/ingestion/start',
    requireAuth(['SUPER_ADMIN', 'PENTADBIR']),
    upload.single('file'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const batchSizeRaw = Number(req.body?.batchSize || 10);
        const batchSize = Number.isFinite(batchSizeRaw) ? batchSizeRaw : 10;
        const documentId = typeof req.body?.documentId === 'string' && req.body.documentId ? req.body.documentId : undefined;
        const useAiEnrichment = req.body?.useAiEnrichment === true || req.body?.useAiEnrichment === 'true';
        const roleType = req.body?.roleType === 'CANONICAL' ? 'CANONICAL' : 'VERIFICATION';

        const result = await startPhasedIngestion({
          documentId,
          batchSize,
          useAiEnrichment,
          actorId: req.user!.id,
          uploadedFile: req.file
            ? {
                buffer: req.file.buffer,
                originalName: req.file.originalname,
                roleType,
              }
            : undefined,
        });

        logAudit(req.user!, 'START_PHASED_INGESTION', 'extraction_batches', result.documentId, result);
        res.status(202).json(result);
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Gagal memulakan ekstraksi berperingkat.',
        });
      }
    }
  );

  app.post('/api/admin/phase2/ingestion/resume', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), async (req: AuthenticatedRequest, res) => {
    try {
      const documentId = typeof req.body?.documentId === 'string' && req.body.documentId ? req.body.documentId : undefined;
      const result = await resumePhasedIngestion(documentId);
      logAudit(req.user!, 'RESUME_PHASED_INGESTION', 'extraction_batches', result.documentId, result);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyambung pemprosesan.' });
    }
  });

  app.post('/api/admin/phase2/ingestion/stop', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (req: AuthenticatedRequest, res) => {
    const documentId = typeof req.body?.documentId === 'string' && req.body.documentId ? req.body.documentId : undefined;
    const result = stopPhasedIngestion(documentId);
    logAudit(req.user!, 'STOP_PHASED_INGESTION', 'extraction_batches', documentId || null, result);
    res.json(result);
  });

  app.get('/api/admin/verification', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let sql = `SELECT * FROM data_verification WHERE 1=1`;
    const params: unknown[] = [];
    if (category && category !== 'SEMUA') {
      sql += ` AND category = ?`;
      params.push(category);
    }
    if (status && status !== 'SEMUA') {
      sql += ` AND verification_status = ?`;
      params.push(status);
    }
    if (q) {
      sql += ` AND (LOWER(original_data) LIKE ? OR LOWER(extracted_data) LIKE ? OR LOWER(COALESCE(original_name,'')) LIKE ? OR LOWER(source_section) LIKE ?)`;
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    sql += ` ORDER BY CASE WHEN verification_status IN ('PERLU PENGESAHAN', 'Belum disemak', 'Perlu semakan') THEN 0 ELSE 1 END, source_pdf_page ASC LIMIT 250`;

    const items = db.prepare(sql).all(...params);
    const summaryByCategory = db
      .prepare(
        `SELECT category,
                COUNT(*) as total,
                SUM(CASE WHEN verification_status = 'Disahkan' THEN 1 ELSE 0 END) as verified,
                SUM(CASE WHEN verification_status IN ('Belum disemak', 'PERLU PENGESAHAN', 'Perlu semakan') THEN 1 ELSE 0 END) as pending
         FROM data_verification
         GROUP BY category`
      )
      .all();

    res.json({ items, summaryByCategory });
  });

  app.get('/api/admin/verification/:id/source', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (req, res) => {
    const item = db.prepare(`SELECT * FROM data_verification WHERE id = ?`).get(req.params.id) as
      | {
          id: string;
          document_id: string | null;
          document_name: string;
          source_pdf_page: number;
          source_printed_page: number | null;
          source_section: string;
          original_data: string;
          extracted_data: string;
          original_name: string | null;
          verified_name: string | null;
          verification_status: string;
        }
      | undefined;
    if (!item) {
      res.status(404).json({ error: 'Rekod pengesahan tidak ditemui.' });
      return;
    }

    let rawPageText = '';
    let pageMeta: Record<string, unknown> | null = null;
    if (item.document_id) {
      const dp = db
        .prepare(
          `SELECT page_pdf, page_printed, raw_text, heading_detected, has_tables, has_images_or_charts, extraction_method, extraction_status, confidence_note
           FROM document_pages WHERE document_id = ? AND page_pdf = ? LIMIT 1`
        )
        .get(item.document_id, item.source_pdf_page) as Record<string, unknown> | undefined;
      if (dp) {
        rawPageText = String(dp.raw_text || '');
        pageMeta = dp;
      }
    }
    if (!rawPageText) {
      const sec = db
        .prepare(
          `SELECT content_verbatim, page_pdf_start, page_printed_start, section_title
           FROM manual_sections
           WHERE page_pdf_start <= ? AND page_pdf_end >= ?
           LIMIT 1`
        )
        .get(item.source_pdf_page, item.source_pdf_page) as
        | { content_verbatim: string; page_pdf_start: number; page_printed_start: number | null; section_title: string }
        | undefined;
      if (sec) rawPageText = sec.content_verbatim;
    }

    res.json({
      item,
      pageMeta,
      rawPageText: rawPageText || item.original_data,
    });
  });

  app.patch('/api/admin/verification/:id', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (req: AuthenticatedRequest, res) => {
    const { action, extractedData, verifiedName, notes } = req.body || {};
    const existing = db.prepare(`SELECT * FROM data_verification WHERE id = ?`).get(req.params.id) as
      | {
          id: string;
          target_table: string;
          target_id: string | null;
          original_name: string | null;
          extracted_data: string;
          verified_name: string | null;
          verification_status: string;
        }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Rekod pengesahan tidak ditemui.' });
      return;
    }

    const actionStatusMap: Record<string, string> = {
      SAHKAN: 'Disahkan',
      TOLAK: 'Ditolak',
      PERLU_SEMAKAN: 'Perlu semakan',
      EDIT: existing.verification_status,
    };

    const nextStatus = actionStatusMap[String(action || '').toUpperCase()];
    if (!nextStatus) {
      res.status(400).json({ error: 'Tindakan pengesahan tidak sah. Gunakan SAHKAN, TOLAK, EDIT, atau PERLU_SEMAKAN.' });
      return;
    }

    const nextExtracted =
      typeof extractedData === 'string' && extractedData.trim()
        ? extractedData.trim()
        : existing.extracted_data;

    // Name Integrity Rule: NEVER overwrite original_name. verified_name is populated/edited only by admin!
    let nextVerifiedName = existing.verified_name;
    if (typeof verifiedName === 'string' && verifiedName.trim()) {
      nextVerifiedName = verifiedName.trim();
    } else if (nextStatus === 'Disahkan' && !nextVerifiedName && existing.original_name) {
      nextVerifiedName = existing.original_name;
    }

    db.prepare(
      `UPDATE data_verification
       SET extracted_data = ?,
           verified_name = ?,
           discrepancy_notes = COALESCE(?, discrepancy_notes),
           verification_status = ?,
           verified_by = ?,
           verified_at = CASE WHEN ? IN ('Disahkan', 'Ditolak', 'Perlu semakan') THEN datetime('now') ELSE verified_at END,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      nextExtracted,
      nextVerifiedName,
      typeof notes === 'string' && notes.trim() ? notes.trim() : null,
      nextStatus,
      req.user!.fullName,
      nextStatus,
      existing.id
    );

    // Propagate verification decision back to linked target table (preserving original_name untouched!)
    const allowedTargets = new Set([
      'teachers',
      'staff',
      'committee_members',
      'organizational_positions',
      'teacher_portfolios',
      'teacher_duties',
      'school_events',
      'manual_sections',
    ]);
    if (existing.target_id && allowedTargets.has(existing.target_table)) {
      if (['teachers', 'staff', 'committee_members', 'organizational_positions'].includes(existing.target_table)) {
        db.prepare(
          `UPDATE ${existing.target_table}
           SET verified_name = ?,
               verification_status = ?,
               verified_by = ?,
               updated_at = datetime('now')
           WHERE id = ?`
        ).run(
          nextStatus === 'Disahkan' ? nextVerifiedName : null,
          nextStatus,
          req.user!.id,
          existing.target_id
        );
      } else {
        db.prepare(
          `UPDATE ${existing.target_table}
           SET verification_status = ?,
               verified_by = ?,
               updated_at = datetime('now')
           WHERE id = ?`
        ).run(nextStatus, req.user!.id, existing.target_id);
      }
    }

    logAudit(req.user!, `VERIFY_DATA_${String(action).toUpperCase()}`, 'data_verification', existing.id, {
      status: nextStatus,
      originalNamePreserved: existing.original_name,
      verifiedName: nextVerifiedName,
    });

    const updated = db.prepare(`SELECT * FROM data_verification WHERE id = ?`).get(existing.id);
    res.json({ item: updated });
  });

  app.get('/api/admin/export/:category', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), async (req: AuthenticatedRequest, res) => {
    const rawCat = String(req.params.category || '').toLowerCase();
    const rawFmt = String(req.query.format || 'xlsx').toLowerCase();
    const validCategories: ExportCategory[] = [
      'teachers',
      'staff',
      'committees',
      'portfolios',
      'duties',
      'events',
      'orgchart',
    ];
    const validFormats: ExportFormat[] = ['xlsx', 'csv', 'json'];

    if (!validCategories.includes(rawCat as ExportCategory)) {
      res.status(400).json({ error: 'Kategori eksport tidak sah.' });
      return;
    }
    if (!validFormats.includes(rawFmt as ExportFormat)) {
      res.status(400).json({ error: 'Format eksport mestilah xlsx, csv, atau json.' });
      return;
    }

    const exported = await generateExportFile(rawCat as ExportCategory, rawFmt as ExportFormat);
    logAudit(req.user!, 'EXPORT_PHASE2_DATA', rawCat, null, {
      format: rawFmt,
      rowCount: exported.rowCount,
    });
    res.setHeader('Content-Type', exported.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
    res.send(exported.buffer);
  });

  app.post('/api/admin/phase2/tests/run', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), async (req: AuthenticatedRequest, res) => {
    const report = await runPhase2AccuracyTests();
    logAudit(req.user!, 'RUN_PHASE2_ACCURACY_TESTS', 'system', null, {
      passed: report.passed,
      total: report.total,
      pendingHumanReview: report.verifiedSummary.pendingHumanReview,
    });
    res.json(report);
  });

  // =========================================================================
  // FASA 3: CHATBOT FEEDBACK, RETRIEVAL LOGS & 10-POINT CHATBOT TESTING CENTER
  // =========================================================================
  app.get('/api/admin/chatbot/feedback', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (_req, res) => {
    const feedbackItems = db
      .prepare(`SELECT * FROM chatbot_feedback ORDER BY created_at DESC LIMIT 100`)
      .all();
    res.json({ items: feedbackItems });
  });

  app.patch('/api/admin/chatbot/feedback/:id', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (req: AuthenticatedRequest, res) => {
    const { adminStatus } = req.body || {};
    if (!['BARU', 'DISEMAK', 'SELESAI'].includes(String(adminStatus || ''))) {
      res.status(400).json({ error: 'Status semakan maklum balas tidak sah.' });
      return;
    }
    const existing = db.prepare(`SELECT id FROM chatbot_feedback WHERE id = ?`).get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Rekod maklum balas tidak ditemui.' });
      return;
    }

    db.prepare(
      `UPDATE chatbot_feedback
       SET admin_status = ?,
           reviewed_by = ?,
           reviewed_at = datetime('now')
       WHERE id = ?`
    ).run(adminStatus, req.user!.fullName, req.params.id);

    logAudit(req.user!, 'REVIEW_CHATBOT_FEEDBACK', 'chatbot_feedback', req.params.id, { adminStatus });
    const updated = db.prepare(`SELECT * FROM chatbot_feedback WHERE id = ?`).get(req.params.id);
    res.json({ item: updated });
  });

  app.get('/api/admin/chatbot/logs', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (_req, res) => {
    const logs = db
      .prepare(`SELECT * FROM retrieval_logs ORDER BY created_at DESC LIMIT 100`)
      .all();
    res.json({ logs });
  });

  app.get('/api/admin/chatbot/analytics', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (_req, res) => {
    const kpiRow = db
      .prepare(
        `SELECT
           COUNT(*) as totalQuestions,
           SUM(CASE WHEN COALESCE(has_evidence, 1) = 1 AND response_status != 'Tidak ditemui' THEN 1 ELSE 0 END) as answeredWithEvidence,
           SUM(CASE WHEN COALESCE(has_evidence, 1) = 0 OR response_status = 'Tidak ditemui' THEN 1 ELSE 0 END) as noEvidenceCount,
           SUM(CASE WHEN COALESCE(has_conflict, 0) = 1 OR response_status = 'Perlu pengesahan' THEN 1 ELSE 0 END) as conflictQuestionsCount,
           SUM(CASE WHEN COALESCE(invalid_citation_flag, 0) = 1 THEN 1 ELSE 0 END) as invalidCitationCount,
           SUM(CASE WHEN COALESCE(irrelevant_retrieval_flag, 0) = 1 THEN 1 ELSE 0 END) as irrelevantRetrievalCount,
           SUM(CASE WHEN COALESCE(unsupported_claim_flag, 0) = 1 THEN 1 ELSE 0 END) as unsupportedClaimCount,
           SUM(CASE WHEN admin_review_status = 'FLAGGED' THEN 1 ELSE 0 END) as flaggedCount,
           ROUND(AVG(COALESCE(latency_ms, 0)), 1) as avgLatencyMs,
           ROUND(AVG(COALESCE(confidence_score, 0)), 3) as avgConfidenceScore
         FROM retrieval_logs`
      )
      .get() as Record<string, number | null>;

    const fbSummary = db
      .prepare(
        `SELECT
           COUNT(*) as totalFeedback,
           SUM(CASE WHEN rating IN ('TIDAK_TEPAT', 'TIDAK_LENGKAP') THEN 1 ELSE 0 END) as negativeFeedback
         FROM chatbot_feedback`
      )
      .get() as { totalFeedback: number; negativeFeedback: number | null };

    const topCategories = db
      .prepare(
        `SELECT COALESCE(intent_category, query_type, 'UMUM') as category,
                COUNT(*) as count
         FROM retrieval_logs
         GROUP BY COALESCE(intent_category, query_type, 'UMUM')
         ORDER BY count DESC
         LIMIT 10`
      )
      .all();

    const failedQuestions = db
      .prepare(
        `SELECT question,
                COALESCE(intent_category, query_type, 'UMUM') as category,
                response_status as responseStatus,
                admin_review_status as reviewStatus,
                COUNT(*) as frequency,
                MAX(created_at) as lastAskedAt
         FROM retrieval_logs
         WHERE COALESCE(has_evidence, 1) = 0
            OR response_status = 'Tidak ditemui'
            OR admin_review_status = 'FLAGGED'
            OR COALESCE(invalid_citation_flag, 0) = 1
            OR COALESCE(unsupported_claim_flag, 0) = 1
         GROUP BY question, category, response_status, admin_review_status
         ORDER BY frequency DESC, lastAskedAt DESC
         LIMIT 20`
      )
      .all();

    const recentLogs = db
      .prepare(`SELECT * FROM retrieval_logs ORDER BY created_at DESC LIMIT 100`)
      .all();

    res.json({
      summary: {
        totalQuestions: Number(kpiRow?.totalQuestions || 0),
        answeredWithEvidence: Number(kpiRow?.answeredWithEvidence || 0),
        noEvidenceCount: Number(kpiRow?.noEvidenceCount || 0),
        conflictQuestionsCount: Number(kpiRow?.conflictQuestionsCount || 0),
        invalidCitationCount: Number(kpiRow?.invalidCitationCount || 0),
        irrelevantRetrievalCount: Number(kpiRow?.irrelevantRetrievalCount || 0),
        unsupportedClaimCount: Number(kpiRow?.unsupportedClaimCount || 0),
        flaggedCount: Number(kpiRow?.flaggedCount || 0),
        avgLatencyMs: Number(kpiRow?.avgLatencyMs || 0),
        avgConfidenceScore: Number(kpiRow?.avgConfidenceScore || 0),
        totalFeedback: Number(fbSummary?.totalFeedback || 0),
        negativeFeedback: Number(fbSummary?.negativeFeedback || 0),
      },
      topCategories,
      failedQuestions,
      recentLogs,
    });
  });

  app.post('/api/admin/chatbot/logs/:id/flag', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (req: AuthenticatedRequest, res) => {
    const status = String(req.body?.status || 'FLAGGED').toUpperCase();
    const valid = new Set(['FLAGGED', 'RESOLVED', 'OK', 'BELUM_DISEMAK']);
    if (!valid.has(status)) {
      res.status(400).json({ error: 'Status semakan log tidak sah.' });
      return;
    }
    const existing = db.prepare(`SELECT id, question FROM retrieval_logs WHERE id = ?`).get(req.params.id) as
      | { id: string; question: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Rekod log retrieval tidak ditemui.' });
      return;
    }

    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 400)
        : status === 'FLAGGED'
        ? 'Ditandakan oleh pentadbir untuk semakan kualiti jawapan/sitasi'
        : null;

    db.prepare(
      `UPDATE retrieval_logs
       SET admin_review_status = ?,
           admin_flag_reason = COALESCE(?, admin_flag_reason)
       WHERE id = ?`
    ).run(status, reason, req.params.id);

    logAudit(req.user!, 'FLAG_CHATBOT_LOG', 'retrieval_logs', req.params.id, {
      status,
      reason,
      question: existing.question,
    });

    const updated = db.prepare(`SELECT * FROM retrieval_logs WHERE id = ?`).get(req.params.id);
    res.json({ log: updated });
  });

  app.get('/api/admin/chatbot/test-cases', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (_req, res) => {
    const items = db
      .prepare(`SELECT * FROM custom_benchmark_cases ORDER BY created_at DESC LIMIT 100`)
      .all();
    res.json({ items });
  });

  app.post('/api/admin/chatbot/test-cases', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (req: AuthenticatedRequest, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const referenceAnswer = typeof req.body?.referenceAnswer === 'string' ? req.body.referenceAnswer.trim() : '';
    const intentCategory = typeof req.body?.intentCategory === 'string' && req.body.intentCategory.trim()
      ? req.body.intentCategory.trim().slice(0, 60)
      : 'UMUM';
    const expectedSection = typeof req.body?.expectedSection === 'string' && req.body.expectedSection.trim()
      ? req.body.expectedSection.trim().slice(0, 200)
      : null;
    const expectedPagePdfRaw = Number(req.body?.expectedPagePdf);
    const expectedPagePdf = Number.isFinite(expectedPagePdfRaw) && expectedPagePdfRaw > 0 ? Math.round(expectedPagePdfRaw) : null;
    const sourceLogId = typeof req.body?.sourceLogId === 'string' && req.body.sourceLogId.trim()
      ? req.body.sourceLogId.trim()
      : null;

    if (!question || !referenceAnswer) {
      res.status(400).json({ error: 'Soalan dan jawapan rujukan diperlukan untuk menyimpan kes ujian.' });
      return;
    }

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO custom_benchmark_cases (
         id, question, intent_category, reference_answer, expected_section, expected_page_pdf, created_by, source_log_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      question.slice(0, 300),
      intentCategory,
      referenceAnswer.slice(0, 800),
      expectedSection,
      expectedPagePdf,
      req.user!.fullName,
      sourceLogId
    );

    logAudit(req.user!, 'ADD_CUSTOM_BENCHMARK_CASE', 'custom_benchmark_cases', id, {
      question: question.slice(0, 120),
      intentCategory,
      expectedPagePdf,
    });

    const item = db.prepare(`SELECT * FROM custom_benchmark_cases WHERE id = ?`).get(id);
    res.status(201).json({ item });
  });

  app.delete('/api/admin/chatbot/test-cases/:id', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), (req: AuthenticatedRequest, res) => {
    const existing = db.prepare(`SELECT id FROM custom_benchmark_cases WHERE id = ?`).get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Kes ujian tidak ditemui.' });
      return;
    }
    db.prepare(`DELETE FROM custom_benchmark_cases WHERE id = ?`).run(req.params.id);
    logAudit(req.user!, 'DELETE_CUSTOM_BENCHMARK_CASE', 'custom_benchmark_cases', req.params.id);
    res.json({ ok: true });
  });

  app.post('/api/admin/phase3/tests/run', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), async (req: AuthenticatedRequest, res) => {
    const report = await runPhase3ChatbotTests();
    logAudit(req.user!, 'RUN_PHASE3_CHATBOT_TESTS', 'system', null, {
      passed: report.passed,
      total: report.total,
      accuracyPercent: report.accuracyPercent,
    });
    res.json(report);
  });

  app.post('/api/admin/phase3/statistics-tests/run', requireAuth(['SUPER_ADMIN', 'PENTADBIR']), async (req: AuthenticatedRequest, res) => {
    const report = await runTanyaManual21StatisticsTests();
    logAudit(req.user!, 'RUN_TANYA_MANUAL_21_STATISTICS_TESTS', 'system', null, {
      passed: report.passed,
      total: report.total,
      accuracyPercent: report.accuracyPercent,
    });
    res.json(report);
  });

  app.post('/api/admin/phase3/benchmark/run', requireAuth(['SUPER_ADMIN', 'ADMIN', 'PENTADBIR']), async (req: AuthenticatedRequest, res) => {
    const report = await runBenchmark50Suite();
    logAudit(req.user!, 'RUN_BENCHMARK_50_SUITE', 'system', null, {
      passed: report.passed,
      total: report.total,
      metrics: report.metrics,
    });
    res.json(report);
  });

  // =========================================================================
  // FASA 4: SMART LETTER GENERATOR 1.0 + 16-TEST QA SUITE
  // =========================================================================
  registerSmartLetterRoutes(app, logAudit);

  app.post('/api/admin/phase4/tests/run', requireAuth(['SUPER_ADMIN', 'ADMIN', 'PENTADBIR']), async (req: AuthenticatedRequest, res) => {
    const report = await runSmartLetterQaTests();
    logAudit(req.user!, 'RUN_PHASE4_SMART_LETTER_QA', 'system', null, {
      passed: report.passed,
      total: report.total,
    });
    res.json(report);
  });

  // =========================================================================
  // VITE / STATIC ASSETS
  // =========================================================================
  app.use('/assets', express.static(path.resolve(process.cwd(), 'public/assets')));
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`e-MANUAL360 AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start e-MANUAL360 AI server:', err);
  process.exit(1);
});
