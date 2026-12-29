import crypto from 'crypto';
import type { Express, Response } from 'express';
import { getDb } from './db.ts';
import {
  canPrepareLetterRole,
  isAdminRole,
  isApproverRole,
  requireAuth,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  composeSmartLetterFromPrompt,
  refineLetterTextWithAI,
  type SmartLetterTone,
} from './smartLetterAi.ts';
import {
  generateSmartLetterDocxBuffer,
  generateSmartLetterPdfBuffer,
  type SmartLetterExportPayload,
  type SmartLetterHeaderExportConfig,
} from './smartLetterExport.ts';
import { SCHOOL_PROFILE } from './data/canonicalData.ts';

type LogAuditFn = (
  actor: { id?: string | null; fullName: string; role: string },
  action: string,
  targetType: string,
  targetId: string | null,
  details?: Record<string, unknown>
) => void;

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getActiveHeaderSettings(): SmartLetterHeaderExportConfig {
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM letter_header_settings WHERE is_active = 1 ORDER BY updated_at DESC LIMIT 1`)
    .get() as SmartLetterHeaderExportConfig | undefined;
  if (row) return row;
  return {
    school_name: 'SEKOLAH MENENGAH KEBANGSAAN TERIANG HILIR',
    school_code: 'NEE0028',
    address_line_1: 'KM 1, Jalan Sungai Buloh, Simpang Durian',
    address_line_2: '72400 Jelebu, Negeri Sembilan',
    phone: '06-4914411',
    email: 'nee0028@moe.edu.my',
    website: 'www.smkterianghilir1.edu.my',
    slogan_text: 'KEBERSAMAAN THRIANS MEMACU KECEMERLANGAN · “BERKHIDMAT UNTUK NEGARA”',
    logo_left_path: '/assets/letter/img_p0_1.png',
    logo_right_path: '/assets/letter/img_p0_2.png',
    logo_position: 'LEFT',
    default_ref_mode: 'HANDWRITTEN',
    default_font_family: 'Arial',
    default_font_size: 11,
    default_line_spacing: 1.35,
    margin_top_mm: 18,
    margin_bottom_mm: 18,
    margin_left_mm: 22,
    margin_right_mm: 20,
    footer_text: 'Dokumen rasmi SMK Teriang Hilir · Dijana melalui e-MANUAL360 AI',
  };
}

function hydrateLetterRow(row: Record<string, unknown>) {
  return {
    ...row,
    recipients: safeJsonParse<unknown[]>(row.recipients_json, []),
    paragraphs: safeJsonParse<string[]>(row.paragraphs_json, []),
    sk_list: safeJsonParse<string[]>(row.sk_list_json, []),
    attachments: safeJsonParse<string[]>(row.attachments_json, []),
    layout_config: safeJsonParse<Record<string, unknown>>(row.layout_config_json, {}),
    manual_sources: safeJsonParse<unknown[]>(row.manual_sources_json, []),
    validation_warnings: safeJsonParse<string[]>(row.validation_warnings_json, []),
  };
}

function saveLetterVersionSnapshot(
  letterId: string,
  versionNumber: number,
  record: Record<string, unknown>,
  changeSummary: string,
  actor: { id?: string | null; fullName: string }
) {
  const db = getDb();
  db.prepare(
    `INSERT OR REPLACE INTO letter_versions (
      id, letter_id, version_number, snapshot_json, change_summary, created_by, created_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    letterId,
    versionNumber,
    JSON.stringify(record),
    changeSummary,
    actor.id || null,
    actor.fullName
  );
}

