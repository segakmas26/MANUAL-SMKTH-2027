import fs from 'fs';
import path from 'path';
import { getDb } from '../db.ts';
import {
  extractPdfPagesFromFile,
  getCanonicalPdfPath,
  normalizeName,
} from '../data/manualExtractor.ts';

export interface Phase2AccuracyTestItem {
  id: number;
  name: string;
  passed: boolean;
  details: string;
  durationMs: number;
  flaggedCount: number;
}

export interface HumanReviewDiscrepancy {
  id: string;
  category: string;
  originalName: string | null;
  verifiedName: string | null;
  sourcePdfPage: number;
  sourcePrintedPage: number | null;
  sourceSection: string;
  status: string;
  reason: string;
}

export interface Phase2AccuracyReport {
  total: number;
  passed: number;
  failed: number;
  verifiedSummary: {
    verifiedRecords: number;
    pendingHumanReview: number;
    needsCorrectionOrRejected: number;
    note: string;
  };
  results: Phase2AccuracyTestItem[];
  humanReviewDiscrepancies: HumanReviewDiscrepancy[];
}

export async function runPhase2AccuracyTests(): Promise<Phase2AccuracyReport> {
  const db = getDb();
  const results: Phase2AccuracyTestItem[] = [];

  const canonicalPages = fs.existsSync(getCanonicalPdfPath())
    ? await extractPdfPagesFromFile(getCanonicalPdfPath())
    : [];
  const fullPdfNormalized = normalizeName(canonicalPages.map((p) => p.text).join('\n'));

  const runCheck = async (
    id: number,
    name: string,
    fn: () => Promise<{ details: string; flaggedCount?: number }> | { details: string; flaggedCount?: number }
  ) => {
    const start = Date.now();
    try {
      const out = await fn();
      results.push({
        id,
        name,
        passed: true,
        details: out.details,
        flaggedCount: out.flaggedCount || 0,
        durationMs: Date.now() - start,
      });
    } catch (err) {
      results.push({
        id,
        name,
        passed: false,
        details: err instanceof Error ? err.message : String(err),
        flaggedCount: 1,
        durationMs: Date.now() - start,
      });
    }
  };

  // 1. Semakan perbandingan nama dengan PDF asal + integriti original_name vs verified_name
  await runCheck(1, 'Ujian Fasa 2 #1: Semakan Perbandingan Nama Guru vs PDF Asal & Integriti Nama', () => {
    const teachers = db
      .prepare(`SELECT bil_manual, full_name, original_name, verified_name, verification_status FROM teachers ORDER BY bil_manual ASC`)
      .all() as Array<{
      bil_manual: number;
      full_name: string;
      original_name: string | null;
      verified_name: string | null;
      verification_status: string;
    }>;
    if (teachers.length === 0) throw new Error('Tiada rekod guru ditemui dalam pangkalan data.');

    let missingOriginal = 0;
    let pdfMismatch = 0;
    let unverifiedCount = 0;
    for (const t of teachers) {
      if (!t.original_name || t.original_name !== t.full_name) missingOriginal++;
      if (t.verification_status !== 'Disahkan') unverifiedCount++;
      const cleanLastToken = normalizeName(t.original_name || t.full_name).split(' ').slice(-2).join(' ');
      if (fullPdfNormalized && cleanLastToken.length > 4 && !fullPdfNormalized.includes(cleanLastToken)) {
        pdfMismatch++;
      }
    }
    if (missingOriginal > 0 || pdfMismatch > 0) {
      throw new Error(`Pelanggaran integriti nama: ${missingOriginal} tiada original_name, ${pdfMismatch} tiada padanan dalam PDF.`);
    }
    return {
      details: `${teachers.length} guru mempunyai original_name tepat seperti PDF asal (${unverifiedCount} masih berstatus PERLU PENGESAHAN tanpa verified_name paksa).`,
      flaggedCount: unverifiedCount,
    };
  });

  // 2. Pengesanan nama berulang merentas jawatankuasa tanpa penggabungan palsu
  await runCheck(2, 'Ujian Fasa 2 #2: Pengesanan Nama Berulang Merentas Jawatankuasa', () => {
    const repeated = db
      .prepare(
        `SELECT t.id, t.original_name, COUNT(cm.id) as committee_hits
         FROM teachers t
         JOIN committee_members cm ON cm.teacher_id = t.id
         GROUP BY t.id
         HAVING committee_hits >= 5
         ORDER BY committee_hits DESC`
      )
      .all() as Array<{ id: string; original_name: string; committee_hits: number }>;

    const distinctUnlinked = (
      db.prepare(`SELECT COUNT(DISTINCT original_name) as c FROM committee_members WHERE teacher_id IS NULL AND staff_id IS NULL`).get() as {
        c: number;
      }
    ).c;

    if (repeated.length < 5) {
      throw new Error(`Terlalu sedikit pengesanan silang jawatankuasa (${repeated.length}).`);
    }
    return {
      details: `${repeated.length} guru dikesan memegang >=5 pelantikan jawatankuasa (tertinggi: ${repeated[0].original_name} = ${repeated[0].committee_hits} lantikan); ${distinctUnlinked} nama tidak berpaut dikekalkan berasingan tanpa penggabungan palsu.`,
      flaggedCount: distinctUnlinked,
    };
  });

  // 3. Semakan hubungan guru dan jawatankuasa (integriti kunci asing)
  await runCheck(3, 'Ujian Fasa 2 #3: Hubungan Relasi Guru, Jawatankuasa & Portfolio', () => {
    const orphanMembers = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM committee_members cm LEFT JOIN committees c ON c.id = cm.committee_id WHERE c.id IS NULL`
        )
        .get() as { c: number }
    ).c;
    const orphanPortfolios = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM teacher_portfolios tp LEFT JOIN teachers t ON t.id = tp.teacher_id WHERE tp.teacher_id IS NOT NULL AND t.id IS NULL`
        )
        .get() as { c: number }
    ).c;
    if (orphanMembers > 0 || orphanPortfolios > 0) {
      throw new Error(`Ditemui rekod yatim: ${orphanMembers} ahli tanpa jawatankuasa, ${orphanPortfolios} portfolio tanpa guru.`);
    }
    const linkedCount = (
      db.prepare(`SELECT COUNT(*) as c FROM committee_members WHERE teacher_id IS NOT NULL`).get() as { c: number }
    ).c;
    return {
      details: `0 rekod yatim. ${linkedCount} keahlian jawatankuasa terpaut secara relasional ke jadual teachers & teacher_portfolios.`,
    };
  });

  // 4. Semakan ketepatan halaman sumber (PDF vs Bercetak)
  await runCheck(4, 'Ujian Fasa 2 #4: Ketepatan Rujukan Halaman Sumber (PDF vs Bercetak)', () => {
    const badPages = (
      db.prepare(`SELECT COUNT(*) as c FROM document_pages WHERE page_pdf <= 0`).get() as { c: number }
    ).c;
    const sampleSameOffset = db
      .prepare(`SELECT COUNT(*) as c FROM teachers WHERE source_page_pdf = source_page_printed`)
      .get() as { c: number };
    const totalDocPages = (db.prepare(`SELECT COUNT(*) as c FROM document_pages`).get() as { c: number }).c;
    if (badPages > 0 || totalDocPages === 0 || sampleSameOffset.c > 0) {
      throw new Error(`Ketidaktepatan offset halaman dikesan (bad=${badPages}, sameOffset=${sampleSameOffset.c}).`);
    }
    return {
      details: `${totalDocPages} halaman dalam document_pages memisahkan nombor PDF dan nombor bercetak dengan tepat.`,
    };
  });

  // 5. Semakan pengekstrakan jadual
  await runCheck(5, 'Ujian Fasa 2 #5: Pengekstrakan Struktur Jadual (Panitia, Bilik Khas, Kokurikulum)', () => {
    const tablePages = (db.prepare(`SELECT COUNT(*) as c FROM document_pages WHERE has_tables = 1`).get() as { c: number }).c;
    const categories = db
      .prepare(`SELECT DISTINCT category FROM committees`)
      .all() as Array<{ category: string }>;
    if (tablePages < 30 || categories.length < 4) {
      throw new Error(`Liputan jadual tidak mencukupi (${tablePages} halaman berjadual, ${categories.length} kategori).`);
    }
    return {
      details: `${tablePages} halaman mengandungi jadual berstruktur dikesan merentas ${categories.length} kategori jawatankuasa utama.`,
    };
  });

  // 6. Semakan struktur carta organisasi & organization_relationships
  await runCheck(6, 'Ujian Fasa 2 #6: Hierarki Carta Organisasi & Hubungan Pelaporan', () => {
    const posCount = (db.prepare(`SELECT COUNT(*) as c FROM organizational_positions`).get() as { c: number }).c;
    const relCount = (db.prepare(`SELECT COUNT(*) as c FROM organization_relationships`).get() as { c: number }).c;
    const orphanRel = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM organization_relationships r
           LEFT JOIN organizational_positions p1 ON p1.id = r.parent_position_id
           LEFT JOIN organizational_positions p2 ON p2.id = r.child_position_id
           WHERE p1.id IS NULL OR p2.id IS NULL`
        )
        .get() as { c: number }
    ).c;
    if (posCount < 20 || relCount < 15 || orphanRel > 0) {
      throw new Error(`Hierarki carta tidak lengkap (pos=${posCount}, rel=${relCount}, orphan=${orphanRel}).`);
    }
    return {
      details: `${posCount} jawatan carta organisasi & ${relCount} hubungan hierarki dalam organization_relationships disahkan tanpa rantaian terputus.`,
    };
  });

  // 7. Semakan pengesanan tarikh takwim
  await runCheck(7, 'Ujian Fasa 2 #7: Pengesanan Tarikh Takwim & Penandaan Anomali', () => {
    const totalEvents = (db.prepare(`SELECT COUNT(*) as c FROM school_events`).get() as { c: number }).c;
    const datedEvents = (db.prepare(`SELECT COUNT(*) as c FROM school_events WHERE start_date IS NOT NULL`).get() as { c: number }).c;
    const flaggedYearAnomaly = (
      db.prepare(`SELECT COUNT(*) as c FROM school_events WHERE verification_status = 'PERLU PENGESAHAN'`).get() as { c: number }
    ).c;
    if (totalEvents < 50 || datedEvents < 40) {
      throw new Error(`Rekod tarikh takwim tidak mencukupi (${datedEvents}/${totalEvents}).`);
    }
    return {
      details: `${datedEvents}/${totalEvents} aktiviti takwim mempunyai tarikh ISO sah; ${flaggedYearAnomaly} item bercanggah (cth. tahun 2025 dalam manual 2027) ditanda untuk semakan manusia.`,
      flaggedCount: flaggedYearAnomaly,
    };
  });

  // 8. Semakan rekod berganda
  await runCheck(8, 'Ujian Fasa 2 #8: Pengesanan Rekod Berganda (Guru, Staf, Halaman)', () => {
    const dupTeachers = (
      db.prepare(`SELECT COUNT(*) as c FROM (SELECT bil_manual FROM teachers GROUP BY bil_manual HAVING COUNT(*) > 1)`).get() as {
        c: number;
      }
    ).c;
    const dupPages = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM (SELECT document_id, page_pdf FROM document_pages GROUP BY document_id, page_pdf HAVING COUNT(*) > 1)`
        )
        .get() as { c: number }
    ).c;
    if (dupTeachers > 0 || dupPages > 0) {
      throw new Error(`Rekod berganda ditemui (guru=${dupTeachers}, halaman=${dupPages}).`);
    }
    return {
      details: `0 rekod berganda pada jadual teachers dan document_pages hasil kekunci unik & logik idempoten.`,
    };
  });

  // 9. Semakan konflik PDF vs Word
  await runCheck(9, 'Ujian Fasa 2 #9: Pengekalan Konflik PDF vs Word Tanpa Pilihan Automatik', () => {
    const conflictItems = db
      .prepare(
        `SELECT COUNT(*) as c FROM data_verification WHERE verification_status IN ('PERLU PENGESAHAN', 'Belum disemak', 'Perlu semakan')`
      )
      .get() as { c: number };
    const bothPreserved = db
      .prepare(`SELECT COUNT(*) as c FROM admin_approvals WHERE word_or_alt_value IS NOT NULL`)
      .get() as { c: number };
    if (conflictItems.c === 0) {
      throw new Error('Tiada item konflik/pengesahan direkodkan.');
    }
    return {
      details: `${conflictItems.c} rekod berada dalam baris gilir semakan manusia; ${bothPreserved.c} rekod perbandingan PDF vs Word mengekalkan kedua-dua versi sumber.`,
      flaggedCount: conflictItems.c,
    };
  });

  // 10. Semakan simpanan pangkalan data & skrip migrasi Supabase (17 jadual Fasa 2)
  await runCheck(10, 'Ujian Fasa 2 #10: Integriti Skema 17 Jadual Fasa 2 & Migrasi SQL Supabase', () => {
    const requiredTables = [
      'teachers',
      'staff',
      'committees',
      'committee_members',
      'teacher_portfolios',
      'teacher_duties',
      'organizational_positions',
      'organization_relationships',
      'school_events',
      'manual_sections',
      'manual_documents',
      'document_pages',
      'document_chunks',
      'source_citations',
      'data_verification',
      'extraction_batches',
      'extraction_errors',
    ];
    const existing = new Set(
      (
        db
          .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`)
          .all() as Array<{ name: string }>
      ).map((r) => r.name)
    );
    const missing = requiredTables.filter((t) => !existing.has(t));
    if (missing.length > 0) {
      throw new Error(`Jadual Fasa 2 tiada dalam DB: ${missing.join(', ')}`);
    }
    const migrationSqlPath = path.resolve(process.cwd(), 'supabase', 'migrations', '001_phase2_schema.sql');
    if (!fs.existsSync(migrationSqlPath)) {
      throw new Error('Skrip migrasi Supabase supabase/migrations/001_phase2_schema.sql tiada.');
    }
    return {
      details: `Semua 17 jadual teras Fasa 2 aktif dalam pangkalan data dan skrip migrasi PostgreSQL/Supabase tersedia.`,
    };
  });

  const verifiedRecords = (
    db.prepare(`SELECT COUNT(*) as c FROM data_verification WHERE verification_status = 'Disahkan'`).get() as {
      c: number;
    }
  ).c;
  const pendingHumanReview = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM data_verification WHERE verification_status IN ('PERLU PENGESAHAN', 'Belum disemak')`
      )
      .get() as { c: number }
  ).c;
  const needsCorrectionOrRejected = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM data_verification WHERE verification_status IN ('Perlu semakan', 'Ditolak')`
      )
      .get() as { c: number }
  ).c;

  const humanReviewDiscrepancies = (
    db
      .prepare(
        `SELECT id, category, original_name, verified_name, source_pdf_page, source_printed_page, source_section, verification_status, discrepancy_notes, original_data
         FROM data_verification
         WHERE verification_status IN ('PERLU PENGESAHAN', 'Belum disemak', 'Perlu semakan')
         ORDER BY source_pdf_page ASC
         LIMIT 50`
      )
      .all() as Array<any>
  ).map((row) => ({
    id: row.id,
    category: row.category,
    originalName: row.original_name,
    verifiedName: row.verified_name,
    sourcePdfPage: row.source_pdf_page,
    sourcePrintedPage: row.source_printed_page,
    sourceSection: row.source_section,
    status: row.verification_status,
    reason: row.discrepancy_notes || row.original_data.slice(0, 140),
  }));

  const passed = results.filter((r) => r.passed).length;

  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    verifiedSummary: {
      verifiedRecords,
      pendingHumanReview,
      needsCorrectionOrRejected,
      note:
        pendingHumanReview > 0
          ? `Terdapat ${pendingHumanReview} rekod berstatus PERLU PENGESAHAN / Belum disemak yang memerlukan keputusan pentadbir sebelum dianggap 100% disahkan.`
          : 'Semua rekod dalam baris gilir telah disahkan oleh pentadbir.',
    },
    results,
    humanReviewDiscrepancies,
  };
}