function writeLetterAuditLog(
  letterId: string | null,
  actor: { id?: string | null; fullName: string; role: string },
  action: string,
  details: Record<string, unknown> = {}
) {
  const db = getDb();
  db.prepare(
    `INSERT INTO letter_audit_logs (id, letter_id, actor_id, actor_name, actor_role, action, details_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    letterId,
    actor.id || null,
    actor.fullName,
    actor.role,
    action,
    JSON.stringify(details)
  );
}

function buildExportPayload(row: Record<string, unknown>): SmartLetterExportPayload {
  const header = getActiveHeaderSettings();
  return {
    id: String(row.id),
    title: String(row.title || ''),
    subject: String(row.subject || ''),
    ref_mode: row.ref_mode === 'AUTO' ? 'AUTO' : 'HANDWRITTEN',
    reference_number: row.reference_number ? String(row.reference_number) : null,
    letter_date: row.letter_date ? String(row.letter_date) : null,
    recipient_display: String(row.recipient_display || ''),
    recipient_address: row.recipient_address ? String(row.recipient_address) : null,
    salutation: String(row.salutation || 'Tuan / Puan,'),
    opening_text: String(row.opening_text || ''),
    paragraphs: safeJsonParse<string[]>(row.paragraphs_json, []),
    closing_text: String(row.closing_text || 'Sekian, terima kasih.'),
    slogan_block: String(row.slogan_block || '“BERKHIDMAT UNTUK NEGARA”'),
    signatory_name: String(row.signatory_name || 'NORLEILA BINTI ISMAIL'),
    signatory_title: String(row.signatory_title || 'Pengetua, SMK Teriang Hilir'),
    sk_list: safeJsonParse<string[]>(row.sk_list_json, []),
    attachments: safeJsonParse<string[]>(row.attachments_json, []),
    layout_config: safeJsonParse<Record<string, unknown>>(row.layout_config_json, {}),
    header,
  };
}

export function registerSmartLetterRoutes(app: Express, logAudit: LogAuditFn) {
  const db = getDb();

  // 1. Dashboard & Analytics
  app.get('/api/smart-letters/dashboard', (_req, res: Response) => {
    const counts = db
      .prepare(
        `SELECT
           COUNT(*) as totalLetters,
           SUM(CASE WHEN workflow_status = 'DRAFT' THEN 1 ELSE 0 END) as draftCount,
           SUM(CASE WHEN workflow_status IN ('SUBMITTED', 'UNDER_REVIEW') THEN 1 ELSE 0 END) as pendingCount,
           SUM(CASE WHEN workflow_status = 'APPROVED' THEN 1 ELSE 0 END) as approvedCount,
           SUM(CASE WHEN workflow_status = 'ISSUED' THEN 1 ELSE 0 END) as issuedCount,
           SUM(CASE WHEN workflow_status = 'ARCHIVED' THEN 1 ELSE 0 END) as archivedCount,
           SUM(CASE WHEN workflow_status = 'REJECTED' THEN 1 ELSE 0 END) as rejectedCount,
           SUM(CASE WHEN is_printed = 1 THEN 1 ELSE 0 END) as printedLettersCount,
           COALESCE(SUM(printed_count), 0) as totalPrints
         FROM letter_records`
      )
      .get() as Record<string, number | null>;

    const byCategory = db
      .prepare(
        `SELECT category, COUNT(*) as count
         FROM letter_records
         GROUP BY category
         ORDER BY count DESC`
      )
      .all();

    const recentLetters = (
      db
        .prepare(
          `SELECT id, template_code, category, title, subject, ref_mode, reference_number, letter_date,
                  recipient_display, signatory_name, workflow_status, is_printed, printed_count,
                  current_version, created_by_name, created_at, updated_at
           FROM letter_records
           ORDER BY updated_at DESC
           LIMIT 12`
        )
        .all() as Array<Record<string, unknown>>
    );

    const templatesCount = (
      db.prepare(`SELECT COUNT(*) as c FROM letter_templates WHERE is_active = 1`).get() as { c: number }
    ).c;

    const topTemplates = db
      .prepare(
        `SELECT lt.id, lt.code, lt.name, lt.category, COUNT(lr.id) as usage_count
         FROM letter_templates lt
         LEFT JOIN letter_records lr ON lr.template_id = lt.id OR lr.template_code = lt.code
         WHERE lt.is_active = 1
         GROUP BY lt.id
         ORDER BY usage_count DESC, lt.name ASC
         LIMIT 8`
      )
      .all();

    res.json({
      stats: {
        totalLetters: Number(counts?.totalLetters || 0),
        draftCount: Number(counts?.draftCount || 0),
        pendingCount: Number(counts?.pendingCount || 0),
        approvedCount: Number(counts?.approvedCount || 0),
        issuedCount: Number(counts?.issuedCount || 0),
        archivedCount: Number(counts?.archivedCount || 0),
        rejectedCount: Number(counts?.rejectedCount || 0),
        printedLettersCount: Number(counts?.printedLettersCount || 0),
        totalPrints: Number(counts?.totalPrints || 0),
        templatesCount,
      },
      byCategory,
      recentLetters,
      topTemplates,
    });
  });

  // 2. Templates CRUD (15 Official Categories)
  app.get('/api/smart-letters/templates', (_req, res: Response) => {
    const rows = db
      .prepare(`SELECT * FROM letter_templates WHERE is_active = 1 ORDER BY is_default_system DESC, name ASC`)
      .all() as Array<Record<string, unknown>>;
    res.json({
      templates: rows.map((r) => ({
        ...r,
        required_fields: safeJsonParse<string[]>(r.required_fields_json, []),
      })),
    });
  });

  app.post('/api/smart-letters/templates', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!isAdminRole(req.user?.role)) {
      res.status(403).json({ error: 'Hanya Admin atau Super Admin dibenarkan mencipta templat rasmi baharu.' });
      return;
    }
    const {
      name,
      code,
      category,
      description,
      subjectTemplate,
      bodyTemplate,
      footerNote,
      signatoryName,
      signatoryTitle,
      defaultHeaderMode,
      defaultRefMode,
      isLocked,
      requiredFields,
    } = req.body || {};

    if (!name || !subjectTemplate || !bodyTemplate) {
      res.status(400).json({ error: 'Nama templat, templat tajuk, dan templat isi diperlukan.' });
      return;
    }

    const id = crypto.randomUUID();
    const cleanCode = String(code || `TPL_CUSTOM_${Date.now()}`)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '_');

    db.prepare(
      `INSERT INTO letter_templates (
        id, name, code, category, description, subject_template, body_template,
        footer_note, signatory_name, signatory_title, default_header_mode,
        default_ref_mode, is_locked, is_default_system, required_fields_json, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1)`
    ).run(
      id,
      String(name).trim(),
      cleanCode,
      String(category || 'MAKLUMAN').toUpperCase(),
      description ? String(description).trim() : null,
      String(subjectTemplate).trim(),
      String(bodyTemplate).trim(),
      footerNote ? String(footerNote).trim() : null,
      String(signatoryName || 'NORLEILA BINTI ISMAIL').trim(),
      String(signatoryTitle || 'Pengetua, SMK Teriang Hilir').trim(),
      ['LEFT', 'CENTER', 'DUAL'].includes(String(defaultHeaderMode)) ? String(defaultHeaderMode) : 'LEFT',
      defaultRefMode === 'AUTO' ? 'AUTO' : 'HANDWRITTEN',
      isLocked ? 1 : 0,
      JSON.stringify(Array.isArray(requiredFields) ? requiredFields : [])
    );

    logAudit(req.user!, 'CREATE_SMART_TEMPLATE', 'letter_templates', id, { code: cleanCode, category });
    const created = db.prepare(`SELECT * FROM letter_templates WHERE id = ?`).get(id);
    res.status(201).json({ template: created });
  });

  app.put('/api/smart-letters/templates/:id', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!isAdminRole(req.user?.role)) {
      res.status(403).json({ error: 'Hanya Admin atau Super Admin dibenarkan menyunting templat.' });
      return;
    }
    const existing = db.prepare(`SELECT * FROM letter_templates WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Templat surat tidak ditemui.' });
      return;
    }
    const {
      name,
      category,
      description,
      subjectTemplate,
      bodyTemplate,
      footerNote,
      signatoryName,
      signatoryTitle,
      defaultHeaderMode,
      defaultRefMode,
      isLocked,
    } = req.body || {};

    if (existing.is_locked === 1 && isLocked === undefined && req.body?.unlockOverride !== true) {
      // Allow toggling lock status by Admin, otherwise protect locked content
      if (subjectTemplate || bodyTemplate) {
        res.status(423).json({
          error: 'Templat ini dikunci. Buka kunci templat atau duplikasikan dahulu sebelum mengubah kandungan teras.',
        });
        return;
      }
    }

    db.prepare(
      `UPDATE letter_templates
       SET name = COALESCE(?, name),
           category = COALESCE(?, category),
           description = COALESCE(?, description),
           subject_template = COALESCE(?, subject_template),
           body_template = COALESCE(?, body_template),
           footer_note = COALESCE(?, footer_note),
           signatory_name = COALESCE(?, signatory_name),
           signatory_title = COALESCE(?, signatory_title),
           default_header_mode = COALESCE(?, default_header_mode),
           default_ref_mode = COALESCE(?, default_ref_mode),
           is_locked = COALESCE(?, is_locked),
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      name || null,
      category ? String(category).toUpperCase() : null,
      description !== undefined ? description : null,
      subjectTemplate || null,
      bodyTemplate || null,
      footerNote !== undefined ? footerNote : null,
      signatoryName || null,
      signatoryTitle || null,
      defaultHeaderMode || null,
      defaultRefMode || null,
      typeof isLocked === 'boolean' ? (isLocked ? 1 : 0) : null,
      req.params.id
    );

    logAudit(req.user!, 'UPDATE_SMART_TEMPLATE', 'letter_templates', req.params.id);
    const updated = db.prepare(`SELECT * FROM letter_templates WHERE id = ?`).get(req.params.id);
    res.json({ template: updated });
  });

  app.post('/api/smart-letters/templates/:id/clone', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const src = db.prepare(`SELECT * FROM letter_templates WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!src) {
      res.status(404).json({ error: 'Templat asal tidak ditemui.' });
      return;
    }
    const id = crypto.randomUUID();
    const newCode = `${src.code}_SALINAN_${Date.now().toString().slice(-4)}`;
    db.prepare(
      `INSERT INTO letter_templates (
        id, name, code, category, description, subject_template, body_template,
        footer_note, signatory_name, signatory_title, default_header_mode,
        default_ref_mode, is_locked, is_default_system, required_fields_json, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 1)`
    ).run(
      id,
      `${src.name} (Salinan)`,
      newCode,
      src.category,
      src.description,
      src.subject_template,
      src.body_template,
      src.footer_note,
      src.signatory_name,
      src.signatory_title,
      src.default_header_mode,
      src.default_ref_mode,
      src.required_fields_json || '[]'
    );
    const cloned = db.prepare(`SELECT * FROM letter_templates WHERE id = ?`).get(id);
    res.status(201).json({ template: cloned });
  });

  app.delete('/api/smart-letters/templates/:id', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!isAdminRole(req.user?.role)) {
      res.status(403).json({ error: 'Hanya Admin dibenarkan memadam templat.' });
      return;
    }
    const tpl = db.prepare(`SELECT is_default_system, is_locked FROM letter_templates WHERE id = ?`).get(req.params.id) as
      | { is_default_system: number; is_locked: number }
      | undefined;
    if (!tpl) {
      res.status(404).json({ error: 'Templat tidak ditemui.' });
      return;
    }
    if (tpl.is_default_system === 1 || tpl.is_locked === 1) {
      res.status(400).json({ error: 'Templat sistem lalai atau templat terkunci tidak boleh dipadam.' });
      return;
    }
    db.prepare(`UPDATE letter_templates SET is_active = 0 WHERE id = ?`).run(req.params.id);
    res.json({ ok: true });
  });

  // 3. Letterhead & Layout Settings
  app.get('/api/smart-letters/settings/header', (_req, res: Response) => {
    res.json({ settings: getActiveHeaderSettings() });
  });

  app.put('/api/smart-letters/settings/header', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!isAdminRole(req.user?.role)) {
      res.status(403).json({ error: 'Hanya Admin atau Super Admin dibenarkan mengubah tetapan kepala surat rasmi.' });
      return;
    }
    const active = getActiveHeaderSettings() as unknown as Record<string, unknown>;
    const b = req.body || {};
    const validPos = ['LEFT', 'CENTER', 'DUAL'].includes(String(b.logo_position || active.logo_position))
      ? String(b.logo_position || active.logo_position)
      : 'LEFT';
    const validRef = ['HANDWRITTEN', 'AUTO'].includes(String(b.default_ref_mode || active.default_ref_mode))
      ? String(b.default_ref_mode || active.default_ref_mode)
      : 'HANDWRITTEN';

    db.prepare(
      `UPDATE letter_header_settings
       SET school_name = ?,
           school_code = ?,
           address_line_1 = ?,
           address_line_2 = ?,
           phone = ?,
           email = ?,
           website = ?,
           slogan_text = ?,
           logo_position = ?,
           default_ref_mode = ?,
           default_font_family = ?,
           default_font_size = ?,
           default_line_spacing = ?,
           margin_top_mm = ?,
           margin_bottom_mm = ?,
           margin_left_mm = ?,
           margin_right_mm = ?,
           footer_text = ?,
           updated_by = ?,
           updated_at = datetime('now')
       WHERE is_active = 1`
    ).run(
      String(b.school_name ?? active.school_name),
      String(b.school_code ?? active.school_code),
      String(b.address_line_1 ?? active.address_line_1),
      String(b.address_line_2 ?? active.address_line_2),
      String(b.phone ?? active.phone),
      String(b.email ?? active.email),
      String(b.website ?? active.website),
      String(b.slogan_text ?? active.slogan_text),
      validPos,
      validRef,
      String(b.default_font_family ?? active.default_font_family),
      Number(b.default_font_size ?? active.default_font_size),
      Number(b.default_line_spacing ?? active.default_line_spacing),
      Number(b.margin_top_mm ?? active.margin_top_mm),
      Number(b.margin_bottom_mm ?? active.margin_bottom_mm),
      Number(b.margin_left_mm ?? active.margin_left_mm),
      Number(b.margin_right_mm ?? active.margin_right_mm),
      b.footer_text !== undefined ? b.footer_text : active.footer_text,
      req.user!.fullName
    );

    logAudit(req.user!, 'UPDATE_LETTER_HEADER_SETTINGS', 'letter_header_settings', null, {
      logoPosition: validPos,
      defaultRefMode: validRef,
    });
    res.json({ settings: getActiveHeaderSettings() });
  });

  // 4. Signatory Management
  app.get('/api/smart-letters/signatories', (_req, res: Response) => {
    const signatories = db
      .prepare(`SELECT * FROM letter_signatories ORDER BY priority_order ASC, full_name ASC`)
      .all();
    res.json({ signatories });
  });

  app.post('/api/smart-letters/signatories', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!isAdminRole(req.user?.role)) {
      res.status(403).json({ error: 'Hanya Admin dibenarkan menambah penandatangan rasmi.' });
      return;
    }
    const { teacherId, fullName, jawatanRasmi, gred, departmentScope, priorityOrder, isDefaultPrincipal } = req.body || {};
    if (!fullName || !jawatanRasmi) {
      res.status(400).json({ error: 'Nama penuh dan jawatan rasmi penandatangan diperlukan.' });
      return;
    }
    const id = crypto.randomUUID();
    if (isDefaultPrincipal) {
      db.prepare(`UPDATE letter_signatories SET is_default_principal = 0`).run();
    }
    db.prepare(
      `INSERT INTO letter_signatories (
        id, teacher_id, full_name, jawatan_rasmi, gred, department_scope,
        priority_order, is_default_principal, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      id,
      teacherId || null,
      String(fullName).trim().toUpperCase(),
      String(jawatanRasmi).trim(),
      gred ? String(gred).trim() : null,
      String(departmentScope || 'UMUM').toUpperCase(),
      Number(priorityOrder || 10),
      isDefaultPrincipal ? 1 : 0
    );
    const created = db.prepare(`SELECT * FROM letter_signatories WHERE id = ?`).get(id);
    res.status(201).json({ signatory: created });
  });

  app.put('/api/smart-letters/signatories/:id', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!isAdminRole(req.user?.role)) {
      res.status(403).json({ error: 'Hanya Admin dibenarkan mengubah penandatangan rasmi.' });
      return;
    }
    const { fullName, jawatanRasmi, gred, departmentScope, priorityOrder, isDefaultPrincipal, isActive } = req.body || {};
    if (isDefaultPrincipal) {
      db.prepare(`UPDATE letter_signatories SET is_default_principal = 0`).run();
    }
    db.prepare(
      `UPDATE letter_signatories
       SET full_name = COALESCE(?, full_name),
           jawatan_rasmi = COALESCE(?, jawatan_rasmi),
           gred = COALESCE(?, gred),
           department_scope = COALESCE(?, department_scope),
           priority_order = COALESCE(?, priority_order),
           is_default_principal = COALESCE(?, is_default_principal),
           is_active = COALESCE(?, is_active),
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      fullName ? String(fullName).trim().toUpperCase() : null,
      jawatanRasmi ? String(jawatanRasmi).trim() : null,
      gred !== undefined ? gred : null,
      departmentScope ? String(departmentScope).toUpperCase() : null,
      priorityOrder !== undefined ? Number(priorityOrder) : null,
      typeof isDefaultPrincipal === 'boolean' ? (isDefaultPrincipal ? 1 : 0) : null,
      typeof isActive === 'boolean' ? (isActive ? 1 : 0) : null,
      req.params.id
    );
    const updated = db.prepare(`SELECT * FROM letter_signatories WHERE id = ?`).get(req.params.id);
    res.json({ signatory: updated });
  });

  // 5. Recipients Directory (Manual-verified Teachers + Staff + External + Groups)
  app.get('/api/smart-letters/recipients', (_req, res: Response) => {
    const external = db.prepare(`SELECT * FROM letter_recipients ORDER BY verification_status DESC, full_name ASC`).all();
    const teachers = db
      .prepare(`SELECT id, bil_manual, full_name, jawatan_hakiki, gred, unit_bidang, source_page_pdf, source_page_printed FROM teachers ORDER BY bil_manual ASC`)
      .all();
    const staff = db
      .prepare(`SELECT id, bil_manual, full_name, jawatan, gred, unit, source_page_pdf, source_page_printed FROM staff ORDER BY bil_manual ASC`)
      .all();

    const gkmps = (teachers as Array<{ id: string; full_name: string; jawatan_hakiki: string; source_page_pdf: number; source_page_printed: number | null }>).filter(
      (t) => /GKMP|GURU KANAN MATA PELAJARAN/i.test(t.jawatan_hakiki)
    );
    const pentadbir = (teachers as Array<{ id: string; full_name: string; jawatan_hakiki: string }>).filter((t) =>
      /PENGETUA|PENOLONG KANAN/i.test(t.jawatan_hakiki)
    );

    res.json({
      external,
      teachers,
      staff,
      groups: [
        {
          code: 'SEMUA_GKMP',
          label: `Semua Guru Kanan Mata Pelajaran / GKMP (${gkmps.length} orang)`,
          members: gkmps,
          address: `${SCHOOL_PROFILE.namaSekolah}, 72400 Simpang Durian, Negeri Sembilan`,
        },
        {
          code: 'SEMUA_PENTADBIR',
          label: `Barisan Pengurusan & Pentadbir (${pentadbir.length} orang)`,
          members: pentadbir,
          address: `${SCHOOL_PROFILE.namaSekolah}, 72400 Simpang Durian, Negeri Sembilan`,
        },
        {
          code: 'SEMUA_GURU',
          label: `Semua Guru Rasmi (${teachers.length} orang)`,
          members: [],
          address: `${SCHOOL_PROFILE.namaSekolah}, 72400 Simpang Durian, Negeri Sembilan`,
        },
      ],
    });
  });

  app.post('/api/smart-letters/recipients', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const { recipientType, fullName, titleOrJawatan, organization, address, email, phone } = req.body || {};
    if (!fullName || !organization) {
      res.status(400).json({ error: 'Nama penerima dan organisasi diperlukan.' });
      return;
    }
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO letter_recipients (
        id, recipient_type, full_name, title_or_jawatan, organization, address,
        email, phone, source_type, verification_status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'TAMBAHAN_PENGGUNA', 'Belum disemak', ?)`
    ).run(
      id,
      String(recipientType || 'LUAR').toUpperCase(),
      String(fullName).trim(),
      titleOrJawatan ? String(titleOrJawatan).trim() : null,
      String(organization).trim(),
      address ? String(address).trim() : null,
      email ? String(email).trim() : null,
      phone ? String(phone).trim() : null,
      req.user!.id
    );
    const created = db.prepare(`SELECT * FROM letter_recipients WHERE id = ?`).get(id);
    res.status(201).json({ recipient: created });
  });

  // 6. Optional Atomic Reference Number Sequences
  app.get('/api/smart-letters/references/sequences', (_req, res: Response) => {
    const sequences = db.prepare(`SELECT * FROM letter_reference_sequences ORDER BY unit_code ASC`).all();
    res.json({ sequences });
  });

  app.post('/api/smart-letters/references/allocate', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const { sequenceId } = req.body || {};
    if (!sequenceId) {
      res.status(400).json({ error: 'ID jujukan rujukan diperlukan.' });
      return;
    }

    const tx = db.transaction(() => {
      const seq = db
        .prepare(`SELECT * FROM letter_reference_sequences WHERE id = ?`)
        .get(sequenceId) as
        | { id: string; prefix: string; year: number; last_number: number; padding_length: number }
        | undefined;
      if (!seq) return null;

      let nextNum = seq.last_number + 1;
      let candidate = `${seq.prefix}(${String(nextNum).padStart(seq.padding_length, '0')})`;

      // Duplicate check against letter_records
      while (db.prepare(`SELECT id FROM letter_records WHERE reference_number = ? LIMIT 1`).get(candidate)) {
        nextNum++;
        candidate = `${seq.prefix}(${String(nextNum).padStart(seq.padding_length, '0')})`;
      }

      db.prepare(`UPDATE letter_reference_sequences SET last_number = ?, updated_at = datetime('now') WHERE id = ?`).run(
        nextNum,
        seq.id
      );

      return { referenceNumber: candidate, sequenceId: seq.id, allocatedNumber: nextNum };
    });

    const allocated = tx();
    if (!allocated) {
      res.status(404).json({ error: 'Jujukan rujukan tidak ditemui.' });
      return;
    }

    logAudit(req.user!, 'ALLOCATE_REFERENCE_NUMBER', 'letter_reference_sequences', allocated.sequenceId, {
      referenceNumber: allocated.referenceNumber,
    });
    res.json(allocated);
  });

  // 7. AI Compose & 5-Tone Refine
  app.post('/api/smart-letters/ai/compose', requireAuth(), async (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const { prompt, templateCode, category, contextText, preferredTone } = req.body || {};
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Sila masukkan arahan atau tujuan surat.' });
      return;
    }
    const composed = await composeSmartLetterFromPrompt({
      prompt: prompt.trim().slice(0, 1200),
      templateCode: typeof templateCode === 'string' ? templateCode : undefined,
      category: typeof category === 'string' ? category : undefined,
      contextText: typeof contextText === 'string' ? contextText.slice(0, 3000) : undefined,
      actorName: req.user?.fullName,
      preferredTone: preferredTone as SmartLetterTone | undefined,
    });
    res.json({ draft: composed });
  });

  app.post('/api/smart-letters/ai/refine', requireAuth(), async (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const { subject, openingText, paragraphs, tone, customInstruction } = req.body || {};
    if (!subject || !Array.isArray(paragraphs)) {
      res.status(400).json({ error: 'Tajuk dan perenggan surat diperlukan untuk penyuntingan AI.' });
      return;
    }
    const refined = await refineLetterTextWithAI({
      subject: String(subject),
      openingText: String(openingText || ''),
      paragraphs: paragraphs.map(String),
      tone: (tone || 'FORMAL_STANDARD') as SmartLetterTone,
      customInstruction: typeof customInstruction === 'string' ? customInstruction.slice(0, 400) : undefined,
    });
    res.json(refined);
  });

  // 8. Letter Records CRUD + Archive + Version History + Workflow + Comments
  app.get('/api/smart-letters', (req: AuthenticatedRequest, res: Response) => {
    const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.toUpperCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let sql = `SELECT * FROM letter_records WHERE 1=1`;
    const params: unknown[] = [];

    if (status && status !== 'SEMUA') {
      if (status === 'PENDING') {
        sql += ` AND workflow_status IN ('SUBMITTED', 'UNDER_REVIEW')`;
      } else {
        sql += ` AND workflow_status = ?`;
        params.push(status);
      }
    }
    if (category && category !== 'SEMUA') {
      sql += ` AND category = ?`;
      params.push(category);
    }
    if (q) {
      sql += ` AND (LOWER(title) LIKE ? OR LOWER(subject) LIKE ? OR LOWER(recipient_display) LIKE ? OR LOWER(COALESCE(reference_number,'')) LIKE ?)`;
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }

    sql += ` ORDER BY updated_at DESC LIMIT 200`;
    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    res.json({ letters: rows.map(hydrateLetterRow) });
  });

  app.get('/api/smart-letters/:id', (req, res: Response) => {
    const row = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Rekod surat tidak ditemui.' });
      return;
    }
    const versions = db
      .prepare(`SELECT id, version_number, change_summary, created_by_name, created_at FROM letter_versions WHERE letter_id = ? ORDER BY version_number DESC`)
      .all(row.id);
    const approvals = db
      .prepare(`SELECT * FROM letter_approvals WHERE letter_id = ? ORDER BY created_at DESC`)
      .all(row.id);
    const comments = db
      .prepare(`SELECT * FROM letter_comments WHERE letter_id = ? ORDER BY created_at ASC`)
      .all(row.id);
    const auditLogs = db
      .prepare(`SELECT * FROM letter_audit_logs WHERE letter_id = ? ORDER BY created_at DESC LIMIT 50`)
      .all(row.id);

    res.json({
      letter: hydrateLetterRow(row),
      versions,
      approvals,
      comments,
      auditLogs,
    });
  });

  app.post('/api/smart-letters', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const b = req.body || {};
    const subject = String(b.subject || '').trim();
    if (!subject) {
      res.status(400).json({ error: 'Tajuk surat wajib diisi.' });
      return;
    }

    const refNum = typeof b.referenceNumber === 'string' && b.referenceNumber.trim() ? b.referenceNumber.trim() : null;
    if (refNum) {
      const dup = db.prepare(`SELECT id, title FROM letter_records WHERE reference_number = ? LIMIT 1`).get(refNum) as
        | { id: string; title: string }
        | undefined;
      if (dup) {
        res.status(409).json({
          error: `Nombor rujukan "${refNum}" telah digunakan oleh surat "${dup.title}". Sila pilih nombor rujukan lain atau guna mod tulis tangan.`,
        });
        return;
      }
    }

    const id = crypto.randomUUID();
    const refMode = b.refMode === 'AUTO' ? 'AUTO' : 'HANDWRITTEN';
    const title = String(b.title || subject).trim().slice(0, 140);
    const paragraphs = Array.isArray(b.paragraphs) ? b.paragraphs.map(String) : [];

    db.prepare(
      `INSERT INTO letter_records (
        id, template_id, template_code, category, title, subject,
        ref_mode, reference_number, reference_sequence_id, letter_date,
        recipient_type, recipients_json, recipient_display, recipient_address,
        salutation, opening_text, paragraphs_json, closing_text, slogan_block,
        signatory_id, signatory_name, signatory_title,
        sk_list_json, attachments_json, layout_config_json, manual_sources_json,
        ai_prompt, tone_used, workflow_status, validation_warnings_json,
        current_version, created_by, created_by_name
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT', ?, 1, ?, ?)`
    ).run(
      id,
      b.templateId || null,
      b.templateCode || 'CUSTOM_SMART',
      String(b.category || 'MAKLUMAN').toUpperCase(),
      title,
      subject,
      refMode,
      refNum,
      b.referenceSequenceId || null,
      b.letterDate || null,
      String(b.recipientType || 'DALAMAN').toUpperCase(),
      JSON.stringify(Array.isArray(b.recipients) ? b.recipients : []),
      String(b.recipientDisplay || 'Semua Guru / Pegawai Berkenaan'),
      b.recipientAddress ? String(b.recipientAddress) : '',
      String(b.salutation || 'Tuan / Puan,'),
      String(b.openingText || 'Dengan segala hormatnya perkara di atas adalah dirujuk.'),
      JSON.stringify(paragraphs),
      String(b.closingText || 'Sekian, terima kasih.'),
      String(b.sloganBlock || '“BERKHIDMAT UNTUK NEGARA”'),
      b.signatoryId || null,
      String(b.signatoryName || 'NORLEILA BINTI ISMAIL'),
      String(b.signatoryTitle || 'Pengetua, SMK Teriang Hilir'),
      JSON.stringify(Array.isArray(b.skList) ? b.skList : []),
      JSON.stringify(Array.isArray(b.attachments) ? b.attachments : []),
      JSON.stringify(b.layoutConfig && typeof b.layoutConfig === 'object' ? b.layoutConfig : {}),
      JSON.stringify(Array.isArray(b.manualSources) ? b.manualSources : []),
      b.aiPrompt ? String(b.aiPrompt) : null,
      String(b.toneUsed || 'FORMAL_STANDARD'),
      JSON.stringify(Array.isArray(b.validationWarnings) ? b.validationWarnings : []),
      req.user!.id,
      req.user!.fullName
    );

    const created = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(id) as Record<string, unknown>;
    saveLetterVersionSnapshot(id, 1, created, 'Draf awal dicipta', req.user!);
    writeLetterAuditLog(id, req.user!, 'CREATE_LETTER', { category: created.category, refMode });
    logAudit(req.user!, 'CREATE_SMART_LETTER', 'letter_records', id, { title });

    res.status(201).json({ letter: hydrateLetterRow(created) });
  });

  app.put('/api/smart-letters/:id', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const existing = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Rekod surat tidak ditemui.' });
      return;
    }
    if (existing.workflow_status === 'ARCHIVED' && !isAdminRole(req.user?.role)) {
      res.status(403).json({ error: 'Surat yang telah diarkibkan tidak boleh disunting oleh bukan pentadbir.' });
      return;
    }

    const b = req.body || {};
    const refNum =
      b.referenceNumber !== undefined
        ? typeof b.referenceNumber === 'string' && b.referenceNumber.trim()
          ? b.referenceNumber.trim()
          : null
        : (existing.reference_number as string | null);

    if (refNum && refNum !== existing.reference_number) {
      const dup = db
        .prepare(`SELECT id, title FROM letter_records WHERE reference_number = ? AND id != ? LIMIT 1`)
        .get(refNum, req.params.id) as { id: string; title: string } | undefined;
      if (dup) {
        res.status(409).json({
          error: `Nombor rujukan "${refNum}" telah digunakan oleh surat "${dup.title}".`,
        });
        return;
      }
    }

    const nextVer = Number(existing.current_version || 1) + 1;

    db.prepare(
      `UPDATE letter_records
       SET category = COALESCE(?, category),
           title = COALESCE(?, title),
           subject = COALESCE(?, subject),
           ref_mode = COALESCE(?, ref_mode),
           reference_number = ?,
           letter_date = ?,
           recipient_type = COALESCE(?, recipient_type),
           recipients_json = COALESCE(?, recipients_json),
           recipient_display = COALESCE(?, recipient_display),
           recipient_address = COALESCE(?, recipient_address),
           salutation = COALESCE(?, salutation),
           opening_text = COALESCE(?, opening_text),
           paragraphs_json = COALESCE(?, paragraphs_json),
           closing_text = COALESCE(?, closing_text),
           slogan_block = COALESCE(?, slogan_block),
           signatory_id = COALESCE(?, signatory_id),
           signatory_name = COALESCE(?, signatory_name),
           signatory_title = COALESCE(?, signatory_title),
           sk_list_json = COALESCE(?, sk_list_json),
           attachments_json = COALESCE(?, attachments_json),
           layout_config_json = COALESCE(?, layout_config_json),
           manual_sources_json = COALESCE(?, manual_sources_json),
           tone_used = COALESCE(?, tone_used),
           validation_warnings_json = COALESCE(?, validation_warnings_json),
           current_version = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      b.category ? String(b.category).toUpperCase() : null,
      b.title ? String(b.title).trim().slice(0, 140) : null,
      b.subject ? String(b.subject).trim() : null,
      b.refMode || null,
      refNum,
      b.letterDate !== undefined ? (b.letterDate ? String(b.letterDate).trim() : null) : existing.letter_date,
      b.recipientType || null,
      b.recipients ? JSON.stringify(b.recipients) : null,
      b.recipientDisplay !== undefined ? String(b.recipientDisplay) : null,
      b.recipientAddress !== undefined ? String(b.recipientAddress) : null,
      b.salutation || null,
      b.openingText !== undefined ? String(b.openingText) : null,
      Array.isArray(b.paragraphs) ? JSON.stringify(b.paragraphs.map(String)) : null,
      b.closingText !== undefined ? String(b.closingText) : null,
      b.sloganBlock !== undefined ? String(b.sloganBlock) : null,
      b.signatoryId !== undefined ? b.signatoryId : null,
      b.signatoryName || null,
      b.signatoryTitle || null,
      Array.isArray(b.skList) ? JSON.stringify(b.skList) : null,
      Array.isArray(b.attachments) ? JSON.stringify(b.attachments) : null,
      b.layoutConfig ? JSON.stringify(b.layoutConfig) : null,
      Array.isArray(b.manualSources) ? JSON.stringify(b.manualSources) : null,
      b.toneUsed || null,
      Array.isArray(b.validationWarnings) ? JSON.stringify(b.validationWarnings) : null,
      nextVer,
      req.params.id
    );

    const updated = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as Record<string, unknown>;
    saveLetterVersionSnapshot(
      req.params.id,
      nextVer,
      updated,
      String(b.changeSummary || `Kemaskini kandungan surat (v${nextVer})`),
      req.user!
    );
    writeLetterAuditLog(req.params.id, req.user!, 'UPDATE_LETTER', { version: nextVer });

    res.json({ letter: hydrateLetterRow(updated) });
  });

  app.delete('/api/smart-letters/:id', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    const existing = db.prepare(`SELECT id, created_by, workflow_status FROM letter_records WHERE id = ?`).get(req.params.id) as
      | { id: string; created_by: string | null; workflow_status: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Surat tidak ditemui.' });
      return;
    }
    const isOwner = existing.created_by === req.user?.id;
    if (!isAdminRole(req.user?.role) && (!isOwner || existing.workflow_status !== 'DRAFT')) {
      res.status(403).json({ error: 'Hanya pemilik draf atau Admin boleh memadam rekod surat ini.' });
      return;
    }
    db.prepare(`DELETE FROM letter_records WHERE id = ?`).run(req.params.id);
    logAudit(req.user!, 'DELETE_SMART_LETTER', 'letter_records', req.params.id);
    res.json({ ok: true });
  });

  app.post('/api/smart-letters/:id/duplicate', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const src = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!src) {
      res.status(404).json({ error: 'Surat asal tidak ditemui.' });
      return;
    }
    const newId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO letter_records (
        id, template_id, template_code, category, title, subject,
        ref_mode, reference_number, letter_date,
        recipient_type, recipients_json, recipient_display, recipient_address,
        salutation, opening_text, paragraphs_json, closing_text, slogan_block,
        signatory_id, signatory_name, signatory_title,
        sk_list_json, attachments_json, layout_config_json, manual_sources_json,
        ai_prompt, tone_used, workflow_status, validation_warnings_json,
        current_version, created_by, created_by_name
      ) VALUES (?, ?, ?, ?, ?, ?, 'HANDWRITTEN', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT', ?, 1, ?, ?)`
    ).run(
      newId,
      src.template_id,
      src.template_code,
      src.category,
      `${src.title} (Salinan)`,
      src.subject,
      src.letter_date,
      src.recipient_type,
      src.recipients_json,
      src.recipient_display,
      src.recipient_address,
      src.salutation,
      src.opening_text,
      src.paragraphs_json,
      src.closing_text,
      src.slogan_block,
      src.signatory_id,
      src.signatory_name,
      src.signatory_title,
      src.sk_list_json,
      src.attachments_json,
      src.layout_config_json,
      src.manual_sources_json,
      src.ai_prompt,
      src.tone_used,
      src.validation_warnings_json,
      req.user!.id,
      req.user!.fullName
    );
    const created = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(newId) as Record<string, unknown>;
    saveLetterVersionSnapshot(newId, 1, created, `Diduplikasi daripada surat ${src.id}`, req.user!);
    res.status(201).json({ letter: hydrateLetterRow(created) });
  });

  app.post('/api/smart-letters/:id/save-as-template', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const src = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!src) {
      res.status(404).json({ error: 'Surat tidak ditemui.' });
      return;
    }
    const tplId = crypto.randomUUID();
    const paragraphs = safeJsonParse<string[]>(src.paragraphs_json, []);
    const bodyTemplate = [src.opening_text, ...paragraphs, src.closing_text].filter(Boolean).join('\n\n');
    const code = `TPL_SAVED_${Date.now().toString().slice(-6)}`;

    db.prepare(
      `INSERT INTO letter_templates (
        id, name, code, category, description, subject_template, body_template,
        footer_note, signatory_name, signatory_title, default_header_mode,
        default_ref_mode, is_locked, is_default_system, required_fields_json, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'LEFT', 'HANDWRITTEN', 0, 0, '[]', 1)`
    ).run(
      tplId,
      String(req.body?.templateName || src.title || 'Templat Tersimpan'),
      code,
      src.category,
      `Templat dijana daripada surat oleh ${req.user!.fullName}`,
      src.subject,
      bodyTemplate,
      null,
      src.signatory_name,
      src.signatory_title
    );

    const created = db.prepare(`SELECT * FROM letter_templates WHERE id = ?`).get(tplId);
    res.status(201).json({ template: created });
  });

  // 9. Version History & Restore
  app.get('/api/smart-letters/:id/versions', (req, res: Response) => {
    const versions = db
      .prepare(`SELECT id, letter_id, version_number, change_summary, created_by_name, created_at FROM letter_versions WHERE letter_id = ? ORDER BY version_number DESC`)
      .all(req.params.id);
    res.json({ versions });
  });

  app.post('/api/smart-letters/:id/versions/:verId/restore', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const ver = db
      .prepare(`SELECT * FROM letter_versions WHERE id = ? AND letter_id = ?`)
      .get(req.params.verId, req.params.id) as { version_number: number; snapshot_json: string } | undefined;
    if (!ver) {
      res.status(404).json({ error: 'Versi sejarah surat tidak ditemui.' });
      return;
    }
    const snap = JSON.parse(ver.snapshot_json) as Record<string, unknown>;
    const existing = db.prepare(`SELECT current_version FROM letter_records WHERE id = ?`).get(req.params.id) as
      | { current_version: number }
      | undefined;
    const nextVer = Number(existing?.current_version || 1) + 1;

    db.prepare(
      `UPDATE letter_records
       SET title = ?, subject = ?, opening_text = ?, paragraphs_json = ?,
           closing_text = ?, slogan_block = ?, recipient_display = ?, recipient_address = ?,
           signatory_name = ?, signatory_title = ?, current_version = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      snap.title,
      snap.subject,
      snap.opening_text,
      snap.paragraphs_json,
      snap.closing_text,
      snap.slogan_block,
      snap.recipient_display,
      snap.recipient_address,
      snap.signatory_name,
      snap.signatory_title,
      nextVer,
      req.params.id
    );

    const restored = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as Record<string, unknown>;
    saveLetterVersionSnapshot(req.params.id, nextVer, restored, `Dipulihkan daripada versi v${ver.version_number}`, req.user!);
    writeLetterAuditLog(req.params.id, req.user!, 'RESTORE_VERSION', { restoredFromVersion: ver.version_number, nextVer });
    res.json({ letter: hydrateLetterRow(restored) });
  });

  // 10. Optional Approval Workflow (RBAC protected, NEVER blocks printing/export!)
  app.post('/api/smart-letters/:id/workflow', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    const action = String(req.body?.action || '').toUpperCase();
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : null;
    const existing = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Surat tidak ditemui.' });
      return;
    }

    const transitionMap: Record<string, { toStatus: string; approverOnly: boolean }> = {
      SUBMIT: { toStatus: 'SUBMITTED', approverOnly: false },
      START_REVIEW: { toStatus: 'UNDER_REVIEW', approverOnly: true },
      APPROVE: { toStatus: 'APPROVED', approverOnly: true },
      REJECT: { toStatus: 'REJECTED', approverOnly: true },
      ISSUE: { toStatus: 'ISSUED', approverOnly: true },
      ARCHIVE: { toStatus: 'ARCHIVED', approverOnly: true },
      REOPEN_DRAFT: { toStatus: 'DRAFT', approverOnly: false },
    };

    const rule = transitionMap[action];
    if (!rule) {
      res.status(400).json({ error: 'Tindakan aliran kerja tidak sah.' });
      return;
    }
    if (rule.approverOnly && !isApproverRole(req.user?.role)) {
      res.status(403).json({
        error: `Akses ditolak. Peranan ${req.user?.role} tidak dibenarkan melaksanakan tindakan kelulusan (${action}). Hanya PENTADBIR atau ADMIN dibenarkan.`,
      });
      return;
    }

    const fromStatus = String(existing.workflow_status);
    const toStatus = rule.toStatus;

    db.prepare(
      `UPDATE letter_records
       SET workflow_status = ?,
           approved_by = CASE WHEN ? = 'APPROVED' THEN ? ELSE approved_by END,
           approved_by_name = CASE WHEN ? = 'APPROVED' THEN ? ELSE approved_by_name END,
           approved_at = CASE WHEN ? = 'APPROVED' THEN datetime('now') ELSE approved_at END,
           issued_at = CASE WHEN ? = 'ISSUED' THEN datetime('now') ELSE issued_at END,
           archived_at = CASE WHEN ? = 'ARCHIVED' THEN datetime('now') ELSE archived_at END,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      toStatus,
      toStatus,
      req.user!.id,
      toStatus,
      req.user!.fullName,
      toStatus,
      toStatus,
      toStatus,
      req.params.id
    );

    db.prepare(
      `INSERT INTO letter_approvals (id, letter_id, action, from_status, to_status, reviewer_id, reviewer_name, reviewer_role, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      req.params.id,
      action,
      fromStatus,
      toStatus,
      req.user!.id,
      req.user!.fullName,
      req.user!.role,
      notes
    );

    writeLetterAuditLog(req.params.id, req.user!, `WORKFLOW_${action}`, { fromStatus, toStatus, notes });
    logAudit(req.user!, `SMART_LETTER_${action}`, 'letter_records', req.params.id, { fromStatus, toStatus });

    const updated = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as Record<string, unknown>;
    res.json({ letter: hydrateLetterRow(updated) });
  });

  // 11. Internal Review Comments
  app.post('/api/smart-letters/:id/comments', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    if (!canPrepareLetterRole(req.user?.role)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const commentText = String(req.body?.commentText || '').trim();
    if (!commentText) {
      res.status(400).json({ error: 'Catatan semakan tidak boleh kosong.' });
      return;
    }
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO letter_comments (id, letter_id, author_id, author_name, author_role, comment_text)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, req.params.id, req.user!.id, req.user!.fullName, req.user!.role, commentText.slice(0, 1000));
    const created = db.prepare(`SELECT * FROM letter_comments WHERE id = ?`).get(id);
    res.status(201).json({ comment: created });
  });

  app.patch('/api/smart-letters/comments/:cid', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    const resolved = req.body?.resolved ? 1 : 0;
    db.prepare(`UPDATE letter_comments SET resolved = ? WHERE id = ?`).run(resolved, req.params.cid);
    res.json({ ok: true });
  });

  // 12. Immediate Print & PDF/DOCX Export (No workflow lock!)
  app.post('/api/smart-letters/:id/mark-printed', requireAuth(), (req: AuthenticatedRequest, res: Response) => {
    const existing = db.prepare(`SELECT id FROM letter_records WHERE id = ?`).get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Surat tidak ditemui.' });
      return;
    }
    db.prepare(
      `UPDATE letter_records SET is_printed = 1, printed_count = printed_count + 1, updated_at = datetime('now') WHERE id = ?`
    ).run(req.params.id);
    writeLetterAuditLog(req.params.id, req.user!, 'PRINT_LETTER');
    const updated = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as Record<string, unknown>;
    res.json({ letter: hydrateLetterRow(updated) });
  });

  app.get('/api/smart-letters/:id/export/pdf', requireAuth(), async (req: AuthenticatedRequest, res: Response) => {
    const row = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Surat tidak ditemui.' });
      return;
    }
    const payload = buildExportPayload(row);
    const pdfBuf = await generateSmartLetterPdfBuffer(payload);
    writeLetterAuditLog(req.params.id, req.user!, 'EXPORT_PDF');
    const safeTitle = payload.title.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50) || 'Surat_Rasmi';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.pdf"`);
    res.send(pdfBuf);
  });

  app.get('/api/smart-letters/:id/export/docx', requireAuth(), async (req: AuthenticatedRequest, res: Response) => {
    const row = db.prepare(`SELECT * FROM letter_records WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Surat tidak ditemui.' });
      return;
    }
    const payload = buildExportPayload(row);
    const docxBuf = await generateSmartLetterDocxBuffer(payload);
    writeLetterAuditLog(req.params.id, req.user!, 'EXPORT_DOCX');
    const safeTitle = payload.title.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50) || 'Surat_Rasmi';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.docx"`);
    res.send(docxBuf);
  });
}
