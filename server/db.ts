import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  CANONICAL_DEPARTMENTS,
  CANONICAL_DISCREPANCIES,
  CANONICAL_EVENTS,
  CANONICAL_STAFF,
  CANONICAL_TEACHERS,
  DEFAULT_LETTER_TEMPLATES,
  SCHOOL_PROFILE,
} from './data/canonicalData.ts';
import {
  buildSectionsFromPages,
  extractCommitteesFromPages,
  extractDailyTakwimEvents,
  extractPdfPagesFromFile,
  getCanonicalPdfPath,
  normalizeName,
} from './data/manualExtractor.ts';
import {
  DEFAULT_EXTERNAL_RECIPIENTS,
  DEFAULT_HEADER_SETTINGS,
  DEFAULT_REFERENCE_SEQUENCES,
  DEFAULT_SIGNATORY_SEEDS,
  SMART_LETTER_TEMPLATES_15,
} from './data/smartLetterSeeds.ts';

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'emanual360.sqlite');

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!dbInstance) {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    const walPath = `${DB_PATH}-wal`;
    const shmPath = `${DB_PATH}-shm`;
    try {
      dbInstance = new Database(DB_PATH);
      dbInstance.pragma('journal_mode = DELETE');
      dbInstance.pragma('synchronous = NORMAL');
      dbInstance.pragma('foreign_keys = ON');
      initSchema(dbInstance);
    } catch (err) {
      if (dbInstance) {
        try {
          dbInstance.close();
        } catch {
          // ignore
        }
        dbInstance = null;
      }
      if (fs.existsSync(walPath) || fs.existsSync(shmPath)) {
        try {
          if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
          if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
        } catch {
          // ignore
        }
        dbInstance = new Database(DB_PATH);
        dbInstance.pragma('journal_mode = DELETE');
        dbInstance.pragma('synchronous = NORMAL');
        dbInstance.pragma('foreign_keys = ON');
        initSchema(dbInstance);
      } else {
        throw err;
      }
    }
  }
  return dbInstance;
}

function uid(): string {
  return crypto.randomUUID();
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS manual_documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_type TEXT NOT NULL,
      role_type TEXT NOT NULL,
      total_pages_pdf INTEGER,
      checksum TEXT,
      storage_path TEXT,
      uploaded_by TEXT,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      verification_status TEXT NOT NULL DEFAULT 'Disahkan'
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'GURU',
      teacher_id TEXT,
      staff_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS departments (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      head_name TEXT,
      source_document_id TEXT,
      source_page_pdf INTEGER,
      source_page_printed INTEGER,
      source_section TEXT,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      bil_manual INTEGER,
      full_name TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      jawatan_hakiki TEXT NOT NULL,
      gred TEXT,
      opsyen TEXT,
      phone TEXT,
      department_id TEXT,
      unit_bidang TEXT,
      panitia_list TEXT NOT NULL DEFAULT '[]',
      is_pentadbir INTEGER NOT NULL DEFAULT 0,
      raw_record TEXT,
      source_document_id TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS staff (
      id TEXT PRIMARY KEY,
      bil_manual INTEGER,
      full_name TEXT NOT NULL,
      jawatan TEXT NOT NULL,
      gred TEXT,
      phone TEXT,
      unit TEXT,
      raw_record TEXT,
      source_document_id TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS organizational_positions (
      id TEXT PRIMARY KEY,
      chart_type TEXT NOT NULL,
      parent_id TEXT,
      position_title TEXT NOT NULL,
      holder_name TEXT,
      teacher_id TEXT,
      staff_id TEXT,
      tier_level INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      source_document_id TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS committees (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      standard_code TEXT,
      description TEXT,
      department_id TEXT,
      source_document_id TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS committee_members (
      id TEXT PRIMARY KEY,
      committee_id TEXT NOT NULL,
      teacher_id TEXT,
      staff_id TEXT,
      member_name_verbatim TEXT NOT NULL,
      role_title TEXT NOT NULL,
      notes TEXT,
      source_document_id TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS teacher_portfolios (
      id TEXT PRIMARY KEY,
      teacher_id TEXT,
      staff_id TEXT,
      portfolio_title TEXT NOT NULL,
      category TEXT NOT NULL,
      unit_name TEXT,
      source_document_id TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS teacher_duties (
      id TEXT PRIMARY KEY,
      committee_id TEXT,
      teacher_id TEXT,
      duty_text TEXT NOT NULL,
      duty_order INTEGER NOT NULL DEFAULT 1,
      source_document_id TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS school_events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      event_type TEXT NOT NULL,
      unit_category TEXT NOT NULL,
      start_date TEXT,
      end_date TEXT,
      date_label_verbatim TEXT NOT NULL,
      coordinator TEXT,
      secretary TEXT,
      notes TEXT,
      source_document_id TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS manual_sections (
      id TEXT PRIMARY KEY,
      category_code TEXT NOT NULL,
      category_title TEXT NOT NULL,
      section_code TEXT,
      section_title TEXT NOT NULL,
      parent_section_id TEXT,
      content_verbatim TEXT NOT NULL,
      page_pdf_start INTEGER NOT NULL,
      page_pdf_end INTEGER NOT NULL,
      page_printed_start INTEGER,
      page_printed_end INTEGER,
      source_document_id TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS document_chunks (
      id TEXT PRIMARY KEY,
      source_document_id TEXT,
      section_id TEXT,
      chunk_index INTEGER NOT NULL,
      content TEXT NOT NULL,
      embedding TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS source_citations (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      pdf_excerpt TEXT NOT NULL,
      word_excerpt TEXT,
      has_conflict INTEGER NOT NULL DEFAULT 0,
      conflict_notes TEXT,
      source_document_id TEXT,
      source_page_pdf INTEGER NOT NULL,
      source_page_printed INTEGER,
      source_section TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by TEXT
    );

    CREATE TABLE IF NOT EXISTS letter_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT UNIQUE NOT NULL,
      subject_template TEXT NOT NULL,
      body_template TEXT NOT NULL,
      footer_note TEXT,
      signatory_name TEXT NOT NULL DEFAULT 'NORLEILA BINTI ISMAIL',
      signatory_title TEXT NOT NULL DEFAULT 'Pengetua, SMK Teriang Hilir',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS generated_letters (
      id TEXT PRIMARY KEY,
      template_id TEXT,
      teacher_id TEXT,
      recipient_name TEXT NOT NULL,
      recipient_jawatan TEXT NOT NULL,
      portfolio_title TEXT NOT NULL,
      reference_number TEXT,
      letter_date TEXT,
      subject TEXT NOT NULL,
      official_duties TEXT NOT NULL,
      ai_suggested_duties TEXT,
      rendered_body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAF',
      source_page_pdf INTEGER,
      source_page_printed INTEGER,
      source_section TEXT,
      created_by TEXT,
      approved_by TEXT,
      approved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chatbot_conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chatbot_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      citations TEXT DEFAULT '[]',
      certainty_level TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_approvals (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      record_name TEXT NOT NULL,
      role_or_category TEXT NOT NULL,
      source_label TEXT NOT NULL,
      source_page_pdf INTEGER,
      source_page_printed INTEGER,
      pdf_value TEXT NOT NULL,
      word_or_alt_value TEXT,
      discrepancy_reason TEXT,
      status TEXT NOT NULL DEFAULT 'Belum disemak',
      reviewer_notes TEXT,
      reviewed_by TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS document_pages (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      page_pdf INTEGER NOT NULL,
      page_printed INTEGER,
      raw_text TEXT NOT NULL DEFAULT '',
      heading_detected TEXT,
      has_tables INTEGER NOT NULL DEFAULT 0,
      has_images_or_charts INTEGER NOT NULL DEFAULT 0,
      extraction_method TEXT NOT NULL DEFAULT 'PDF_TEXT',
      extraction_status TEXT NOT NULL DEFAULT 'COMPLETED',
      confidence_note TEXT,
      batch_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(document_id, page_pdf)
    );

    CREATE TABLE IF NOT EXISTS organization_relationships (
      id TEXT PRIMARY KEY,
      parent_position_id TEXT NOT NULL,
      child_position_id TEXT NOT NULL,
      relation_type TEXT NOT NULL DEFAULT 'MELAPOR_KEPADA',
      source_document_id TEXT,
      source_pdf_page INTEGER NOT NULL,
      source_printed_page INTEGER,
      source_section TEXT NOT NULL,
      original_text TEXT,
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(parent_position_id, child_position_id)
    );

    CREATE TABLE IF NOT EXISTS extraction_batches (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      batch_number INTEGER NOT NULL,
      page_start INTEGER NOT NULL,
      page_end INTEGER NOT NULL,
      total_pages INTEGER NOT NULL,
      processed_pages INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING',
      started_by TEXT,
      started_at TEXT,
      completed_at TEXT,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS extraction_errors (
      id TEXT PRIMARY KEY,
      batch_id TEXT,
      document_id TEXT,
      page_pdf INTEGER,
      error_stage TEXT NOT NULL,
      error_message TEXT NOT NULL,
      raw_excerpt TEXT,
      resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS data_verification (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      target_table TEXT NOT NULL,
      target_id TEXT,
      document_id TEXT,
      document_name TEXT NOT NULL,
      source_pdf_page INTEGER NOT NULL,
      source_printed_page INTEGER,
      source_section TEXT NOT NULL,
      original_data TEXT NOT NULL,
      extracted_data TEXT NOT NULL,
      original_name TEXT,
      verified_name TEXT,
      discrepancy_notes TEXT,
      verification_status TEXT NOT NULL DEFAULT 'Belum disemak',
      verified_by TEXT,
      verified_at TEXT,
      extracted_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS retrieval_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      conversation_id TEXT,
      question TEXT NOT NULL,
      query_type TEXT NOT NULL,
      category_filter TEXT,
      source_ids TEXT NOT NULL DEFAULT '[]',
      source_tables TEXT NOT NULL DEFAULT '[]',
      chunk_count INTEGER NOT NULL DEFAULT 0,
      response_status TEXT NOT NULL,
      latency_ms INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chatbot_feedback (
      id TEXT PRIMARY KEY,
      conversation_id TEXT,
      message_id TEXT,
      user_id TEXT,
      user_name TEXT,
      question TEXT NOT NULL,
      answer_excerpt TEXT NOT NULL,
      rating TEXT NOT NULL,
      comment TEXT,
      admin_status TEXT NOT NULL DEFAULT 'BARU',
      reviewed_by TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS school_statistics (
      id TEXT PRIMARY KEY,
      school_name TEXT NOT NULL DEFAULT 'SMK TERIANG HILIR',
      school_code TEXT NOT NULL DEFAULT 'NEE0028',
      year INTEGER NOT NULL DEFAULT 2027,
      stat_group TEXT NOT NULL DEFAULT 'STATISTIK_STAF',
      male_teachers INTEGER NOT NULL,
      female_teachers INTEGER NOT NULL,
      reported_total_teachers INTEGER NOT NULL,
      gender_sum_teachers INTEGER NOT NULL,
      malay_teachers INTEGER NOT NULL DEFAULT 0,
      chinese_teachers INTEGER NOT NULL DEFAULT 0,
      indian_teachers INTEGER NOT NULL DEFAULT 0,
      other_teachers INTEGER NOT NULL DEFAULT 0,
      akp_count INTEGER NOT NULL DEFAULT 0,
      akp_male INTEGER NOT NULL DEFAULT 0,
      akp_female INTEGER NOT NULL DEFAULT 0,
      ppm_ppki_count INTEGER NOT NULL DEFAULT 0,
      reported_grand_total INTEGER NOT NULL DEFAULT 0,
      computed_teacher_plus_akp INTEGER NOT NULL DEFAULT 0,
      aggregate_conflict_teachers INTEGER NOT NULL DEFAULT 1,
      aggregate_conflict_total INTEGER NOT NULL DEFAULT 1,
      conflict_category TEXT NOT NULL DEFAULT 'AGGREGATE_CONFLICT',
      conflict_notes TEXT,
      field_metadata TEXT NOT NULL DEFAULT '{}',
      source_document_id TEXT,
      source_document_name TEXT NOT NULL DEFAULT 'MANUAL PENGURUSAN SMKTH 2027.pdf',
      source_section TEXT NOT NULL DEFAULT 'Profil Sekolah – Statistik Staf',
      page_number INTEGER NOT NULL DEFAULT 24,
      printed_page_number INTEGER DEFAULT 21,
      verification_status TEXT NOT NULL DEFAULT 'Perlu semakan',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(school_code, year, stat_group)
    );

    CREATE TABLE IF NOT EXISTS source_conflicts (
      id TEXT PRIMARY KEY,
      conflict_category TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      field_name TEXT,
      record_title TEXT NOT NULL,
      primary_value TEXT NOT NULL,
      secondary_value TEXT,
      computed_value TEXT,
      summary_note TEXT NOT NULL,
      source_document_name TEXT NOT NULL DEFAULT 'MANUAL PENGURUSAN SMKTH 2027.pdf',
      source_section TEXT NOT NULL,
      page_number INTEGER,
      printed_page_number INTEGER,
      verification_status TEXT NOT NULL DEFAULT 'PERLU PENGESAHAN',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS query_cache (
      cache_key TEXT PRIMARY KEY,
      question_normalized TEXT NOT NULL,
      category_filter TEXT NOT NULL DEFAULT 'SEMUA',
      response_json TEXT NOT NULL,
      hit_count INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS custom_benchmark_cases (
      id TEXT PRIMARY KEY,
      question TEXT NOT NULL,
      intent_category TEXT NOT NULL,
      reference_answer TEXT NOT NULL,
      expected_section TEXT,
      expected_page_pdf INTEGER,
      created_by TEXT,
      source_log_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_teachers_norm ON teachers(normalized_name);
    CREATE INDEX IF NOT EXISTS idx_sections_cat ON manual_sections(category_code, page_pdf_start);
    CREATE INDEX IF NOT EXISTS idx_chunks_page ON document_chunks(source_page_pdf);
    CREATE INDEX IF NOT EXISTS idx_cm_teacher ON committee_members(teacher_id);
    CREATE INDEX IF NOT EXISTS idx_events_date ON school_events(start_date, unit_category);
    CREATE INDEX IF NOT EXISTS idx_letters_teacher ON generated_letters(teacher_id, status);
    CREATE INDEX IF NOT EXISTS idx_doc_pages_doc ON document_pages(document_id, page_pdf);
    CREATE INDEX IF NOT EXISTS idx_batches_doc ON extraction_batches(document_id, batch_number);
    CREATE INDEX IF NOT EXISTS idx_verif_cat ON data_verification(category, verification_status);
    CREATE INDEX IF NOT EXISTS idx_retrieval_logs_time ON retrieval_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_chat_feedback_status ON chatbot_feedback(admin_status, created_at);
    CREATE INDEX IF NOT EXISTS idx_school_stats_year ON school_statistics(school_code, year);
    CREATE INDEX IF NOT EXISTS idx_source_conflicts_cat ON source_conflicts(conflict_category, verification_status);
  `);

  ensurePhase2Columns(db);
  ensurePhase4LetterSchema(db);
}

function ensureColumn(db: Database.Database, table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function ensurePhase2Columns(db: Database.Database) {
  const nameIntegrityTables = ['teachers', 'staff', 'committee_members', 'organizational_positions'];
  for (const tbl of nameIntegrityTables) {
    ensureColumn(db, tbl, 'original_name', 'TEXT');
    ensureColumn(db, tbl, 'verified_name', 'TEXT');
    ensureColumn(db, tbl, 'original_text', 'TEXT');
    ensureColumn(db, tbl, 'created_at', 'TEXT');
    ensureColumn(db, tbl, 'updated_at', 'TEXT');
  }
  ensureColumn(db, 'teachers', 'phone', 'TEXT');
  ensureColumn(db, 'staff', 'phone', 'TEXT');

  const auditTables = [
    'manual_documents',
    'committees',
    'teacher_portfolios',
    'teacher_duties',
    'school_events',
    'manual_sections',
  ];
  for (const tbl of auditTables) {
    ensureColumn(db, tbl, 'original_text', 'TEXT');
    ensureColumn(db, tbl, 'created_at', 'TEXT');
    ensureColumn(db, tbl, 'updated_at', 'TEXT');
  }

  ensureColumn(db, 'chatbot_conversations', 'category_filter', 'TEXT');
  ensureColumn(db, 'chatbot_messages', 'query_type', 'TEXT');
  ensureColumn(db, 'chatbot_messages', 'response_status', 'TEXT');
  ensureColumn(db, 'chatbot_messages', 'source_ids', "TEXT DEFAULT '[]'");

  // TANYA MANUAL AI 2.1: Structure-aware metadata columns on document_chunks
  ensureColumn(db, 'document_chunks', 'document_id', 'TEXT');
  ensureColumn(db, 'document_chunks', 'document_title', "TEXT DEFAULT 'BUKU MANUAL PENGURUSAN SMK TERIANG HILIR 2027'");
  ensureColumn(db, 'document_chunks', 'document_version', "TEXT DEFAULT '2027.V1'");
  ensureColumn(db, 'document_chunks', 'section_title', 'TEXT');
  ensureColumn(db, 'document_chunks', 'subsection_title', 'TEXT');
  ensureColumn(db, 'document_chunks', 'page_number', 'INTEGER');
  ensureColumn(db, 'document_chunks', 'printed_page_number', 'INTEGER');
  ensureColumn(db, 'document_chunks', 'content_type', "TEXT DEFAULT 'PARAGRAPH'");
  ensureColumn(db, 'document_chunks', 'table_id', 'TEXT');
  ensureColumn(db, 'document_chunks', 'source_text', 'TEXT');

  // TANYA MANUAL AI 2.1: Admin Analytics columns on retrieval_logs
  ensureColumn(db, 'retrieval_logs', 'intent_category', 'TEXT');
  ensureColumn(db, 'retrieval_logs', 'answer_type', 'TEXT');
  ensureColumn(db, 'retrieval_logs', 'entities_json', "TEXT DEFAULT '{}'");
  ensureColumn(db, 'retrieval_logs', 'confidence_score', 'REAL DEFAULT 0');
  ensureColumn(db, 'retrieval_logs', 'has_evidence', 'INTEGER DEFAULT 1');
  ensureColumn(db, 'retrieval_logs', 'has_conflict', 'INTEGER DEFAULT 0');
  ensureColumn(db, 'retrieval_logs', 'invalid_citation_flag', 'INTEGER DEFAULT 0');
  ensureColumn(db, 'retrieval_logs', 'irrelevant_retrieval_flag', 'INTEGER DEFAULT 0');
  ensureColumn(db, 'retrieval_logs', 'unsupported_claim_flag', 'INTEGER DEFAULT 0');
  ensureColumn(db, 'retrieval_logs', 'admin_review_status', "TEXT DEFAULT 'BELUM_DISEMAK'");
  ensureColumn(db, 'retrieval_logs', 'admin_flag_reason', 'TEXT');
  ensureColumn(db, 'retrieval_logs', 'answer_excerpt', 'TEXT');
  ensureColumn(db, 'retrieval_logs', 'citations_json', "TEXT DEFAULT '[]'");

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_chunks_struct_type ON document_chunks(content_type, page_number);
    CREATE INDEX IF NOT EXISTS idx_chunks_table_id ON document_chunks(table_id);
    CREATE INDEX IF NOT EXISTS idx_chunks_doc_ver ON document_chunks(document_id, document_version, verification_status);
  `);

  try {
    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS document_chunks_fts USING fts5(
        chunk_id UNINDEXED,
        section_title,
        subsection_title,
        source_text,
        content,
        content_type
      );
    `);
  } catch {
    // Fallback gracefully if FTS5 module is unavailable
  }
}

function ensurePhase4LetterSchema(db: Database.Database) {
  // Upgrade existing letter_templates cleanly
  ensureColumn(db, 'letter_templates', 'category', "TEXT NOT NULL DEFAULT 'PERLANTIKAN'");
  ensureColumn(db, 'letter_templates', 'description', 'TEXT');
  ensureColumn(db, 'letter_templates', 'default_header_mode', "TEXT DEFAULT 'LEFT'");
  ensureColumn(db, 'letter_templates', 'default_ref_mode', "TEXT DEFAULT 'HANDWRITTEN'");
  ensureColumn(db, 'letter_templates', 'is_locked', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'letter_templates', 'is_default_system', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'letter_templates', 'required_fields_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, 'letter_templates', 'created_at', 'TEXT');

  db.exec(`
    CREATE TABLE IF NOT EXISTS letter_header_settings (
      id TEXT PRIMARY KEY,
      school_name TEXT NOT NULL DEFAULT 'SEKOLAH MENENGAH KEBANGSAAN TERIANG HILIR',
      school_code TEXT NOT NULL DEFAULT 'NEE0028',
      address_line_1 TEXT NOT NULL DEFAULT 'KM 1, Jalan Sungai Buloh',
      address_line_2 TEXT NOT NULL DEFAULT '72400 Simpang Durian, Jelebu, Negeri Sembilan',
      phone TEXT NOT NULL DEFAULT '06-4914411',
      email TEXT NOT NULL DEFAULT 'nee0028@moe.edu.my',
      website TEXT NOT NULL DEFAULT 'www.smkterianghilir1.edu.my',
      slogan_text TEXT NOT NULL DEFAULT '“KEBERSAMAAN THRIANS MEMACU KECEMERLANGAN” · “MALAYSIA MADANI” · “BERKHIDMAT UNTUK NEGARA”',
      logo_left_path TEXT NOT NULL DEFAULT '/assets/letter/img_p0_1.png',
      logo_right_path TEXT DEFAULT '/assets/letter/img_p0_2.png',
      logo_position TEXT NOT NULL DEFAULT 'LEFT',
      default_ref_mode TEXT NOT NULL DEFAULT 'HANDWRITTEN',
      default_font_family TEXT NOT NULL DEFAULT 'Arial',
      default_font_size INTEGER NOT NULL DEFAULT 11,
      default_line_spacing REAL NOT NULL DEFAULT 1.15,
      margin_top_mm INTEGER NOT NULL DEFAULT 20,
      margin_bottom_mm INTEGER NOT NULL DEFAULT 20,
      margin_left_mm INTEGER NOT NULL DEFAULT 25,
      margin_right_mm INTEGER NOT NULL DEFAULT 25,
      footer_text TEXT DEFAULT 'Surat rasmi janaan e-MANUAL360 AI — SMK Teriang Hilir (NEE0028)',
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_by TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS letter_signatories (
      id TEXT PRIMARY KEY,
      teacher_id TEXT,
      full_name TEXT NOT NULL,
      jawatan_rasmi TEXT NOT NULL,
      gred TEXT,
      department_scope TEXT DEFAULT 'UMUM',
      priority_order INTEGER NOT NULL DEFAULT 10,
      is_default_principal INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      source_page_pdf INTEGER,
      source_page_printed INTEGER,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS letter_recipients (
      id TEXT PRIMARY KEY,
      recipient_type TEXT NOT NULL DEFAULT 'LUAR',
      teacher_id TEXT,
      staff_id TEXT,
      full_name TEXT NOT NULL,
      title_or_jawatan TEXT,
      organization TEXT NOT NULL,
      address TEXT,
      email TEXT,
      phone TEXT,
      source_type TEXT NOT NULL DEFAULT 'MANUAL_TERESAH',
      verification_status TEXT NOT NULL DEFAULT 'Disahkan',
      created_by TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS letter_reference_sequences (
      id TEXT PRIMARY KEY,
      unit_code TEXT UNIQUE NOT NULL,
      unit_name TEXT NOT NULL,
      prefix TEXT NOT NULL,
      year INTEGER NOT NULL DEFAULT 2027,
      last_number INTEGER NOT NULL DEFAULT 0,
      padding_length INTEGER NOT NULL DEFAULT 3,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS letter_records (
      id TEXT PRIMARY KEY,
      template_id TEXT,
      template_code TEXT,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      subject TEXT NOT NULL,
      ref_mode TEXT NOT NULL DEFAULT 'HANDWRITTEN',
      reference_number TEXT,
      reference_sequence_id TEXT,
      letter_date TEXT,
      recipient_type TEXT NOT NULL DEFAULT 'DALAMAN',
      recipients_json TEXT NOT NULL DEFAULT '[]',
      recipient_display TEXT NOT NULL DEFAULT '',
      recipient_address TEXT DEFAULT '',
      salutation TEXT NOT NULL DEFAULT 'Tuan/Puan,',
      opening_text TEXT NOT NULL DEFAULT '',
      paragraphs_json TEXT NOT NULL DEFAULT '[]',
      closing_text TEXT NOT NULL DEFAULT 'Sekian, terima kasih.',
      slogan_block TEXT NOT NULL DEFAULT '',
      signatory_id TEXT,
      signatory_name TEXT NOT NULL DEFAULT 'NORLEILA BINTI ISMAIL',
      signatory_title TEXT NOT NULL DEFAULT 'Pengetua, SMK Teriang Hilir',
      sk_list_json TEXT NOT NULL DEFAULT '[]',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      layout_config_json TEXT NOT NULL DEFAULT '{}',
      manual_sources_json TEXT NOT NULL DEFAULT '[]',
      ai_prompt TEXT,
      tone_used TEXT DEFAULT 'FORMAL_STANDARD',
      workflow_status TEXT NOT NULL DEFAULT 'DRAFT',
      validation_warnings_json TEXT NOT NULL DEFAULT '[]',
      is_printed INTEGER NOT NULL DEFAULT 0,
      printed_count INTEGER NOT NULL DEFAULT 0,
      current_version INTEGER NOT NULL DEFAULT 1,
      share_token TEXT,
      created_by TEXT,
      created_by_name TEXT,
      approved_by TEXT,
      approved_by_name TEXT,
      approved_at TEXT,
      issued_at TEXT,
      archived_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS letter_versions (
      id TEXT PRIMARY KEY,
      letter_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      snapshot_json TEXT NOT NULL,
      change_summary TEXT,
      created_by TEXT,
      created_by_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(letter_id, version_number)
    );

    CREATE TABLE IF NOT EXISTS letter_approvals (
      id TEXT PRIMARY KEY,
      letter_id TEXT NOT NULL,
      action TEXT NOT NULL,
      from_status TEXT NOT NULL,
      to_status TEXT NOT NULL,
      reviewer_id TEXT,
      reviewer_name TEXT,
      reviewer_role TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS letter_comments (
      id TEXT PRIMARY KEY,
      letter_id TEXT NOT NULL,
      paragraph_index INTEGER,
      author_id TEXT,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      comment_text TEXT NOT NULL,
      is_resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS letter_audit_logs (
      id TEXT PRIMARY KEY,
      letter_id TEXT,
      actor_id TEXT,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_letter_records_status ON letter_records(workflow_status, updated_at);
    CREATE INDEX IF NOT EXISTS idx_letter_records_creator ON letter_records(created_by, updated_at);
    CREATE INDEX IF NOT EXISTS idx_letter_records_ref ON letter_records(reference_number);
    CREATE INDEX IF NOT EXISTS idx_letter_versions_letter ON letter_versions(letter_id, version_number);
    CREATE INDEX IF NOT EXISTS idx_letter_approvals_letter ON letter_approvals(letter_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_letter_comments_letter ON letter_comments(letter_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_letter_audit_letter ON letter_audit_logs(letter_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_letter_recipients_type ON letter_recipients(recipient_type, verification_status);
  `);
}

let seedPromise: Promise<void> | null = null;

async function ensureCanonicalManualV2Overwrite(): Promise<void> {
  const db = getDb();
  const pdfPath = getCanonicalPdfPath();
  if (!fs.existsSync(pdfPath)) return;

  const pdfBytes = fs.readFileSync(pdfPath);
  const targetChecksum = crypto.createHash('sha256').update(pdfBytes).digest('hex').slice(0, 16);

  const currentDoc = db
    .prepare(`SELECT id, checksum, total_pages_pdf, storage_path FROM manual_documents WHERE role_type = 'CANONICAL' LIMIT 1`)
    .get() as { id: string; checksum: string | null; total_pages_pdf: number | null; storage_path: string | null } | undefined;

  // If no canonical doc yet, runInitialSeed() will handle initial creation cleanly
  if (!currentDoc) return;

  const needsOverwrite =
    currentDoc.checksum !== targetChecksum ||
    currentDoc.total_pages_pdf !== 281 ||
    !String(currentDoc.storage_path || '').includes('BUKU_MANUAL_PENGURUSAN_2027_V4.1_735020f2.pdf');

  if (!needsOverwrite) return;

  const tx = db.transaction(() => {
    try {
      db.exec(`DELETE FROM document_chunks_fts;`);
    } catch {
      // ignore
    }
    db.exec(`
      DELETE FROM document_chunks;
      DELETE FROM manual_sections;
      DELETE FROM document_pages;
      DELETE FROM extraction_batches;
      DELETE FROM extraction_errors;
      DELETE FROM source_citations;
      DELETE FROM data_verification;
      DELETE FROM admin_approvals;
      DELETE FROM source_conflicts;
      DELETE FROM school_statistics;
      DELETE FROM query_cache;
      DELETE FROM organization_relationships;
      DELETE FROM organizational_positions;
      DELETE FROM teacher_duties;
      DELETE FROM teacher_portfolios;
      DELETE FROM committee_members;
      DELETE FROM committees;
      DELETE FROM school_events;
      DELETE FROM teachers;
      DELETE FROM staff;
      DELETE FROM departments;
      DELETE FROM manual_documents WHERE role_type = 'CANONICAL';
      DELETE FROM audit_logs WHERE action IN (
        'PHASE2_MIGRATION_V1',
        'EXTRACT_V3_COMPLETE',
        'EXTRACT_V3_1_COMPLETE',
        'EXTRACT_V4_COMPLETE',
        'EXTRACT_V4_1_COMPLETE',
        'TANYA_MANUAL_2_1_STATS_CHUNKS_V4',
        'TANYA_MANUAL_2_1_STATS_CHUNKS_V4_1',
        'TANYA_MANUAL_2_1_HYBRID_FTS_VECTOR_V5',
        'CHATBOT_PHONE_HUMAN_TONE_V1',
        'SCHOOL_CODE_NEE0028_FIX_V1'
      );
    `);

    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, target_type, target_id, details)
       VALUES (?, NULL, 'SISTEM KEMAS KINI MANUAL V4.1', 'SYSTEM', 'MANUAL_V4_1_OVERWRITE_APPLIED', 'manual_documents', ?, ?)`
    ).run(
      uid(),
      currentDoc.id,
      JSON.stringify({
        previousChecksum: currentDoc.checksum,
        previousPages: currentDoc.total_pages_pdf,
        newChecksum: targetChecksum,
        newPdf: '/public/assets/aistudio/BUKU_MANUAL_PENGURUSAN_2027_V4.1_735020f2.pdf',
      })
    );
  });

  tx();
}

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = ensureCanonicalManualV2Overwrite()
    .then(() => runInitialSeed())
    .then(() => ensureExtractionV2())
    .then(() => ensurePhase2Seeded())
    .then(() => ensurePhase3StatisticsAndChunksV4())
    .then(() => ensureTanyaManual21HybridIndexV5())
    .then(() => ensureTeacherPhoneAndCacheV23())
    .then(() => ensurePhase4Seeded())
    .then(() => ensureSchoolCodeNEE0028V1());
  return seedPromise;
}

function ensureSchoolCodeNEE0028V1(): void {
  const db = getDb();
  const done = db.prepare(`SELECT 1 FROM audit_logs WHERE action = 'SCHOOL_CODE_NEE0028_FIX_V1' LIMIT 1`).get();
  if (done) return;

  const tx = db.transaction(() => {
    const hasNewStat = db
      .prepare(`SELECT 1 FROM school_statistics WHERE school_code = 'NEE0028' AND year = 2027 AND stat_group = 'STATISTIK_STAF' LIMIT 1`)
      .get();
    if (hasNewStat) {
      db.prepare(`DELETE FROM school_statistics WHERE school_code IN ('NEE0026', 'NEE 0026', 'NEE 0028')`).run();
    } else {
      db.prepare(`UPDATE school_statistics SET school_code = 'NEE0028', updated_at = datetime('now') WHERE school_code IN ('NEE0026', 'NEE 0026', 'NEE 0028')`).run();
    }

    db.prepare(
      `UPDATE letter_header_settings
       SET school_code = 'NEE0028',
           footer_text = REPLACE(REPLACE(COALESCE(footer_text, ''), 'NEE0026', 'NEE0028'), 'NEE 0028', 'NEE0028'),
           updated_at = datetime('now')
       WHERE school_code IN ('NEE0026', 'NEE 0026', 'NEE 0028') OR footer_text LIKE '%NEE0026%' OR footer_text LIKE '%NEE 0028%'`
    ).run();

    db.exec(`DELETE FROM query_cache;`);

    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, target_type, target_id, details)
       VALUES (?, NULL, 'SISTEM KEMAS KINI KOD SEKOLAH', 'SYSTEM', 'SCHOOL_CODE_NEE0028_FIX_V1', 'school_profile', 'NEE0028', ?)`
    ).run(uid(), JSON.stringify({ previousCode: 'NEE0026', newCode: 'NEE0028' }));
  });

  tx();
}

function ensureTeacherPhoneAndCacheV23(): void {
  const db = getDb();
  ensureColumn(db, 'teachers', 'phone', 'TEXT');
  ensureColumn(db, 'staff', 'phone', 'TEXT');

  const tx = db.transaction(() => {
    const updateTeacherPhone = db.prepare(
      `UPDATE teachers SET phone = ? WHERE bil_manual = ? AND (phone IS NULL OR phone != ?)`
    );
    for (const t of CANONICAL_TEACHERS) {
      if (t.phone) {
        updateTeacherPhone.run(t.phone, t.bil, t.phone);
      }
    }

    const updateStaffPhone = db.prepare(
      `UPDATE staff SET phone = ? WHERE bil_manual = ? AND unit = 'AKP' AND (phone IS NULL OR phone != ?)`
    );
    for (const s of CANONICAL_STAFF) {
      if (s.phone) {
        updateStaffPhone.run(s.phone, s.bil, s.phone);
      }
    }

    const done = db
      .prepare(`SELECT 1 FROM audit_logs WHERE action = 'CHATBOT_PHONE_HUMAN_TONE_V1' LIMIT 1`)
      .get();
    if (!done) {
      db.exec(`DELETE FROM query_cache;`);
      db.prepare(
        `INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, target_type, target_id, details)
         VALUES (?, NULL, 'SISTEM TANYA MANUAL 2.1', 'SYSTEM', 'CHATBOT_PHONE_HUMAN_TONE_V1', 'teachers', 'ALL', ?)`
      ).run(
        uid(),
        JSON.stringify({
          teachersPhonesUpdated: CANONICAL_TEACHERS.filter((t) => Boolean(t.phone)).length,
          staffPhonesUpdated: CANONICAL_STAFF.filter((s) => Boolean(s.phone)).length,
        })
      );
    }
  });

  tx();
}

function ensurePhase4Seeded(): void {
  const db = getDb();

  const tx = db.transaction(() => {
    // 1. Default Letterhead Settings (Left school crest default, customizable)
    const hasHeader = db.prepare(`SELECT id FROM letter_header_settings WHERE is_active = 1 LIMIT 1`).get();
    if (!hasHeader) {
      db.prepare(
        `INSERT INTO letter_header_settings (
          id, school_name, school_code, address_line_1, address_line_2,
          phone, email, website, slogan_text, logo_left_path, logo_right_path,
          logo_position, default_ref_mode, default_font_family, default_font_size,
          default_line_spacing, margin_top_mm, margin_bottom_mm, margin_left_mm, margin_right_mm,
          footer_text, is_active, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'SISTEM_FASA_4')`
      ).run(
        uid(),
        DEFAULT_HEADER_SETTINGS.schoolName,
        DEFAULT_HEADER_SETTINGS.schoolCode,
        DEFAULT_HEADER_SETTINGS.addressLine1,
        DEFAULT_HEADER_SETTINGS.addressLine2,
        DEFAULT_HEADER_SETTINGS.phone,
        DEFAULT_HEADER_SETTINGS.email,
        DEFAULT_HEADER_SETTINGS.website,
        `${DEFAULT_HEADER_SETTINGS.secondaryMotto} · ${DEFAULT_HEADER_SETTINGS.schoolSlogan}`,
        '/assets/letter/img_p0_1.png',
        '/assets/letter/img_p0_2.png',
        DEFAULT_HEADER_SETTINGS.logoPosition,
        DEFAULT_HEADER_SETTINGS.refMode,
        DEFAULT_HEADER_SETTINGS.defaultFontFamily,
        DEFAULT_HEADER_SETTINGS.defaultFontSize,
        DEFAULT_HEADER_SETTINGS.defaultLineSpacing,
        DEFAULT_HEADER_SETTINGS.marginTopMm,
        DEFAULT_HEADER_SETTINGS.marginBottomMm,
        DEFAULT_HEADER_SETTINGS.marginLeftMm,
        DEFAULT_HEADER_SETTINGS.marginRightMm,
        DEFAULT_HEADER_SETTINGS.footerNote
      );
    }

    // 2. 15 Smart Letter Templates
    const upsertTpl = db.prepare(
      `INSERT INTO letter_templates (
        id, name, code, category, description, subject_template, body_template,
        footer_note, signatory_name, signatory_title,
        default_header_mode, default_ref_mode, is_locked, is_default_system, required_fields_json, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      ON CONFLICT(code) DO UPDATE SET
        category = excluded.category,
        description = excluded.description,
        is_locked = excluded.is_locked,
        is_default_system = excluded.is_default_system,
        required_fields_json = excluded.required_fields_json,
        default_header_mode = excluded.default_header_mode,
        default_ref_mode = excluded.default_ref_mode`
    );
    for (const tpl of SMART_LETTER_TEMPLATES_15) {
      const combinedBody = [
        tpl.openingTemplate,
        ...tpl.paragraphsTemplate,
        tpl.closingTemplate,
      ].join('\n\n');
      upsertTpl.run(
        uid(),
        tpl.name,
        tpl.code,
        tpl.category,
        tpl.description,
        tpl.subjectTemplate,
        combinedBody,
        tpl.footerNote,
        tpl.signatoryName,
        tpl.signatoryTitle,
        'LEFT',
        'HANDWRITTEN',
        tpl.isLocked ? 1 : 0,
        tpl.isDefault ? 1 : 0,
        JSON.stringify(tpl.variables || [])
      );
    }

    // 3. Atomic Reference Number Sequences (optional, never auto-consumed by drafts)
    const insertSeq = db.prepare(
      `INSERT OR IGNORE INTO letter_reference_sequences (id, unit_code, unit_name, prefix, year, last_number, padding_length)
       VALUES (?, ?, ?, ?, ?, 0, ?)`
    );
    for (const seq of DEFAULT_REFERENCE_SEQUENCES) {
      insertSeq.run(uid(), seq.code, seq.name, seq.prefixFormat, seq.year, seq.paddingDigits);
    }

    // 4. Signatories (sync teacher_id links)
    const sigCount = (db.prepare(`SELECT COUNT(*) as c FROM letter_signatories`).get() as { c: number }).c;
    const findTeacherByBil = db.prepare(`SELECT id, gred, source_page_pdf, source_page_printed FROM teachers WHERE bil_manual = ? LIMIT 1`);
    if (sigCount === 0) {
      const insertSig = db.prepare(
        `INSERT INTO letter_signatories (
          id, teacher_id, full_name, jawatan_rasmi, gred, department_scope,
          priority_order, is_default_principal, is_active, source_page_pdf, source_page_printed
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      );
      for (const s of DEFAULT_SIGNATORY_SEEDS) {
        const tRow = findTeacherByBil.get(s.teacherBil) as
          | { id: string; gred: string | null; source_page_pdf: number; source_page_printed: number | null }
          | undefined;
        insertSig.run(
          uid(),
          tRow?.id || null,
          s.fullName,
          s.jawatan,
          tRow?.gred || null,
          s.departmentUnit,
          s.roleRank,
          s.teacherBil === 1 ? 1 : 0,
          tRow?.source_page_pdf || 25,
          tRow?.source_page_printed ?? 19
        );
      }
    } else {
      // Refresh teacher_id after manual V1 overwrite without losing admin custom signatories
      for (const s of DEFAULT_SIGNATORY_SEEDS) {
        const tRow = findTeacherByBil.get(s.teacherBil) as { id: string } | undefined;
        if (tRow) {
          db.prepare(`UPDATE letter_signatories SET teacher_id = ? WHERE UPPER(full_name) = ?`).run(
            tRow.id,
            s.fullName.toUpperCase()
          );
        }
      }
    }

    // 5. Verified External Recipients Directory
    const recCount = (db.prepare(`SELECT COUNT(*) as c FROM letter_recipients`).get() as { c: number }).c;
    if (recCount === 0) {
      const insertRec = db.prepare(
        `INSERT INTO letter_recipients (
          id, recipient_type, full_name, title_or_jawatan, organization, address, email, phone, source_type, verification_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const r of DEFAULT_EXTERNAL_RECIPIENTS) {
        insertRec.run(
          uid(),
          r.recipientType,
          r.fullName,
          r.jawatanOrRole,
          r.organizationName,
          r.addressLines,
          r.email,
          r.phone,
          r.isVerifiedManual ? 'MANUAL_TERESAH' : 'DIREKTORI_LUAR',
          r.isVerifiedManual ? 'Disahkan' : 'Belum disemak'
        );
      }
    }
  });

  tx();
}

function ensurePhase2Seeded(): void {
  const db = getDb();

  // Always enforce Name Integrity backfill non-destructively:
  // original_name preserves exact source text; verified_name only populated when Disahkan.
  db.exec(`
    UPDATE teachers
    SET original_name = COALESCE(original_name, full_name),
        verified_name = CASE WHEN verification_status = 'Disahkan' THEN COALESCE(verified_name, full_name) ELSE NULL END,
        original_text = COALESCE(original_text, raw_record),
        created_at = COALESCE(created_at, extracted_at),
        updated_at = COALESCE(updated_at, datetime('now'))
    WHERE original_name IS NULL OR created_at IS NULL;

    UPDATE staff
    SET original_name = COALESCE(original_name, full_name),
        verified_name = CASE WHEN verification_status = 'Disahkan' THEN COALESCE(verified_name, full_name) ELSE NULL END,
        original_text = COALESCE(original_text, raw_record),
        created_at = COALESCE(created_at, extracted_at),
        updated_at = COALESCE(updated_at, datetime('now'))
    WHERE original_name IS NULL OR created_at IS NULL;

    UPDATE committee_members
    SET original_name = COALESCE(original_name, member_name_verbatim),
        verified_name = CASE WHEN verification_status = 'Disahkan' THEN COALESCE(verified_name, member_name_verbatim) ELSE NULL END,
        original_text = COALESCE(original_text, member_name_verbatim || ' (' || role_title || ')'),
        created_at = COALESCE(created_at, extracted_at),
        updated_at = COALESCE(updated_at, datetime('now'))
    WHERE original_name IS NULL OR created_at IS NULL;

    UPDATE organizational_positions
    SET original_name = COALESCE(original_name, holder_name),
        verified_name = CASE WHEN verification_status = 'Disahkan' AND holder_name IS NOT NULL THEN COALESCE(verified_name, holder_name) ELSE NULL END,
        original_text = COALESCE(original_text, position_title || ': ' || COALESCE(holder_name, '-')),
        created_at = COALESCE(created_at, extracted_at),
        updated_at = COALESCE(updated_at, datetime('now'))
    WHERE original_name IS NULL AND holder_name IS NOT NULL;
  `);

  const alreadyMigrated = db
    .prepare(`SELECT 1 FROM audit_logs WHERE action = 'PHASE2_MIGRATION_V1' LIMIT 1`)
    .get();
  if (alreadyMigrated) return;

  const canonicalDoc = db
    .prepare(`SELECT id, file_name, total_pages_pdf FROM manual_documents WHERE role_type = 'CANONICAL' LIMIT 1`)
    .get() as { id: string; file_name: string; total_pages_pdf: number | null } | undefined;
  const docId = canonicalDoc?.id || uid();
  const docName = canonicalDoc?.file_name || 'MANUAL PENGURUSAN SMKTH 2027.pdf';

  const tx = db.transaction(() => {
    // 1. Seed extraction_batches (phased 20-page blocks for canonical manual)
    const sections = db
      .prepare(
        `SELECT id, category_code, section_title, content_verbatim, page_pdf_start, page_printed_start, verification_status
         FROM manual_sections
         ORDER BY page_pdf_start ASC`
      )
      .all() as Array<{
      id: string;
      category_code: string;
      section_title: string;
      content_verbatim: string;
      page_pdf_start: number;
      page_printed_start: number | null;
      verification_status: string;
    }>;

    const batchIdByPage = new Map<number, string>();
    const existingBatches = (db.prepare(`SELECT COUNT(*) as c FROM extraction_batches WHERE document_id = ?`).get(docId) as { c: number }).c;
    if (existingBatches === 0 && sections.length > 0) {
      const insertBatch = db.prepare(
        `INSERT INTO extraction_batches (id, document_id, batch_number, page_start, page_end, total_pages, processed_pages, status, started_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED', datetime('now'), datetime('now'))`
      );
      const batchSize = 20;
      const totalPages = canonicalDoc?.total_pages_pdf || sections.length;
      let batchNo = 1;
      for (let start = 1; start <= totalPages; start += batchSize) {
        const end = Math.min(totalPages, start + batchSize - 1);
        const bId = uid();
        const span = end - start + 1;
        insertBatch.run(bId, docId, batchNo++, start, end, span, span);
        for (let p = start; p <= end; p++) batchIdByPage.set(p, bId);
      }
    }

    // 2. Seed document_pages idempotently
    const insertPage = db.prepare(
      `INSERT OR IGNORE INTO document_pages (
        id, document_id, page_pdf, page_printed, raw_text, heading_detected,
        has_tables, has_images_or_charts, extraction_method, extraction_status, confidence_note, batch_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertErr = db.prepare(
      `INSERT INTO extraction_errors (id, batch_id, document_id, page_pdf, error_stage, error_message, raw_excerpt, resolved)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const s of sections) {
      const txt = s.content_verbatim || '';
      const hasTables = /\b(BIL\.?|NAMA|JAWATAN|GRED|TARIKH|HARI)\b/i.test(txt) ? 1 : 0;
      const isChartOrLowText = txt.trim().length < 120 || s.category_code === 'C';
      const method = isChartOrLowText ? 'HYBRID_CHART_STRUCTURE' : 'PDF_TEXT';
      const status = txt.trim().length < 50 ? 'PERLU PENGESAHAN' : 'COMPLETED';
      const note =
        txt.trim().length < 50
          ? 'Teks halaman sangat pendek / berkemungkinan carta imej; ditanda untuk semakan visual pentadbir.'
          : isChartOrLowText
          ? 'Halaman mengandungi struktur carta organisasi.'
          : null;
      const bId = batchIdByPage.get(s.page_pdf_start) || null;
      insertPage.run(
        uid(),
        docId,
        s.page_pdf_start,
        s.page_printed_start,
        txt,
        s.section_title,
        hasTables,
        isChartOrLowText ? 1 : 0,
        method,
        status,
        note,
        bId
      );
      if (txt.trim().length < 50) {
        insertErr.run(
          uid(),
          bId,
          docId,
          s.page_pdf_start,
          'OCR_CHECK',
          'Halaman mempunyai teks minimum (<50 aksara); disyorkan semakan imej atau OCR pentadbir.',
          txt.slice(0, 180),
          0
        );
      }
    }

    // 3. Seed organization_relationships from organizational_positions
    const orgPositions = db
      .prepare(
        `SELECT id, parent_id, position_title, holder_name, source_document_id, source_page_pdf, source_page_printed, source_section
         FROM organizational_positions WHERE parent_id IS NOT NULL`
      )
      .all() as Array<{
      id: string;
      parent_id: string;
      position_title: string;
      holder_name: string | null;
      source_document_id: string | null;
      source_page_pdf: number;
      source_page_printed: number | null;
      source_section: string;
    }>;

    const insertRel = db.prepare(
      `INSERT OR IGNORE INTO organization_relationships (
        id, parent_position_id, child_position_id, relation_type, source_document_id,
        source_pdf_page, source_printed_page, source_section, original_text, verification_status
      ) VALUES (?, ?, ?, 'MELAPOR_KEPADA', ?, ?, ?, ?, ?, 'Disahkan')`
    );
    for (const op of orgPositions) {
      insertRel.run(
        uid(),
        op.parent_id,
        op.id,
        op.source_document_id || docId,
        op.source_page_pdf,
        op.source_page_printed,
        op.source_section,
        `${op.position_title} (${op.holder_name || '-'})`
      );
    }

    // 4. Seed data_verification across all 7 categories
    const insertVerif = db.prepare(
      `INSERT INTO data_verification (
        id, category, target_table, target_id, document_id, document_name,
        source_pdf_page, source_printed_page, source_section,
        original_data, extracted_data, original_name, verified_name,
        discrepancy_notes, verification_status, verified_by, verified_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const existingVerifCount = (db.prepare(`SELECT COUNT(*) as c FROM data_verification`).get() as { c: number }).c;
    if (existingVerifCount === 0) {
      // A. Import admin_approvals discrepancies into data_verification
      const approvals = db.prepare(`SELECT * FROM admin_approvals`).all() as Array<{
        id: string;
        entity_type: string;
        entity_id: string | null;
        record_name: string;
        role_or_category: string;
        source_label: string;
        source_page_pdf: number | null;
        source_page_printed: number | null;
        pdf_value: string;
        word_or_alt_value: string | null;
        discrepancy_reason: string | null;
        status: string;
      }>;
      const mapApprovalCat = (entityType: string): string => {
        if (entityType === 'teacher' || entityType === 'staff') return 'GURU_STAF';
        if (entityType === 'committee') return 'JAWATANKUASA';
        if (entityType === 'event') return 'TAKWIM';
        if (entityType === 'orgchart') return 'CARTA_ORGANISASI';
        return 'DASAR_KETETAPAN';
      };
      for (const ap of approvals) {
        const mappedCat = mapApprovalCat(ap.entity_type);
        const mappedStatus =
          ap.status === 'Disahkan'
            ? 'Disahkan'
            : ap.status === 'Ditolak'
            ? 'Ditolak'
            : ap.status === 'Perlu pembetulan'
            ? 'Perlu semakan'
            : 'PERLU PENGESAHAN';
        insertVerif.run(
          uid(),
          mappedCat,
          ap.entity_type === 'staff' ? 'staff' : ap.entity_type === 'event' ? 'school_events' : 'teachers',
          ap.entity_id,
          docId,
          docName,
          ap.source_page_pdf || 1,
          ap.source_page_printed,
          ap.role_or_category,
          ap.pdf_value,
          ap.word_or_alt_value ? `${ap.pdf_value}\n[Semakan Alternatif]: ${ap.word_or_alt_value}` : ap.pdf_value,
          ap.record_name,
          mappedStatus === 'Disahkan' ? ap.record_name : null,
          ap.discrepancy_reason || ap.source_label,
          mappedStatus,
          mappedStatus === 'Disahkan' ? 'SISTEM_KANONIK' : null,
          mappedStatus === 'Disahkan' ? new Date().toISOString() : null
        );
      }

      // B. Guru & Staf sample & unverified rows
      const teachers = db
        .prepare(`SELECT id, bil_manual, full_name, jawatan_hakiki, gred, raw_record, source_page_pdf, source_page_printed, source_section, verification_status FROM teachers ORDER BY bil_manual ASC LIMIT 12`)
        .all() as Array<any>;
      for (const t of teachers) {
        const st = t.verification_status === 'Disahkan' ? 'Disahkan' : 'PERLU PENGESAHAN';
        insertVerif.run(
          uid(),
          'GURU_STAF',
          'teachers',
          t.id,
          docId,
          docName,
          t.source_page_pdf,
          t.source_page_printed,
          t.source_section,
          t.raw_record || `${t.bil_manual}. ${t.full_name} (${t.jawatan_hakiki})`,
          `${t.full_name} — ${t.jawatan_hakiki} (${t.gred})`,
          t.full_name,
          st === 'Disahkan' ? t.full_name : null,
          st === 'PERLU PENGESAHAN' ? 'Ejaan/gelaran perlu pengesahan pentadbir berbanding rekod perjawatan.' : null,
          st,
          st === 'Disahkan' ? 'SISTEM_KANONIK' : null,
          st === 'Disahkan' ? new Date().toISOString() : null
        );
      }

      // C. Carta Organisasi
      const orgRows = db
        .prepare(`SELECT id, chart_type, position_title, holder_name, source_page_pdf, source_page_printed, source_section, verification_status FROM organizational_positions LIMIT 8`)
        .all() as Array<any>;
      for (const o of orgRows) {
        insertVerif.run(
          uid(),
          'CARTA_ORGANISASI',
          'organizational_positions',
          o.id,
          docId,
          docName,
          o.source_page_pdf,
          o.source_page_printed,
          o.source_section,
          `${o.chart_type}: ${o.position_title} — ${o.holder_name || '-'}`,
          `${o.position_title} (${o.holder_name || '-'})`,
          o.holder_name,
          o.holder_name,
          null,
          'Disahkan',
          'SISTEM_KANONIK',
          new Date().toISOString()
        );
      }

      // D. Jawatankuasa (including PERLU PENGESAHAN members)
      const cmRows = db
        .prepare(
          `SELECT cm.id, cm.member_name_verbatim, cm.role_title, cm.notes, cm.source_page_pdf, cm.source_page_printed, cm.source_section, cm.verification_status, c.name as cname
           FROM committee_members cm
           JOIN committees c ON c.id = cm.committee_id
           ORDER BY CASE WHEN cm.verification_status != 'Disahkan' THEN 0 ELSE 1 END, cm.source_page_pdf ASC
           LIMIT 14`
        )
        .all() as Array<any>;
      for (const m of cmRows) {
        const st = m.verification_status === 'Disahkan' ? 'Disahkan' : 'PERLU PENGESAHAN';
        insertVerif.run(
          uid(),
          'JAWATANKUASA',
          'committee_members',
          m.id,
          docId,
          docName,
          m.source_page_pdf,
          m.source_page_printed,
          m.source_section,
          `${m.cname}: ${m.role_title} — ${m.member_name_verbatim}`,
          `${m.role_title} (${m.member_name_verbatim}) dalam ${m.cname}`,
          m.member_name_verbatim,
          st === 'Disahkan' ? m.member_name_verbatim : null,
          m.notes || (st === 'PERLU PENGESAHAN' ? 'Nama ahli jawatankuasa perlu semakan silang direktori.' : null),
          st,
          st === 'Disahkan' ? 'SISTEM_KANONIK' : null,
          st === 'Disahkan' ? new Date().toISOString() : null
        );
      }

      // E. Portfolio
      const portRows = db
        .prepare(
          `SELECT tp.id, tp.portfolio_title, tp.category, tp.source_page_pdf, tp.source_page_printed, tp.source_section, tp.verification_status,
                  COALESCE(t.full_name, s.full_name, '-') as person_name
           FROM teacher_portfolios tp
           LEFT JOIN teachers t ON t.id = tp.teacher_id
           LEFT JOIN staff s ON s.id = tp.staff_id
           ORDER BY CASE WHEN tp.verification_status != 'Disahkan' THEN 0 ELSE 1 END, tp.source_page_pdf ASC
           LIMIT 10`
        )
        .all() as Array<any>;
      for (const p of portRows) {
        const st = p.verification_status === 'Disahkan' ? 'Disahkan' : 'Belum disemak';
        insertVerif.run(
          uid(),
          'PORTFOLIO',
          'teacher_portfolios',
          p.id,
          docId,
          docName,
          p.source_page_pdf,
          p.source_page_printed,
          p.source_section,
          `${p.person_name} — ${p.portfolio_title} [${p.category}]`,
          `${p.portfolio_title} (${p.person_name})`,
          p.person_name,
          st === 'Disahkan' ? p.person_name : null,
          null,
          st,
          st === 'Disahkan' ? 'SISTEM_KANONIK' : null,
          st === 'Disahkan' ? new Date().toISOString() : null
        );
      }

      // F. Senarai Tugas
      const dutyRows = db
        .prepare(
          `SELECT td.id, td.duty_text, td.source_page_pdf, td.source_page_printed, td.source_section, c.name as cname
           FROM teacher_duties td
           LEFT JOIN committees c ON c.id = td.committee_id
           LIMIT 8`
        )
        .all() as Array<any>;
      for (const d of dutyRows) {
        insertVerif.run(
          uid(),
          'SENARAI_TUGAS',
          'teacher_duties',
          d.id,
          docId,
          docName,
          d.source_page_pdf,
          d.source_page_printed,
          d.source_section,
          `${d.cname || '-'}: ${d.duty_text}`,
          d.duty_text,
          null,
          null,
          null,
          'Disahkan',
          'SISTEM_KANONIK',
          new Date().toISOString()
        );
      }

      // G. Takwim
      const evRows = db
        .prepare(
          `SELECT id, title, date_label_verbatim, unit_category, coordinator, source_page_pdf, source_page_printed, source_section, verification_status, notes
           FROM school_events
           ORDER BY CASE WHEN verification_status != 'Disahkan' THEN 0 ELSE 1 END, source_page_pdf ASC
           LIMIT 10`
        )
        .all() as Array<any>;
      for (const ev of evRows) {
        const st = ev.verification_status === 'Disahkan' ? 'Disahkan' : 'PERLU PENGESAHAN';
        insertVerif.run(
          uid(),
          'TAKWIM',
          'school_events',
          ev.id,
          docId,
          docName,
          ev.source_page_pdf,
          ev.source_page_printed,
          ev.source_section,
          `${ev.date_label_verbatim} | ${ev.title} (${ev.unit_category})`,
          `${ev.title} — ${ev.date_label_verbatim}`,
          ev.coordinator,
          st === 'Disahkan' ? ev.coordinator : null,
          ev.notes || (st === 'PERLU PENGESAHAN' ? 'Tarikh/tahun takwim bercanggah atau memerlukan pengesahan pentadbir.' : null),
          st,
          st === 'Disahkan' ? 'SISTEM_KANONIK' : null,
          st === 'Disahkan' ? new Date().toISOString() : null
        );
      }

      // H. Dasar dan Ketetapan
      const dasarRows = db
        .prepare(
          `SELECT id, section_title, content_verbatim, page_pdf_start, page_printed_start, source_section
           FROM manual_sections
           WHERE category_code IN ('A', 'D', 'E', 'G')
           LIMIT 8`
        )
        .all() as Array<any>;
      for (const ds of dasarRows) {
        insertVerif.run(
          uid(),
          'DASAR_KETETAPAN',
          'manual_sections',
          ds.id,
          docId,
          docName,
          ds.page_pdf_start,
          ds.page_printed_start,
          ds.section_title,
          ds.content_verbatim.slice(0, 600),
          ds.content_verbatim.slice(0, 600),
          null,
          null,
          null,
          'Disahkan',
          'SISTEM_KANONIK',
          new Date().toISOString()
        );
      }
    }

    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, target_type, target_id, details)
       VALUES (?, NULL, 'SISTEM FASA 2 MIGRASI', 'SYSTEM', 'PHASE2_MIGRATION_V1', 'manual_documents', ?, ?)`
    ).run(
      uid(),
      docId,
      JSON.stringify({
        pagesIndexed: sections.length,
        orgRelationships: orgPositions.length,
      })
    );
  });

  tx();
}

async function ensureExtractionV2(): Promise<void> {
  const db = getDb();
  const hasV41 = db
    .prepare(`SELECT 1 FROM audit_logs WHERE action = 'EXTRACT_V4_1_COMPLETE' LIMIT 1`)
    .get();
  if (hasV41) return;

  const pdfPath = getCanonicalPdfPath();
  if (!fs.existsSync(pdfPath)) return;

  const pdfBytes = fs.readFileSync(pdfPath);
  const checksum = crypto.createHash('sha256').update(pdfBytes).digest('hex').slice(0, 16);
  const pages = await extractPdfPagesFromFile(pdfPath);
  const sections = buildSectionsFromPages(pages);
  const committees = extractCommitteesFromPages(pages);

  const tx = db.transaction(() => {
    const canonicalDoc = db
      .prepare(`SELECT id FROM manual_documents WHERE role_type = 'CANONICAL' LIMIT 1`)
      .get() as { id: string } | undefined;
    const canonicalDocId = canonicalDoc?.id || uid();
    if (canonicalDoc) {
      db.prepare(`UPDATE manual_documents SET total_pages_pdf = ?, checksum = ? WHERE id = ?`).run(
        pages.length,
        checksum,
        canonicalDocId
      );
    }

    const deptByCode = new Map<string, string>();
    for (const row of db.prepare(`SELECT id, code FROM departments`).all() as Array<{ id: string; code: string }>) {
      deptByCode.set(row.code, row.id);
    }

    const teacherByBil = new Map<number, string>();
    for (const row of db.prepare(`SELECT id, bil_manual FROM teachers`).all() as Array<{ id: string; bil_manual: number }>) {
      teacherByBil.set(row.bil_manual, row.id);
    }
    const updateNorm = db.prepare(`UPDATE teachers SET normalized_name = ? WHERE id = ?`);
    for (const t of CANONICAL_TEACHERS) {
      const tId = teacherByBil.get(t.bil);
      if (tId) updateNorm.run(normalizeName(t.fullName), tId);
    }

    const staffByBil = new Map<number, string>();
    for (const row of db.prepare(`SELECT id, bil_manual FROM staff`).all() as Array<{ id: string; bil_manual: number }>) {
      staffByBil.set(row.bil_manual, row.id);
    }

    // Re-populate manual sections, chunks, committees, members, portfolios, and duties
    db.exec(`
      DELETE FROM document_chunks;
      DELETE FROM manual_sections;
      DELETE FROM teacher_duties;
      DELETE FROM teacher_portfolios;
      DELETE FROM committee_members;
      DELETE FROM committees;
    `);

    const insertSection = db.prepare(
      `INSERT INTO manual_sections (id, category_code, category_title, section_code, section_title, content_verbatim, page_pdf_start, page_pdf_end, page_printed_start, page_printed_end, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Disahkan')`
    );
    const insertChunk = db.prepare(
      `INSERT INTO document_chunks (id, source_document_id, section_id, chunk_index, content, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Disahkan')`
    );
    let globalChunkIdx = 0;
    for (const sec of sections) {
      const secId = uid();
      insertSection.run(
        secId,
        sec.categoryCode,
        sec.categoryTitle,
        sec.sectionCode,
        sec.sectionTitle,
        sec.contentVerbatim,
        sec.pagePdfStart,
        sec.pagePdfEnd,
        sec.pagePrintedStart,
        sec.pagePrintedEnd,
        canonicalDocId,
        sec.pagePdfStart,
        sec.pagePrintedStart,
        sec.sectionTitle
      );

      const text = sec.contentVerbatim;
      if (text.length <= 1000) {
        insertChunk.run(
          uid(),
          canonicalDocId,
          secId,
          globalChunkIdx++,
          `[${sec.categoryTitle} | ${sec.sectionTitle} | PDF m/s ${sec.pagePdfStart} | Bercetak m/s ${sec.pagePrintedStart ?? '-'}]\n${text}`,
          sec.pagePdfStart,
          sec.pagePrintedStart,
          sec.sectionTitle
        );
      } else {
        let start = 0;
        while (start < text.length) {
          const slice = text.slice(start, start + 1000);
          insertChunk.run(
            uid(),
            canonicalDocId,
            secId,
            globalChunkIdx++,
            `[${sec.categoryTitle} | ${sec.sectionTitle} | PDF m/s ${sec.pagePdfStart} | Bercetak m/s ${sec.pagePrintedStart ?? '-'}]\n${slice}`,
            sec.pagePdfStart,
            sec.pagePrintedStart,
            sec.sectionTitle
          );
          if (start + 1000 >= text.length) break;
          start += 820;
        }
      }
    }

    const insertCommittee = db.prepare(
      `INSERT INTO committees (id, code, name, category, standard_code, description, department_id, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Disahkan')`
    );
    const insertMember = db.prepare(
      `INSERT INTO committee_members (id, committee_id, teacher_id, staff_id, member_name_verbatim, role_title, notes, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertPortfolio = db.prepare(
      `INSERT INTO teacher_portfolios (id, teacher_id, staff_id, portfolio_title, category, unit_name, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertDuty = db.prepare(
      `INSERT INTO teacher_duties (id, committee_id, teacher_id, duty_text, duty_order, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Disahkan')`
    );

    let memberTotal = 0;
    for (const c of committees) {
      const cId = uid();
      const deptId = deptByCode.get(c.departmentCode) || null;
      insertCommittee.run(
        cId,
        c.code,
        c.name,
        c.category,
        c.standardCode,
        `Jawatankuasa rasmi di bawah ${c.category}`,
        deptId,
        canonicalDocId,
        c.pagePdf,
        c.pagePrinted,
        c.section
      );

      for (const m of c.members) {
        const tId = m.teacherBil ? teacherByBil.get(m.teacherBil) || null : null;
        const sId = m.staffBil ? staffByBil.get(m.staffBil) || null : null;
        insertMember.run(
          uid(),
          cId,
          tId,
          sId,
          m.memberNameVerbatim,
          m.roleTitle,
          m.notes,
          canonicalDocId,
          c.pagePdf,
          c.pagePrinted,
          c.section,
          m.verificationStatus
        );
        memberTotal++;
        if (tId || sId) {
          insertPortfolio.run(
            uid(),
            tId,
            sId,
            `${m.roleTitle} — ${c.name}`,
            c.category,
            c.code,
            canonicalDocId,
            c.pagePdf,
            c.pagePrinted,
            c.section,
            m.verificationStatus
          );
        }
      }

      c.duties.forEach((duty, idx) => {
        insertDuty.run(
          uid(),
          cId,
          null,
          duty,
          idx + 1,
          canonicalDocId,
          c.pagePdf,
          c.pagePrinted,
          c.section
        );
      });
    }

    for (const t of CANONICAL_TEACHERS) {
      const tId = teacherByBil.get(t.bil);
      if (!tId) continue;
      insertPortfolio.run(
        uid(),
        tId,
        null,
        `${t.jawatanHakiki} (${t.gred})`,
        'Jawatan Hakiki',
        t.unitBidang,
        canonicalDocId,
        t.pagePdf,
        t.pagePrinted,
        'Senarai Nama Guru 2027',
        'Disahkan'
      );
    }

    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, target_type, target_id, details)
       VALUES (?, NULL, 'SISTEM PENGINJESTAN KANONIK V4.1', 'SYSTEM', 'EXTRACT_V4_1_COMPLETE', 'manual_documents', ?, ?)`
    ).run(
      uid(),
      canonicalDocId,
      JSON.stringify({
        committeesCount: committees.length,
        committeeMembersCount: memberTotal,
        sectionsCount: sections.length,
      })
    );
  });

  tx();
}

async function runInitialSeed(): Promise<void> {
  const db = getDb();
  const existingCount = (db.prepare('SELECT COUNT(*) as c FROM teachers').get() as { c: number }).c;
  if (existingCount > 0) return;

  const pdfPath = getCanonicalPdfPath();
  if (!fs.existsSync(pdfPath)) {
    throw new Error(`Canonical PDF not found at ${pdfPath}`);
  }

  const pdfBytes = fs.readFileSync(pdfPath);
  const checksum = crypto.createHash('sha256').update(pdfBytes).digest('hex').slice(0, 16);
  const pages = await extractPdfPagesFromFile(pdfPath);
  const sections = buildSectionsFromPages(pages);
  const committees = extractCommitteesFromPages(pages);
  const dailyTakwim = extractDailyTakwimEvents(pages);

  const canonicalDocId = uid();

  const tx = db.transaction(() => {
    // 1. Canonical Document
    db.prepare(
      `INSERT INTO manual_documents (id, title, file_name, file_type, role_type, total_pages_pdf, checksum, storage_path, verification_status)
       VALUES (?, ?, ?, 'PDF', 'CANONICAL', ?, ?, ?, 'Disahkan')`
    ).run(
      canonicalDocId,
      'BUKU MANUAL PENGURUSAN SMK TERIANG HILIR 2027 (V4.1)',
      'BUKU MANUAL PENGURUSAN 2027 V4.1.pdf',
      pages.length,
      checksum,
      '/public/assets/aistudio/BUKU_MANUAL_PENGURUSAN_2027_V4.1_735020f2.pdf'
    );

    // 2. Departments
    const deptByCode = new Map<string, string>();
    const insertDept = db.prepare(
      `INSERT INTO departments (id, code, name, category, head_name, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Disahkan')`
    );
    for (const d of CANONICAL_DEPARTMENTS) {
      const id = uid();
      deptByCode.set(d.code, id);
      insertDept.run(
        id,
        d.code,
        d.name,
        d.category,
        d.headName,
        canonicalDocId,
        d.pagePdf,
        d.pagePrinted,
        'Profil Sekolah & Senarai Bidang'
      );
    }

    // 3. Teachers (51)
    const teacherByBil = new Map<number, string>();
    const insertTeacher = db.prepare(
      `INSERT INTO teachers (id, bil_manual, full_name, normalized_name, jawatan_hakiki, gred, opsyen, phone, department_id, unit_bidang, panitia_list, is_pentadbir, raw_record, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Senarai Nama Guru 2027', ?)`
    );
    for (const t of CANONICAL_TEACHERS) {
      const id = uid();
      teacherByBil.set(t.bil, id);
      const deptId = deptByCode.get(t.unitBidang) || null;
      const status = t.bil === 5 ? 'PERLU PENGESAHAN' : 'Disahkan';
      insertTeacher.run(
        id,
        t.bil,
        t.fullName,
        normalizeName(t.fullName),
        t.jawatanHakiki,
        t.gred,
        t.opsyen,
        t.phone || null,
        deptId,
        t.unitBidang,
        JSON.stringify(t.panitiaList),
        t.isPentadbir ? 1 : 0,
        `${t.bil}. ${t.fullName} | ${t.jawatanHakiki} | ${t.gred} | ${t.opsyen}${t.phone ? ` | ${t.phone}` : ''}`,
        canonicalDocId,
        t.pagePdf,
        t.pagePrinted,
        status
      );
    }

    // 4. Staff AKP (11) + PPM PPKI flagged
    const staffByBil = new Map<number, string>();
    const insertStaff = db.prepare(
      `INSERT INTO staff (id, bil_manual, full_name, jawatan, gred, phone, unit, raw_record, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const s of CANONICAL_STAFF) {
      const id = uid();
      staffByBil.set(s.bil, id);
      insertStaff.run(
        id,
        s.bil,
        s.fullName,
        s.jawatan,
        s.gred,
        s.phone || null,
        s.unit,
        `${s.bil}. ${s.fullName} | ${s.jawatan} | ${s.gred}${s.phone ? ` | ${s.phone}` : ''}`,
        canonicalDocId,
        s.pagePdf,
        s.pagePrinted,
        'Senarai Anggota Kumpulan Pelaksana',
        'Disahkan'
      );
    }
    // PPM PPKI recorded in PPKI section (PDF p.244)
    insertStaff.run(
      uid(),
      13,
      'NUR DALILI FAKHIRA BINTI MOHD FAZIL',
      'PEMBANTU PENGURUSAN MURID (PPKI)',
      'Tidak dinyatakan',
      null,
      'PPKI',
      'Cik Nur Dalili Fakhira binti Mohd Fazil — tercatat pada Jawatankuasa PPKI (PDF p.244), tiada dalam senarai 11 AKP MS 21.',
      canonicalDocId,
      244,
      235,
      'Jawatankuasa Program Pendidikan Khas Integrasi 2027',
      'PERLU PENGESAHAN'
    );

    // 5. Manual Sections + Document Chunks (All 281 PDF pages)
    const insertSection = db.prepare(
      `INSERT INTO manual_sections (id, category_code, category_title, section_code, section_title, content_verbatim, page_pdf_start, page_pdf_end, page_printed_start, page_printed_end, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Disahkan')`
    );
    const insertChunk = db.prepare(
      `INSERT INTO document_chunks (id, source_document_id, section_id, chunk_index, content, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Disahkan')`
    );
    let globalChunkIdx = 0;
    for (const sec of sections) {
      const secId = uid();
      insertSection.run(
        secId,
        sec.categoryCode,
        sec.categoryTitle,
        sec.sectionCode,
        sec.sectionTitle,
        sec.contentVerbatim,
        sec.pagePdfStart,
        sec.pagePdfEnd,
        sec.pagePrintedStart,
        sec.pagePrintedEnd,
        canonicalDocId,
        sec.pagePdfStart,
        sec.pagePrintedStart,
        sec.sectionTitle
      );

      // Split into overlapping chunks (~950 chars) for accurate RAG retrieval
      const text = sec.contentVerbatim;
      if (text.length <= 1000) {
        insertChunk.run(
          uid(),
          canonicalDocId,
          secId,
          globalChunkIdx++,
          `[${sec.categoryTitle} | ${sec.sectionTitle} | PDF m/s ${sec.pagePdfStart} | Bercetak m/s ${sec.pagePrintedStart ?? '-'}]\n${text}`,
          sec.pagePdfStart,
          sec.pagePrintedStart,
          sec.sectionTitle
        );
      } else {
        let start = 0;
        while (start < text.length) {
          const slice = text.slice(start, start + 1000);
          insertChunk.run(
            uid(),
            canonicalDocId,
            secId,
            globalChunkIdx++,
            `[${sec.categoryTitle} | ${sec.sectionTitle} | PDF m/s ${sec.pagePdfStart} | Bercetak m/s ${sec.pagePrintedStart ?? '-'}]\n${slice}`,
            sec.pagePdfStart,
            sec.pagePrintedStart,
            sec.sectionTitle
          );
          if (start + 1000 >= text.length) break;
          start += 820;
        }
      }
    }

    // 6. Committees, Members, Teacher Portfolios, Teacher Duties
    const insertCommittee = db.prepare(
      `INSERT INTO committees (id, code, name, category, standard_code, description, department_id, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Disahkan')`
    );
    const insertMember = db.prepare(
      `INSERT INTO committee_members (id, committee_id, teacher_id, staff_id, member_name_verbatim, role_title, notes, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertPortfolio = db.prepare(
      `INSERT INTO teacher_portfolios (id, teacher_id, staff_id, portfolio_title, category, unit_name, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertDuty = db.prepare(
      `INSERT INTO teacher_duties (id, committee_id, teacher_id, duty_text, duty_order, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Disahkan')`
    );

    for (const c of committees) {
      const cId = uid();
      const deptId = deptByCode.get(c.departmentCode) || null;
      insertCommittee.run(
        cId,
        c.code,
        c.name,
        c.category,
        c.standardCode,
        `Jawatankuasa rasmi di bawah ${c.category}`,
        deptId,
        canonicalDocId,
        c.pagePdf,
        c.pagePrinted,
        c.section
      );

      for (const m of c.members) {
        const tId = m.teacherBil ? teacherByBil.get(m.teacherBil) || null : null;
        const sId = m.staffBil ? staffByBil.get(m.staffBil) || null : null;
        insertMember.run(
          uid(),
          cId,
          tId,
          sId,
          m.memberNameVerbatim,
          m.roleTitle,
          m.notes,
          canonicalDocId,
          c.pagePdf,
          c.pagePrinted,
          c.section,
          m.verificationStatus
        );
        if (tId || sId) {
          insertPortfolio.run(
            uid(),
            tId,
            sId,
            `${m.roleTitle} — ${c.name}`,
            c.category,
            c.code,
            canonicalDocId,
            c.pagePdf,
            c.pagePrinted,
            c.section,
            m.verificationStatus
          );
        }
      }

      c.duties.forEach((duty, idx) => {
        insertDuty.run(
          uid(),
          cId,
          null,
          duty,
          idx + 1,
          canonicalDocId,
          c.pagePdf,
          c.pagePrinted,
          c.section
        );
      });
    }

    // Add core Jawatan Hakiki & Panitia portfolios for every teacher
    for (const t of CANONICAL_TEACHERS) {
      const tId = teacherByBil.get(t.bil)!;
      insertPortfolio.run(
        uid(),
        tId,
        null,
        `${t.jawatanHakiki} (${t.gred})`,
        'Jawatan Hakiki',
        t.unitBidang,
        canonicalDocId,
        t.pagePdf,
        t.pagePrinted,
        'Senarai Nama Guru 2027',
        'Disahkan'
      );
    }

    // 7. School Events (Canonical structured + Daily Takwim 2027)
    const insertEvent = db.prepare(
      `INSERT INTO school_events (id, title, event_type, unit_category, start_date, end_date, date_label_verbatim, coordinator, secretary, notes, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const ev of CANONICAL_EVENTS) {
      insertEvent.run(
        uid(),
        ev.title,
        ev.eventType,
        ev.unitCategory,
        ev.startDate,
        ev.endDate,
        ev.dateLabelVerbatim,
        ev.coordinator,
        ev.secretary,
        ev.notes,
        canonicalDocId,
        ev.pagePdf,
        ev.pagePrinted,
        ev.section,
        ev.status
      );
    }
    for (const dv of dailyTakwim) {
      insertEvent.run(
        uid(),
        dv.title,
        dv.eventType,
        dv.unitCategory,
        dv.startDate,
        dv.endDate,
        dv.dateLabelVerbatim,
        null,
        null,
        null,
        canonicalDocId,
        dv.pagePdf,
        dv.pagePrinted,
        dv.section,
        dv.status
      );
    }

    // 8. Organizational Chart Positions (Multiple charts)
    const insertOrg = db.prepare(
      `INSERT INTO organizational_positions (id, chart_type, parent_id, position_title, holder_name, teacher_id, tier_level, sort_order, source_document_id, source_page_pdf, source_page_printed, source_section, verification_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Disahkan')`
    );

    const seedTree = (
      chartType: string,
      pagePdf: number,
      pagePrinted: number,
      section: string,
      nodes: Array<{
        key: string;
        parentKey: string | null;
        title: string;
        holder: string | null;
        teacherBil: number | null;
        tier: number;
      }>
    ) => {
      const map = new Map<string, string>();
      nodes.forEach((n, idx) => {
        const id = uid();
        map.set(n.key, id);
        const parentId = n.parentKey ? map.get(n.parentKey) || null : null;
        const tId = n.teacherBil ? teacherByBil.get(n.teacherBil) || null : null;
        insertOrg.run(
          id,
          chartType,
          parentId,
          n.title,
          n.holder,
          tId,
          n.tier,
          idx + 1,
          canonicalDocId,
          pagePdf,
          pagePrinted,
          section
        );
      });
    };

    seedTree('INDUK', 29, 23, 'Carta Organisasi Induk SMK Teriang Hilir 2027', [
      { key: 'pengetua', parentKey: null, title: 'PENGETUA', holder: 'NORLEILA BINTI ISMAIL', teacherBil: 1, tier: 1 },
      { key: 'pkp', parentKey: 'pengetua', title: 'PK PENTADBIRAN', holder: 'RUSLAN BIN MD ISA', teacherBil: 2, tier: 2 },
      { key: 'pkhem', parentKey: 'pengetua', title: 'PK HAL EHWAL MURID', holder: 'ROZITA BINTI OTHMAN', teacherBil: 3, tier: 2 },
      { key: 'pkkoko', parentKey: 'pengetua', title: 'PK KOKURIKULUM', holder: 'HAJAH SARINA BINTI NIK HASSAN', teacherBil: 4, tier: 2 },
      { key: 'kaunselor1', parentKey: 'pengetua', title: 'GURU KAUNSELING', holder: 'ZATI IWANI BINTI MOHD JOHARI', teacherBil: 49, tier: 2 },
      { key: 'kaunselor2', parentKey: 'pengetua', title: 'GURU KAUNSELING', holder: 'NOR ATIQAH BINTI HARUN', teacherBil: 26, tier: 2 },
      { key: 'gkmp_tvet', parentKey: 'pkp', title: 'GKMP TEKNIK & VOKASIONAL', holder: 'KHAIRULAZHAR BIN MOHD', teacherBil: 7, tier: 3 },
      { key: 'gkmp_bahasa', parentKey: 'pkp', title: 'GKMP BAHASA', holder: 'MUSLIHA BINTI ALI MUSA', teacherBil: 6, tier: 3 },
      { key: 'gkmp_sm', parentKey: 'pkp', title: 'GKMP SAINS & MATEMATIK', holder: 'NORALIZA BINTI MOHD ALI', teacherBil: 8, tier: 3 },
      { key: 'gkmp_kem', parentKey: 'pkp', title: 'GKMP KEMANUSIAAN', holder: 'HAJI MOHD ZULKHAIRI BIN MAT HASSAN @ RODIN', teacherBil: 5, tier: 3 },
      { key: 'kpt', parentKey: 'pkp', title: 'PENTADBIRAN AM, KEWANGAN & SUMBER MANUSIA (KPT)', holder: 'SITI ZAHARIAH BINTI KILAN', teacherBil: null, tier: 3 },
      { key: 'pss', parentKey: 'pkp', title: 'PUSAT SUMBER SEKOLAH (GPM)', holder: 'ROSILAWATI BINTI MD YUNUS', teacherBil: 37, tier: 3 },
      { key: 'disiplin', parentKey: 'pkhem', title: 'PEMBANGUNAN SAHSIAH & DISIPLIN', holder: 'KAMARUDIN BIN RAZAK', teacherBil: 13, tier: 3 },
      { key: 'asrama', parentKey: 'pkhem', title: 'ASRAMA & WARDEN', holder: 'NURUL AMIRAH BINTI MOHD FUAD', teacherBil: 35, tier: 3 },
      { key: 'ub', parentKey: 'pkkoko', title: 'PENYELARAS BADAN BERUNIFORM', holder: 'NUR’ ALIMAH BINTI KAMALUDIN', teacherBil: 31, tier: 3 },
      { key: 'kp', parentKey: 'pkkoko', title: 'PENYELARAS KELAB & PERSATUAN', holder: 'SHARIFAH RADZIAH BINTI ZANI', teacherBil: 39, tier: 3 },
      { key: 'sp', parentKey: 'pkkoko', title: 'SETIAUSAHA SUKAN & PERMAINAN', holder: 'MUHAMMAD IBRAHIM AZFAR BIN HARUN', teacherBil: 21, tier: 3 },
    ]);

    seedTree('KURIKULUM', 30, 24, 'Carta Organisasi Kurikulum 2027', [
      { key: 'p', parentKey: null, title: 'PENGETUA', holder: 'NORLEILA BINTI ISMAIL', teacherBil: 1, tier: 1 },
      { key: 'pkp', parentKey: 'p', title: 'PK PENTADBIRAN', holder: 'RUSLAN BIN MD ISA', teacherBil: 2, tier: 2 },
      { key: 'su', parentKey: 'pkp', title: 'SETIAUSAHA KURIKULUM', holder: 'AZMAN BIN ZAINAL', teacherBil: 11, tier: 2 },
      { key: 'b', parentKey: 'pkp', title: 'GKMP BAHASA', holder: 'MUSLIHA BINTI ALI MUSA', teacherBil: 6, tier: 3 },
      { key: 'sm', parentKey: 'pkp', title: 'GKMP SAINS & MATEMATIK', holder: 'NORALIZA BINTI MOHD ALI', teacherBil: 8, tier: 3 },
      { key: 'tv', parentKey: 'pkp', title: 'GKMP TEKNIK & VOKASIONAL', holder: 'KHAIRULAZHAR BIN MOHD', teacherBil: 7, tier: 3 },
      { key: 'km', parentKey: 'pkp', title: 'GKMP KEMANUSIAAN', holder: 'HAJI MOHD ZULKHAIRI BIN MAT HASSAN @ RODIN', teacherBil: 5, tier: 3 },
      { key: 'kp_bm', parentKey: 'b', title: 'PANITIA BAHASA MELAYU', holder: 'ROSNIZAWATI BINTI ABDULLAH / NOR AZIAN BINTI MAALEH', teacherBil: 38, tier: 4 },
      { key: 'kp_bi', parentKey: 'b', title: 'PANITIA BAHASA INGGERIS', holder: 'SHARIZAD BINTI ABDUL SAMAD / JAMES THONG WAI MENG', teacherBil: 40, tier: 4 },
      { key: 'kp_bc', parentKey: 'b', title: 'PANITIA BAHASA CINA', holder: 'YAP LAN MOI', teacherBil: 47, tier: 4 },
      { key: 'kp_ba', parentKey: 'b', title: 'PANITIA BAHASA ARAB', holder: 'NURUL HUSNA BINTI MOHAMAD NASIR', teacherBil: 36, tier: 4 },
      { key: 'kp_sn', parentKey: 'sm', title: 'PANITIA SAINS / BIOLOGI / FIZIK / KIMIA', holder: 'MOHD ZARUL AZHAM / NAJAT / SITI NOR AMIRA / SHARIFAH RADZIAH', teacherBil: 17, tier: 4 },
      { key: 'kp_mt', parentKey: 'sm', title: 'PANITIA MATEMATIK & MAT. TAMBAHAN', holder: 'NORFAIZA BINTI MOHSIN / NUR ATIQAH BINTI KHAILIZAN', teacherBil: 29, tier: 4 },
      { key: 'kp_tv', parentKey: 'tv', title: 'PANITIA RBT / ASK / PERNIAGAAN / AKAUN / MPED / SRT', holder: 'MARZIANA / NOR AZIELA / NUR’ ALIMAH / YUSLIDA', teacherBil: 14, tier: 4 },
      { key: 'kp_km', parentKey: 'km', title: 'PANITIA PAI / SEJARAH / GEOGRAFI / PSV / MORAL / PJK', holder: 'SITI NURUL HIDAYAH / MUHAMAD RIDWAN / ANIS SYAZWANI', teacherBil: 44, tier: 4 },
    ]);

    seedTree('HEM', 204, 195, 'Jawatankuasa Pengurusan dan Hal Ehwal Murid', [
      { key: 'p', parentKey: null, title: 'PENGERUSI (PENGETUA)', holder: 'NORLEILA BINTI ISMAIL', teacherBil: 1, tier: 1 },
      { key: 'pkhem', parentKey: 'p', title: 'TIMBALAN PENGERUSI (PK HEM)', holder: 'ROZITA BINTI OTHMAN', teacherBil: 3, tier: 2 },
      { key: 'su_hem', parentKey: 'pkhem', title: 'SETIAUSAHA HEM', holder: 'ROSNIZAWATI BINTI ABDULLAH', teacherBil: 38, tier: 3 },
      { key: 'psu_hem', parentKey: 'pkhem', title: 'PENOLONG SETIAUSAHA HEM', holder: 'NOR AZIAN BINTI MAALEH', teacherBil: 27, tier: 3 },
      { key: 'disiplin', parentKey: 'pkhem', title: 'LEMBAGA DISIPLIN & SAHSIAH', holder: 'KAMARUDIN BIN RAZAK', teacherBil: 13, tier: 4 },
      { key: 'asrama', parentKey: 'pkhem', title: 'SETIAUSAHA ASRAMA', holder: 'NURUL AMIRAH BINTI MOHD FUAD', teacherBil: 35, tier: 4 },
      { key: 'kantin', parentKey: 'pkhem', title: 'JAWATANKUASA KANTIN', holder: 'SHARIFAH RADZIAH BINTI ZAINI', teacherBil: 39, tier: 4 },
      { key: 'ubk', parentKey: 'pkhem', title: 'BIMBINGAN & KAUNSELING', holder: 'ZATI IWANI BINTI MOHD JOHARI', teacherBil: 49, tier: 4 },
      { key: 'spbt', parentKey: 'pkhem', title: 'OPERASI SPBT', holder: 'MUHAMMAD ALIF EZHAM BIN OSMAN', teacherBil: 19, tier: 4 },
    ]);

    seedTree('KOKURIKULUM', 138, 129, 'Carta Organisasi Unit Kokurikulum 2027', [
      { key: 'p', parentKey: null, title: 'PENGERUSI (PENGETUA)', holder: 'NORLEILA BINTI ISMAIL', teacherBil: 1, tier: 1 },
      { key: 'pkkoko', parentKey: 'p', title: 'TIMBALAN PENGERUSI (PK KOKURIKULUM)', holder: 'HAJAH SARINA BINTI NIK HASSAN', teacherBil: 4, tier: 2 },
      { key: 'su_koko', parentKey: 'pkkoko', title: 'SETIAUSAHA KOKURIKULUM', holder: 'NOOR HAIZAWAR BINTI ZULKFLY', teacherBil: 25, tier: 3 },
      { key: 'su_sukan', parentKey: 'pkkoko', title: 'SETIAUSAHA SUKAN', holder: 'MUHAMMAD IBRAHIM AZFAR BIN HARUN', teacherBil: 21, tier: 3 },
      { key: 'psu_sukan', parentKey: 'pkkoko', title: 'PENOLONG SU SUKAN & PENYELARAS 1M1S', holder: 'MOHD SYAHRUDDIN BIN MOHD SALLEH', teacherBil: 16, tier: 3 },
      { key: 'ub', parentKey: 'pkkoko', title: 'PENYELARAS BADAN BERUNIFORM', holder: 'NUR’ ALIMAH BINTI KAMALUDIN', teacherBil: 31, tier: 4 },
      { key: 'kp', parentKey: 'pkkoko', title: 'PENYELARAS KELAB & PERSATUAN', holder: 'SHARIFAH RADZIAH BINTI ZANI', teacherBil: 39, tier: 4 },
      { key: 'koperasi', parentKey: 'pkkoko', title: 'PENGURUSAN KOPERASI BERHAD', holder: 'YUSLIDA BINTI YAHAYA', teacherBil: 48, tier: 4 },
      { key: 'majalah', parentKey: 'pkkoko', title: 'MAJALAH SEKOLAH', holder: 'SITI NOOR AZARIYAH BINTI MOHAMAD ZIN', teacherBil: 42, tier: 4 },
    ]);

    seedTree('PPKI', 244, 235, 'Jawatankuasa Program Pendidikan Khas Integrasi (PPKI) 2027', [
      { key: 'p', parentKey: null, title: 'PENGERUSI (PENGETUA)', holder: 'NORLEILA BINTI ISMAIL', teacherBil: 1, tier: 1 },
      { key: 'pkp', parentKey: 'p', title: 'TIMBALAN PENGERUSI (PK PENTADBIRAN)', holder: 'RUSLAN BIN MD ISA', teacherBil: 2, tier: 2 },
      { key: 'penyelaras', parentKey: 'pkp', title: 'PENYELARAS PPKI', holder: 'UMMU HABIBAH BINTI WAN ABDULLAH', teacherBil: 45, tier: 3 },
      { key: 'su_kur', parentKey: 'penyelaras', title: 'SETIAUSAHA KURIKULUM PPKI & PPI/RPI', holder: 'MISMAH BINTI SALMAN', teacherBil: 15, tier: 4 },
      { key: 'su_hem', parentKey: 'penyelaras', title: 'SETIAUSAHA HEM & KOKURIKULUM PPKI', holder: 'SITI AISHAH BINTI MOHD SALIM', teacherBil: 41, tier: 4 },
      { key: 'kaunseling', parentKey: 'penyelaras', title: 'GURU BIMBINGAN & KAUNSELING', holder: 'ZATI IWANI BINTI MOHD JOHARI', teacherBil: 49, tier: 4 },
      { key: 'ppm', parentKey: 'penyelaras', title: 'PEMBANTU PENGURUSAN MURID (PPM)', holder: 'NUR DALILI FAKHIRA BINTI MOHD FAZIL', teacherBil: null, tier: 4 },
    ]);

    seedTree('PSS', 88, 82, 'Jawatankuasa Induk Pusat Sumber Sekolah & NILAM 2027', [
      { key: 'p', parentKey: null, title: 'PENGERUSI (PENGETUA)', holder: 'NORLEILA BINTI ISMAIL', teacherBil: 1, tier: 1 },
      { key: 'pkp', parentKey: 'p', title: 'TIMBALAN PENGERUSI (PK PENTADBIRAN)', holder: 'RUSLAN BIN MD ISA', teacherBil: 2, tier: 2 },
      { key: 'gpm', parentKey: 'pkp', title: 'GURU PERPUSTAKAAN & MEDIA (GPM) / PENYELARAS NILAM', holder: 'ROSILAWATI BINTI MD YUNUS', teacherBil: 37, tier: 3 },
      { key: 'su_nilam', parentKey: 'gpm', title: 'SETIAUSAHA NILAM', holder: 'SITI NOOR AZARIYAH BINTI MOHAMAD ZIN', teacherBil: 42, tier: 4 },
      { key: 'bilik_khas', parentKey: 'gpm', title: 'PENYELARAS BILIK KHAS & MAKMAL ICT', holder: 'NUR ATIQAH BINTI KHAILIZAN', teacherBil: 34, tier: 4 },
    ]);

    // 9. Letter Templates
    const insertTemplate = db.prepare(
      `INSERT OR IGNORE INTO letter_templates (id, name, code, subject_template, body_template, footer_note, signatory_name, signatory_title, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );
    for (const tpl of DEFAULT_LETTER_TEMPLATES) {
      insertTemplate.run(
        uid(),
        tpl.name,
        tpl.code,
        tpl.subjectTemplate,
        tpl.bodyTemplate,
        tpl.footerNote,
        tpl.signatoryName,
        tpl.signatoryTitle
      );
    }

    // 10. Verification Queue (Genuine Source Discrepancies)
    const insertApproval = db.prepare(
      `INSERT INTO admin_approvals (id, entity_type, entity_id, record_name, role_or_category, source_label, source_page_pdf, source_page_printed, pdf_value, word_or_alt_value, discrepancy_reason, status)
       VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const d of CANONICAL_DISCREPANCIES) {
      insertApproval.run(
        uid(),
        d.entityType,
        d.recordName,
        d.roleOrCategory,
        d.sourceLabel,
        d.pagePdf,
        d.pagePrinted,
        d.pdfValue,
        d.wordOrAltValue,
        d.discrepancyReason,
        d.status
      );
    }

    // 11. Initial Audit Log Entry
    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, target_type, target_id, details)
       VALUES (?, NULL, 'SISTEM PENGINJESTAN KANONIK', 'SYSTEM', 'INITIAL_CANONICAL_INGESTION', 'manual_documents', ?, ?)`
    ).run(
      uid(),
      canonicalDocId,
      JSON.stringify({
        totalPagesPdf: pages.length,
        teachersCount: CANONICAL_TEACHERS.length,
        staffCount: CANONICAL_STAFF.length + 1,
        committeesCount: committees.length,
        eventsCount: CANONICAL_EVENTS.length + dailyTakwim.length,
        flaggedDiscrepancies: CANONICAL_DISCREPANCIES.length,
      })
    );
  });

  tx();
}

type ChunkContentType =
  | 'PARAGRAPH'
  | 'TABLE'
  | 'LIST'
  | 'ORGANIZATION_CHART'
  | 'STATISTICS'
  | 'POLICY'
  | 'CALENDAR'
  | 'COMMITTEE'
  | 'HEADER';

interface StructuredChunkUnit {
  sectionTitle: string;
  subsectionTitle: string | null;
  contentType: ChunkContentType;
  tableId: string | null;
  sourceText: string;
  formattedContent: string;
}

function splitLinesPreservingStructure(text: string, maxChars: number): string[] {
  const lines = text.split('\n');
  const blocks: string[] = [];
  let current: string[] = [];
  let currentLen = 0;

  for (const line of lines) {
    const addLen = line.length + 1;
    if (current.length > 0 && currentLen + addLen > maxChars) {
      blocks.push(current.join('\n').trim());
      // Keep 2 lines overlap only if narrative, never mid-line
      const overlap = current.slice(-2);
      current = [...overlap, line];
      currentLen = current.join('\n').length;
    } else {
      current.push(line);
      currentLen += addLen;
    }
  }
  if (current.length > 0) {
    const tail = current.join('\n').trim();
    if (tail) blocks.push(tail);
  }
  return blocks;
}

function buildStructuredChunksForSection(sec: {
  id: string;
  category_code: string;
  category_title: string;
  section_title: string;
  content_verbatim: string;
  page_pdf_start: number;
  page_printed_start: number | null;
}): StructuredChunkUnit[] {
  const text = (sec.content_verbatim || '').trim();
  const pPdf = sec.page_pdf_start;
  const pPrinted = sec.page_printed_start;

  // Special atomic splitting for PDF p.24 (Printed p.18): Profil Sekolah & Statistik Staf / Murid
  if (pPdf === 24 && text.includes('STATISTIK STAF:')) {
    const idxStaf = text.indexOf('STATISTIK STAF:');
    const idxMurid = text.indexOf('STATISTIK KELAS DAN MURID:');
    const units: StructuredChunkUnit[] = [];

    const basicPart = text.slice(0, idxStaf).trim();
    if (basicPart) {
      units.push({
        sectionTitle: 'Profil Sekolah – Maklumat Asas Sekolah',
        subsectionTitle: 'Maklumat Am & Pentadbiran',
        contentType: 'LIST',
        tableId: null,
        sourceText: basicPart,
        formattedContent: `[A. Maklumat Sekolah | Profil Sekolah – Maklumat Asas Sekolah | PDF m/s 24 | Bercetak m/s ${pPrinted ?? 18}]\n${basicPart}`,
      });
    }

    const stafPart = (idxMurid > idxStaf ? text.slice(idxStaf, idxMurid) : text.slice(idxStaf)).trim();
    if (stafPart) {
      units.push({
        sectionTitle: 'Profil Sekolah – Statistik Staf',
        subsectionTitle: 'Jadual Statistik Staf (Guru Mengikut Kaum & Jantina serta AKP)',
        contentType: 'STATISTICS',
        tableId: 'TBL_PROFIL_STATISTIK_STAF_P24',
        sourceText: stafPart,
        formattedContent: `[A. Maklumat Sekolah | Profil Sekolah – Statistik Staf | Jadual Statistik Staf | PDF m/s 24 | Bercetak m/s ${pPrinted ?? 18}]\n${stafPart}`,
      });
    }

    if (idxMurid >= 0) {
      const muridPart = text.slice(idxMurid).trim();
      if (muridPart) {
        units.push({
          sectionTitle: 'Profil Sekolah – Statistik Kelas dan Murid',
          subsectionTitle: 'Jadual Statistik Kelas dan Murid',
          contentType: 'STATISTICS',
          tableId: 'TBL_PROFIL_STATISTIK_MURID_P24',
          sourceText: muridPart,
          formattedContent: `[A. Maklumat Sekolah | Profil Sekolah – Statistik Kelas dan Murid | PDF m/s 24 | Bercetak m/s ${pPrinted ?? 18}]\n${muridPart}`,
        });
      }
    }
    return units;
  }

  // Classify structure type using Bahagian 4 taxonomy
  let contentType: ChunkContentType = 'PARAGRAPH';
  let subsectionTitle: string | null = null;
  const hasTableSignals =
    /\b(BIL\.?|NAMA|JAWATAN|GRED|TARIKH|HARI|STATISTIK|TOV|KPI|TINDAKAN|OPSYEN)\b/i.test(text) &&
    text.split('\n').length >= 4;

  if (text.length < 90 || text.startsWith('[Halaman PDF')) {
    contentType = 'HEADER';
  } else if (sec.category_code === 'C' || /\bCARTA ORGANISASI\b/i.test(sec.section_title)) {
    contentType = 'ORGANIZATION_CHART';
    subsectionTitle = 'Struktur Carta Organisasi';
  } else if (sec.category_code === 'I' || /\b(TAKWIM|HARI KELEPASAN|CUTI PERAYAAN|PERINCIAN PERSEKOLAHAN)\b/i.test(sec.section_title)) {
    contentType = 'CALENDAR';
    subsectionTitle = 'Takwim & Kalendar Sekolah 2027';
  } else if (/\b(DASAR|KETETAPAN|ETIKA KERJA|MISI|VISI|PIAGAM|KPI|WAKTU PERSEKOLAHAN|PERATURAN|PELUPUSAN)\b/i.test(`${sec.section_title} ${text.slice(0, 180)}`)) {
    contentType = 'POLICY';
    subsectionTitle = 'Dasar & Ketetapan Sekolah';
  } else if (/\b(JAWATANKUASA|PANITIA)\b/i.test(sec.section_title)) {
    contentType = 'COMMITTEE';
    subsectionTitle = /\bSENARAI TUGAS\b/i.test(text) ? 'Jawatankuasa & Senarai Tugas' : 'Keahlian Jawatankuasa';
  } else if (hasTableSignals) {
    contentType = 'TABLE';
    subsectionTitle = 'Jadual Berstruktur';
  } else if (/^\s*1\.\s+/m.test(text) || /\bSENARAI TUGAS\b/i.test(text)) {
    contentType = 'LIST';
    subsectionTitle = 'Senarai Perincian / Tugas';
  }

  // Keep tables & committees intact up to 1650 chars so logical rows are never split unnecessarily
  const maxChunkLen = ['TABLE', 'COMMITTEE', 'STATISTICS', 'CALENDAR'].includes(contentType) ? 1650 : 1200;
  const pieces = text.length <= maxChunkLen ? [text] : splitLinesPreservingStructure(text, maxChunkLen);

  return pieces.map((piece, idx) => {
    const tableId =
      ['TABLE', 'STATISTICS', 'CALENDAR', 'COMMITTEE'].includes(contentType) ? `TBL_P${pPdf}_${idx + 1}` : null;
    return {
      sectionTitle: sec.section_title,
      subsectionTitle,
      contentType,
      tableId,
      sourceText: piece,
      formattedContent: `[${sec.category_title} | ${sec.section_title} | Jenis: ${contentType} | PDF m/s ${pPdf} | Bercetak m/s ${pPrinted ?? '-'}]\n${piece}`,
    };
  });
}

function ensurePhase3StatisticsAndChunksV4(): void {
  const db = getDb();
  const hasV41 = db
    .prepare(`SELECT 1 FROM audit_logs WHERE action = 'TANYA_MANUAL_2_1_STATS_CHUNKS_V4_1' LIMIT 1`)
    .get();
  if (hasV41) return;

  const canonicalDoc = db
    .prepare(`SELECT id, file_name FROM manual_documents WHERE role_type = 'CANONICAL' LIMIT 1`)
    .get() as { id: string; file_name: string } | undefined;
  const docId = canonicalDoc?.id || uid();
  const docName = canonicalDoc?.file_name || 'MANUAL PENGURUSAN SMKTH 2027.pdf';

  const tx = db.transaction(() => {
    // 1. Seed structured school_statistics (preserving verbatim PDF p.24 / Printed p.21 values without auto-correcting)
    const st = SCHOOL_PROFILE.statistikStaf;
    const genderSum = st.guruLelaki + st.guruPerempuan; // 13 + 39 = 52
    const computedTotal = st.guruJumlahTercatat + st.akp; // 51 + 10 = 61
    const fieldMetadata = {
      male_teachers: { label: 'Guru Lelaki', value: st.guruLelaki, status: 'Disahkan', conflict: false },
      female_teachers: { label: 'Guru Perempuan', value: st.guruPerempuan, status: 'Disahkan', conflict: false },
      reported_total_teachers: {
        label: 'Jumlah Guru Mengikut Kaum (Tercatat)',
        value: st.guruJumlahTercatat,
        status: 'Perlu semakan',
        conflict: true,
        conflictType: 'AGGREGATE_CONFLICT',
      },
      gender_sum_teachers: {
        label: 'Jumlah Pecahan Jantina (13L + 39P)',
        value: genderSum,
        status: 'Perlu semakan',
        conflict: true,
        conflictType: 'AGGREGATE_CONFLICT',
      },
      akp_count: { label: 'Jumlah AKP', value: st.akp, status: 'Disahkan', conflict: false },
      reported_grand_total: {
        label: 'Jumlah Keseluruhan Tercatat',
        value: st.jumlahKeseluruhanTercatat,
        status: 'Perlu semakan',
        conflict: true,
        conflictType: 'AGGREGATE_CONFLICT',
      },
      computed_teacher_plus_akp: {
        label: 'Jumlah Guru (51) + AKP (10)',
        value: computedTotal,
        status: 'Perlu semakan',
        conflict: true,
        conflictType: 'AGGREGATE_CONFLICT',
      },
    };

    const conflictNotes =
      'Terdapat percanggahan jumlah agregat pada jadual Profil Sekolah – Statistik Staf (PDF m/s 24, halaman bercetak 18): ' +
      'jumlah guru mengikut kaum dicatatkan sebagai 51 orang (Melayu 48 + Cina 2 + India 1), manakala pecahan jantina ialah 13 guru lelaki + 39 guru perempuan = 52 orang. ' +
      'Selain itu, 51 guru + 10 AKP ialah 61 orang, berbeza daripada jumlah keseluruhan yang dicatatkan iaitu 62 orang. Pengesahan pentadbir diperlukan.';

    db.prepare(
      `INSERT INTO school_statistics (
        id, school_name, school_code, year, stat_group,
        male_teachers, female_teachers, reported_total_teachers, gender_sum_teachers,
        malay_teachers, chinese_teachers, indian_teachers, other_teachers,
        akp_count, akp_male, akp_female, ppm_ppki_count,
        reported_grand_total, computed_teacher_plus_akp,
        aggregate_conflict_teachers, aggregate_conflict_total,
        conflict_category, conflict_notes, field_metadata,
        source_document_id, source_document_name, source_section,
        page_number, printed_page_number, verification_status
      ) VALUES (?, ?, ?, 2027, 'STATISTIK_STAF', ?, ?, ?, ?, ?, ?, ?, 0, ?, 5, 5, 1, ?, ?, 1, 1, 'AGGREGATE_CONFLICT', ?, ?, ?, ?, ?, 24, 18, 'Perlu semakan')
      ON CONFLICT(school_code, year, stat_group) DO UPDATE SET
        male_teachers = excluded.male_teachers,
        female_teachers = excluded.female_teachers,
        reported_total_teachers = excluded.reported_total_teachers,
        gender_sum_teachers = excluded.gender_sum_teachers,
        akp_count = excluded.akp_count,
        reported_grand_total = excluded.reported_grand_total,
        computed_teacher_plus_akp = excluded.computed_teacher_plus_akp,
        conflict_notes = excluded.conflict_notes,
        field_metadata = excluded.field_metadata,
        printed_page_number = 18,
        updated_at = datetime('now')`
    ).run(
      uid(),
      SCHOOL_PROFILE.namaSekolah,
      SCHOOL_PROFILE.kodSekolah,
      st.guruLelaki,
      st.guruPerempuan,
      st.guruJumlahTercatat,
      genderSum,
      st.melayu,
      st.cina,
      st.india,
      st.akp,
      st.jumlahKeseluruhanTercatat,
      computedTotal,
      conflictNotes,
      JSON.stringify(fieldMetadata),
      docId,
      docName,
      'Profil Sekolah – Statistik Staf'
    );

    // 2. Seed 3-Category Source Conflicts Engine (FIELD_CONFLICT, AGGREGATE_CONFLICT, SOURCE_CONFLICT)
    const existingConflictsCount = (db.prepare(`SELECT COUNT(*) as c FROM source_conflicts`).get() as { c: number }).c;
    if (existingConflictsCount === 0) {
      const insertConflict = db.prepare(
        `INSERT INTO source_conflicts (
          id, conflict_category, entity_type, field_name, record_title,
          primary_value, secondary_value, computed_value, summary_note,
          source_document_name, source_section, page_number, printed_page_number, verification_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      insertConflict.run(
        uid(),
        'AGGREGATE_CONFLICT',
        'school_statistics',
        'reported_total_teachers',
        'Jumlah Guru Mengikut Kaum (51) vs Pecahan Jantina (13L + 39P = 52)',
        '51 (Melayu 48 + Cina 2 + India 1)',
        '13 lelaki + 39 perempuan = 52',
        '52',
        'Nilai individu guru lelaki (13) dan guru perempuan (39) jelas tercatat, namun jumlah pecahan jantina (52) tidak sepadan dengan jumlah mengikut kaum (51).',
        docName,
        'Profil Sekolah – Statistik Staf',
        24,
        18,
        'PERLU PENGESAHAN'
      );

      insertConflict.run(
        uid(),
        'AGGREGATE_CONFLICT',
        'school_statistics',
        'reported_grand_total',
        'Jumlah Keseluruhan Staf Tercatat (62) vs 51 Guru + 10 AKP (61)',
        '62',
        '51 guru + 10 AKP',
        '61',
        '51 guru + 10 AKP menghasilkan 61 orang, sedangkan jumlah keseluruhan yang dicatatkan dalam jadual ialah 62 orang.',
        docName,
        'Profil Sekolah – Statistik Staf',
        24,
        18,
        'PERLU PENGESAHAN'
      );

      const approvals = db
        .prepare(`SELECT * FROM admin_approvals WHERE entity_type != 'school_stats'`)
        .all() as Array<Record<string, any>>;
      for (const ap of approvals) {
        const isSourceConflict = Boolean(ap.word_or_alt_value && String(ap.word_or_alt_value).includes('Word'));
        insertConflict.run(
          uid(),
          isSourceConflict ? 'SOURCE_CONFLICT' : 'FIELD_CONFLICT',
          String(ap.entity_type),
          null,
          String(ap.record_name),
          String(ap.pdf_value),
          ap.word_or_alt_value ? String(ap.word_or_alt_value) : null,
          null,
          String(ap.discrepancy_reason || 'Perlu semakan pentadbir.'),
          docName,
          String(ap.role_or_category),
          ap.source_page_pdf ? Number(ap.source_page_pdf) : null,
          ap.source_page_printed ? Number(ap.source_page_printed) : null,
          String(ap.status || 'PERLU PENGESAHAN')
        );
      }
    }

    // 3. Rebuild document_chunks with structure-aware boundaries & rich metadata
    const sections = db
      .prepare(
        `SELECT id, category_code, category_title, section_title, content_verbatim, page_pdf_start, page_printed_start, verification_status
         FROM manual_sections
         ORDER BY page_pdf_start ASC`
      )
      .all() as Array<{
      id: string;
      category_code: string;
      category_title: string;
      section_title: string;
      content_verbatim: string;
      page_pdf_start: number;
      page_printed_start: number | null;
      verification_status: string;
    }>;

    db.exec(`DELETE FROM document_chunks;`);

    const insertChunk = db.prepare(
      `INSERT INTO document_chunks (
        id, source_document_id, document_id, section_id, chunk_index,
        content, source_text, source_page_pdf, page_number,
        source_page_printed, printed_page_number,
        source_section, section_title, subsection_title,
        content_type, table_id, verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    let chunkIdx = 0;
    for (const sec of sections) {
      const structuredUnits = buildStructuredChunksForSection(sec);
      for (const unit of structuredUnits) {
        const verifStatus =
          unit.tableId === 'TBL_PROFIL_STATISTIK_STAF_P24' ? 'Perlu semakan' : sec.verification_status || 'Disahkan';
        insertChunk.run(
          uid(),
          docId,
          docId,
          sec.id,
          chunkIdx++,
          unit.formattedContent,
          unit.sourceText,
          sec.page_pdf_start,
          sec.page_pdf_start,
          sec.page_printed_start,
          sec.page_printed_start,
          unit.sectionTitle,
          unit.sectionTitle,
          unit.subsectionTitle,
          unit.contentType,
          unit.tableId,
          verifStatus
        );
      }
    }

    // Ensure manual_sections on PDF p.24 also carries accurate section context without overwriting raw content_verbatim
    db.prepare(
      `UPDATE manual_sections
       SET source_section = 'Profil Sekolah – Statistik Staf & Maklumat Sekolah',
           updated_at = datetime('now')
       WHERE page_pdf_start = 24`
    ).run();

    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, target_type, target_id, details)
       VALUES (?, NULL, 'SISTEM TANYA MANUAL 2.1', 'SYSTEM', 'TANYA_MANUAL_2_1_STATS_CHUNKS_V4_1', 'document_chunks', ?, ?)`
    ).run(
      uid(),
      docId,
      JSON.stringify({
        structuredChunks: chunkIdx,
        statisticsSeeded: true,
        conflictsSeeded: true,
      })
    );
  });

  tx();
}

// Deterministic 128-dim Semantic Hash Vector over words, morphological roots, bigrams, and char trigrams
const VECTOR_DIM = 128;

function fnv1aHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function computeSemanticVector(rawText: string): number[] {
  const vec = new Array<number>(VECTOR_DIM).fill(0);
  const cleaned = rawText
    .toLowerCase()
    .replace(/[^a-z0-9\s\u00c0-\u024f]/gi, ' ')
    .trim();
  if (!cleaned) return vec;

  const words = cleaned.split(/\s+/).filter((w) => w.length >= 2);
  const addFeature = (feat: string, weight: number) => {
    const h = fnv1aHash(feat);
    const idx = h % VECTOR_DIM;
    const sign = (h & 1) === 0 ? 1 : -1;
    vec[idx] += sign * weight;
  };

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    addFeature(`w:${w}`, 2.2);
    // Morphological stem approximation for Malay prefixes/suffixes (meng-, peng-, ber-, -an, -kan)
    const stem = w.replace(/^(meng|meny|mem|men|peng|peny|pem|pen|ber|ter|per|ke|di)/, '').replace(/(kan|an|i|nya)$/, '');
    if (stem.length >= 3 && stem !== w) {
      addFeature(`s:${stem}`, 1.6);
    }
    // Expand domain synonyms directly into semantic vector space
    const aliases = SCHOOL_ACRONYM_MAP[w];
    if (aliases) {
      for (const a of aliases) {
        for (const aw of a.split(/\s+/)) addFeature(`w:${aw}`, 1.5);
      }
    }
    if (i + 1 < words.length) {
      addFeature(`b:${w}_${words[i + 1]}`, 2.0);
    }
    if (w.length >= 4) {
      for (let j = 0; j <= w.length - 3; j++) {
        addFeature(`c:${w.slice(j, j + 3)}`, 0.45);
      }
    }
  }

  let norm = 0;
  for (let i = 0; i < VECTOR_DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < VECTOR_DIM; i++) {
      vec[i] = Math.round((vec[i] / norm) * 10000) / 10000;
    }
  }
  return vec;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) dot += a[i] * b[i];
  return dot;
}

function ensureTanyaManual21HybridIndexV5(): void {
  const db = getDb();
  const hasV5 = db
    .prepare(`SELECT 1 FROM audit_logs WHERE action = 'TANYA_MANUAL_2_1_HYBRID_FTS_VECTOR_V5' LIMIT 1`)
    .get();
  if (hasV5) return;

  const canonicalDoc = db
    .prepare(`SELECT id, title, file_name FROM manual_documents WHERE role_type = 'CANONICAL' LIMIT 1`)
    .get() as { id: string; title: string; file_name: string } | undefined;
  const docId = canonicalDoc?.id || uid();
  const docTitle = canonicalDoc?.title || 'BUKU MANUAL PENGURUSAN SMK TERIANG HILIR 2027';
  const docName = canonicalDoc?.file_name || 'MANUAL PENGURUSAN SMKTH 2027.pdf';

  const tx = db.transaction(() => {
    // 1. Rebuild structured chunks with Bahagian 4 metadata (document_title, document_version, rich content_type, embeddings)
    const sections = db
      .prepare(
        `SELECT id, category_code, category_title, section_title, content_verbatim, page_pdf_start, page_printed_start, verification_status
         FROM manual_sections
         ORDER BY page_pdf_start ASC`
      )
      .all() as Array<{
      id: string;
      category_code: string;
      category_title: string;
      section_title: string;
      content_verbatim: string;
      page_pdf_start: number;
      page_printed_start: number | null;
      verification_status: string;
    }>;

    db.exec(`DELETE FROM document_chunks;`);
    try {
      db.exec(`DELETE FROM document_chunks_fts;`);
    } catch {
      // ignore if FTS5 unavailable
    }

    const insertChunk = db.prepare(
      `INSERT INTO document_chunks (
        id, source_document_id, document_id, document_title, document_version,
        section_id, chunk_index, content, source_text, embedding,
        source_page_pdf, page_number, source_page_printed, printed_page_number,
        source_section, section_title, subsection_title,
        content_type, table_id, verification_status
      ) VALUES (?, ?, ?, ?, '2027.V4.1', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    let insertFts: Database.Statement | null = null;
    try {
      insertFts = db.prepare(
        `INSERT INTO document_chunks_fts (chunk_id, section_title, subsection_title, source_text, content, content_type)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
    } catch {
      insertFts = null;
    }

    let chunkIdx = 0;
    for (const sec of sections) {
      const units = buildStructuredChunksForSection(sec);
      for (const unit of units) {
        const chunkId = uid();
        const verifStatus =
          unit.tableId === 'TBL_PROFIL_STATISTIK_STAF_P24' ? 'Perlu semakan' : sec.verification_status || 'Disahkan';
        const embVec = computeSemanticVector(`${unit.sectionTitle} ${unit.subsectionTitle || ''} ${unit.sourceText}`);
        insertChunk.run(
          chunkId,
          docId,
          docId,
          docTitle,
          sec.id,
          chunkIdx++,
          unit.formattedContent,
          unit.sourceText,
          JSON.stringify(embVec),
          sec.page_pdf_start,
          sec.page_pdf_start,
          sec.page_printed_start,
          sec.page_printed_start,
          unit.sectionTitle,
          unit.sectionTitle,
          unit.subsectionTitle,
          unit.contentType,
          unit.tableId,
          verifStatus
        );
        if (insertFts) {
          insertFts.run(
            chunkId,
            unit.sectionTitle,
            unit.subsectionTitle || '',
            unit.sourceText,
            unit.formattedContent,
            unit.contentType
          );
        }
      }
    }

    // 2. Ensure all 5 Conflict Categories (FIELD_CONFLICT, AGGREGATE_CONFLICT, SOURCE_CONFLICT, VERSION_CONFLICT, UNVERIFIED_DATA) are populated in source_conflicts
    db.exec(`DELETE FROM source_conflicts WHERE conflict_category IN ('VERSION_CONFLICT', 'UNVERIFIED_DATA');`);
    const insertConflict = db.prepare(
      `INSERT INTO source_conflicts (
        id, conflict_category, entity_type, field_name, record_title,
        primary_value, secondary_value, computed_value, summary_note,
        source_document_name, source_section, page_number, printed_page_number, verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Reclassify year 2026 Takwim anomaly as VERSION_CONFLICT and blank/placeholder items as UNVERIFIED_DATA cleanly
    insertConflict.run(
      uid(),
      'VERSION_CONFLICT',
      'takwim_conflict',
      'date_title',
      'Perbezaan Tarikh Kejohanan Olahraga (31 Mac vs 3 Apr 2027)',
      '31 Mac 2027 (Takwim p.259)',
      '03 April 2027 (Lampiran 1 Kokurikulum p.194)',
      null,
      'Rujukan 3.3.2.2 telah dibetulkan kepada 2027 SMK Teriang Hilir dalam V4.1. Baki semakan tarikh: Kejohanan Olahraga (31 Mac vs 3 Apr 2027).',
      docName,
      'Takwim & Kokurikulum 2027',
      259,
      250,
      'PERLU PENGESAHAN'
    );

    const unverifiedItems: Array<{
      entityType: string;
      field: string;
      title: string;
      primary: string;
      note: string;
      pagePdf: number;
      pagePrinted: number;
      section: string;
    }> = [
      {
        entityType: 'graphic_header',
        field: 'image_header_year',
        title: 'Kepala Grafik Borang Kokurikulum Tertera "UNIT KOKURIKULUM 2026" (MS 188–192)',
        primary: 'UNIT KOKURIKULUM 2026 (sepatutnya 2027)',
        note: 'Imej kepala borang Kokurikulum pada MS 188–192 (PDF p.197–201) masih memaparkan tahun 2026 dan sepatutnya 2027.',
        pagePdf: 197,
        pagePrinted: 188,
        section: 'Lampiran 2 Borang Kokurikulum',
      },
      {
        entityType: 'committee_member',
        field: 'holder_name',
        title: 'Mr. X (Pemegang Jawatan Belum Dinamakan)',
        primary: 'Mr. X',
        note: 'Nama pemegang jawatan bagi Sepak Takraw & Pasukan Elit belum dinamakan dalam cetakan asal manual V4.1 (PDF m/s 167, 174).',
        pagePdf: 167,
        pagePrinted: 158,
        section: 'Jawatankuasa Kokurikulum 2027',
      },
      {
        entityType: 'blank_table',
        field: 'guru_kelas',
        title: 'Senarai Guru Kelas 2027 (Kekosongan Guru Kedua 4 Pintar & 5 Pintar)',
        primary: 'Kekosongan Guru Kedua & variasi ejaan SAPIN',
        note: 'Terdapat kekosongan guru kelas kedua (4 Pintar & 5 Pintar) serta variasi ejaan SAPIN dalam jadual Guru Kelas (PDF m/s 239).',
        pagePdf: 239,
        pagePrinted: 230,
        section: 'Senarai Guru Kelas 2027',
      },
      {
        entityType: 'blank_committee',
        field: 'ajk',
        title: '2.6.3 Jawatankuasa Kelab Guru dan Kakitangan 2027',
        primary: 'Variasi ejaan Nor Azian bin Maaleh',
        note: 'Senarai AJK Kelab Guru V4.1 mengandungi variasi ejaan nama Nor Azian bin Maaleh (PDF m/s 63).',
        pagePdf: 63,
        pagePrinted: 57,
        section: '2.6.3 Kelab Guru dan Kakitangan',
      },
    ];
    for (const u of unverifiedItems) {
      insertConflict.run(
        uid(),
        'UNVERIFIED_DATA',
        u.entityType,
        u.field,
        u.title,
        u.primary,
        null,
        null,
        u.note,
        docName,
        u.section,
        u.pagePdf,
        u.pagePrinted,
        'PERLU PENGESAHAN'
      );
    }

    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, target_type, target_id, details)
       VALUES (?, NULL, 'SISTEM TANYA MANUAL 2.1', 'SYSTEM', 'TANYA_MANUAL_2_1_HYBRID_FTS_VECTOR_V5', 'document_chunks', ?, ?)`
    ).run(
      uid(),
      docId,
      JSON.stringify({
        chunksIndexed: chunkIdx,
        vectorsPopulated: chunkIdx,
        fts5Enabled: Boolean(insertFts),
        conflictCategories: ['FIELD_CONFLICT', 'AGGREGATE_CONFLICT', 'SOURCE_CONFLICT', 'VERSION_CONFLICT', 'UNVERIFIED_DATA'],
      })
    );
  });

  tx();
}

export interface SchoolStatisticsRecord {
  id: string;
  school_name: string;
  school_code: string;
  year: number;
  stat_group: string;
  male_teachers: number;
  female_teachers: number;
  reported_total_teachers: number;
  gender_sum_teachers: number;
  malay_teachers: number;
  chinese_teachers: number;
  indian_teachers: number;
  other_teachers: number;
  akp_count: number;
  akp_male: number;
  akp_female: number;
  ppm_ppki_count: number;
  reported_grand_total: number;
  computed_teacher_plus_akp: number;
  aggregate_conflict_teachers: number;
  aggregate_conflict_total: number;
  conflict_category: string;
  conflict_notes: string | null;
  field_metadata: string;
  source_document_id: string | null;
  source_document_name: string;
  source_section: string;
  page_number: number;
  printed_page_number: number | null;
  verification_status: string;
}

export function getSchoolStatisticsRecord(): SchoolStatisticsRecord | null {
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM school_statistics WHERE stat_group = 'STATISTIK_STAF' LIMIT 1`)
    .get() as SchoolStatisticsRecord | undefined;
  return row || null;
}

export interface SourceConflictRecord {
  id: string;
  conflict_category: 'FIELD_CONFLICT' | 'AGGREGATE_CONFLICT' | 'SOURCE_CONFLICT' | 'VERSION_CONFLICT' | 'UNVERIFIED_DATA';
  entity_type: string;
  field_name: string | null;
  record_title: string;
  primary_value: string;
  secondary_value: string | null;
  computed_value: string | null;
  summary_note: string;
  source_document_name: string;
  source_section: string;
  page_number: number | null;
  printed_page_number: number | null;
  verification_status: string;
}

export function getSourceConflicts(category?: SourceConflictRecord['conflict_category']): SourceConflictRecord[] {
  const db = getDb();
  if (category) {
    return db
      .prepare(`SELECT * FROM source_conflicts WHERE conflict_category = ?`)
      .all(category) as SourceConflictRecord[];
  }
  return db.prepare(`SELECT * FROM source_conflicts`).all() as SourceConflictRecord[];
}

export function getSchoolProfileData() {
  return SCHOOL_PROFILE;
}

export function getQueryCache<T = unknown>(cacheKey: string): T | null {
  const db = getDb();
  const row = db
    .prepare(`SELECT response_json, expires_at FROM query_cache WHERE cache_key = ? LIMIT 1`)
    .get(cacheKey) as { response_json: string; expires_at: string } | undefined;
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare(`DELETE FROM query_cache WHERE cache_key = ?`).run(cacheKey);
    return null;
  }
  db.prepare(`UPDATE query_cache SET hit_count = hit_count + 1 WHERE cache_key = ?`).run(cacheKey);
  try {
    return JSON.parse(row.response_json) as T;
  } catch {
    return null;
  }
}

export function setQueryCache(
  cacheKey: string,
  questionNormalized: string,
  categoryFilter: string,
  payload: unknown,
  ttlMinutes = 30
): void {
  const db = getDb();
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();
  db.prepare(
    `INSERT INTO query_cache (cache_key, question_normalized, category_filter, response_json, hit_count, expires_at)
     VALUES (?, ?, ?, ?, 1, ?)
     ON CONFLICT(cache_key) DO UPDATE SET
       response_json = excluded.response_json,
       expires_at = excluded.expires_at,
       hit_count = 1`
  ).run(cacheKey, questionNormalized.slice(0, 200), categoryFilter, JSON.stringify(payload), expiresAt);
}

const SEARCH_STOPWORDS = new Set([
  'siapa', 'siapakah', 'apa', 'apakah', 'bila', 'bilakah', 'mana', 'manakah',
  'bagaimana', 'bagaimanakah', 'kenapa', 'mengapa', 'berapa', 'berapakah', 'adakah',
  'yang', 'dan', 'atau', 'dengan', 'untuk', 'pada', 'dari', 'daripada',
  'dalam', 'oleh', 'bagi', 'tentang', 'mengenai', 'adalah', 'ialah', 'jumlah',
  'bilangan', 'bersamaan', 'sekolah', 'smk', 'teriang', 'hilir', 'smkth', 'tahun',
  'buku', 'manual', 'pengurusan', 'sesi', '2027', 'ini', 'itu', 'ada', 'tiada', 'boleh',
  'semua', 'senarai', 'senaraikan', 'nyatakan', 'terangkan', 'sebagai', 'beliau', 'dia',
]);

const SCHOOL_ACRONYM_MAP: Record<string, string[]> = {
  pkp: ['penolong kanan pentadbiran', 'pk pentadbiran'],
  pkhem: ['penolong kanan hal ehwal murid', 'pk hem'],
  pkkoko: ['penolong kanan kokurikulum', 'pk kokurikulum'],
  pkko: ['penolong kanan kokurikulum', 'pk kokurikulum'],
  hem: ['hal ehwal murid'],
  koko: ['kokurikulum'],
  gkmp: ['guru kanan mata pelajaran'],
  kp: ['ketua panitia'],
  su: ['setiausaha'],
  psu: ['penolong setiausaha'],
  ppki: ['pendidikan khas', 'program pendidikan khas integrasi'],
  pss: ['pusat sumber sekolah'],
  gpm: ['guru perpustakaan dan media'],
  ubk: ['bimbingan dan kaunseling'],
  spbt: ['skim pinjaman buku teks'],
  pai: ['pendidikan islam'],
  bm: ['bahasa melayu'],
  bi: ['bahasa inggeris'],
  bc: ['bahasa cina'],
  ba: ['bahasa arab'],
  mt: ['matematik'],
  sn: ['sains'],
  rbt: ['reka bentuk dan teknologi'],
  ask: ['asas sains komputer'],
  psv: ['pendidikan seni visual'],
  pjk: ['pendidikan jasmani dan kesihatan'],
  pbd: ['pentaksiran bilik darjah'],
  pbs: ['pentaksiran berasaskan sekolah'],
  uasa: ['ujian akhir sesi akademik'],
  akp: ['anggota kumpulan pelaksana'],
  ppm: ['pembantu pengurusan murid'],
  ict: ['makmal komputer', 'teknologi maklumat'],
};

const CATEGORY_SECTION_CODES: Record<string, string[]> = {
  ORGANISASI: ['C', 'D', 'A'],
  KURIKULUM: ['E'],
  KOKURIKULUM: ['F'],
  HEM: ['G'],
  PENDIDIKAN_KHAS: ['H'],
  TAKWIM: ['I'],
  GURU_STAF: ['B'],
  JAWATANKUASA: ['D', 'E', 'F', 'G', 'H'],
};

export interface HybridSearchOptions {
  limit?: number;
  categoryFilter?: string;
  documentId?: string;
  sectionFilter?: string;
  pagePdf?: number;
  pagePrinted?: number;
  documentVersion?: string;
  verificationStatus?: string;
  contentTypes?: ChunkContentType[];
  minScoreThreshold?: number;
}

export interface HybridChunkHit {
  id: string;
  section_id: string;
  content: string;
  source_text: string | null;
  document_id: string | null;
  document_title: string | null;
  document_version: string | null;
  source_page_pdf: number;
  source_page_printed: number | null;
  source_section: string;
  section_title: string | null;
  subsection_title: string | null;
  content_type: string | null;
  table_id: string | null;
  verification_status: string;
  category_code: string | null;
  score: number;
  exactScore: number;
  ftsScore: number;
  vectorScore: number;
  metadataScore: number;
  matchedDistinct: number;
}

export function hybridSearchManualChunks(query: string, opts: HybridSearchOptions = {}): HybridChunkHit[] {
  const db = getDb();
  const limit = opts.limit ?? 8;
  const minThreshold = opts.minScoreThreshold ?? 3.2;

  const rawTerms = query
    .toLowerCase()
    .replace(/[^a-z0-9@\s\u00c0-\u024f]/gi, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const distinctiveTerms = Array.from(
    new Set(rawTerms.filter((t) => !SEARCH_STOPWORDS.has(t) && t.length >= 2))
  );

  const expandedAliases: string[] = [];
  for (const term of distinctiveTerms) {
    const mapped = SCHOOL_ACRONYM_MAP[term];
    if (mapped) expandedAliases.push(...mapped);
  }

  const searchTerms = distinctiveTerms.length > 0 ? distinctiveTerms : rawTerms;
  if (searchTerms.length === 0) return [];

  // A. FTS5 Full-Text Search candidate scores
  const ftsScoreMap = new Map<string, number>();
  try {
    const ftsTokens = Array.from(
      new Set([...searchTerms, ...expandedAliases.flatMap((a) => a.split(/\s+/))])
    )
      .map((t) => t.replace(/[^a-z0-9\u00c0-\u024f]/gi, ''))
      .filter((t) => t.length >= 2)
      .slice(0, 10);
    if (ftsTokens.length > 0) {
      const ftsExpr = ftsTokens.map((t) => `"${t}"`).join(' OR ');
      const ftsRows = db
        .prepare(
          `SELECT chunk_id, bm25(document_chunks_fts) as rank
           FROM document_chunks_fts
           WHERE document_chunks_fts MATCH ?
           ORDER BY rank ASC
           LIMIT 50`
        )
        .all(ftsExpr) as Array<{ chunk_id: string; rank: number }>;
      for (const fr of ftsRows) {
        // bm25 in SQLite is negative (more negative = better match)
        const normalized = Math.min(8, Math.max(0.5, -fr.rank * 0.9));
        ftsScoreMap.set(fr.chunk_id, normalized);
      }
    }
  } catch {
    // Graceful fallback if FTS5 query syntax encounters special chars or unavailable
  }

  // B. Metadata filtering SQL
  const filterCodes =
    opts.categoryFilter && opts.categoryFilter !== 'SEMUA'
      ? CATEGORY_SECTION_CODES[opts.categoryFilter] || null
      : null;

  const whereClauses: string[] = [];
  const params: unknown[] = [];

  if (filterCodes && filterCodes.length > 0) {
    const ph = filterCodes.map(() => '?').join(',');
    whereClauses.push(`ms.category_code IN (${ph})`);
    params.push(...filterCodes);
  }
  if (opts.documentId) {
    whereClauses.push(`dc.document_id = ?`);
    params.push(opts.documentId);
  }
  if (opts.documentVersion) {
    whereClauses.push(`dc.document_version = ?`);
    params.push(opts.documentVersion);
  }
  if (opts.pagePdf) {
    whereClauses.push(`dc.source_page_pdf = ?`);
    params.push(opts.pagePdf);
  }
  if (opts.pagePrinted) {
    whereClauses.push(`dc.source_page_printed = ?`);
    params.push(opts.pagePrinted);
  }
  if (opts.verificationStatus) {
    whereClauses.push(`dc.verification_status = ?`);
    params.push(opts.verificationStatus);
  }
  if (opts.contentTypes && opts.contentTypes.length > 0) {
    const ph = opts.contentTypes.map(() => '?').join(',');
    whereClauses.push(`dc.content_type IN (${ph})`);
    params.push(...opts.contentTypes);
  }
  if (opts.sectionFilter) {
    whereClauses.push(`LOWER(COALESCE(dc.section_title, dc.source_section)) LIKE ?`);
    params.push(`%${opts.sectionFilter.toLowerCase()}%`);
  }

  const sql = `
    SELECT dc.id, dc.section_id, dc.content, dc.source_text, dc.embedding,
           dc.document_id, dc.document_title, dc.document_version,
           dc.source_page_pdf, dc.source_page_printed,
           dc.source_section, dc.section_title, dc.subsection_title, dc.content_type, dc.table_id,
           dc.verification_status, ms.category_code
    FROM document_chunks dc
    LEFT JOIN manual_sections ms ON ms.id = dc.section_id
    ${whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : ''}
  `;

  const allChunks = db.prepare(sql).all(...params) as Array<{
    id: string;
    section_id: string;
    content: string;
    source_text: string | null;
    embedding: string | null;
    document_id: string | null;
    document_title: string | null;
    document_version: string | null;
    source_page_pdf: number;
    source_page_printed: number | null;
    source_section: string;
    section_title: string | null;
    subsection_title: string | null;
    content_type: string | null;
    table_id: string | null;
    verification_status: string;
    category_code: string | null;
  }>;

  const queryVec = computeSemanticVector(`${query} ${expandedAliases.join(' ')}`);
  const minDistinctRequired = distinctiveTerms.filter((t) => t.length >= 3).length >= 3 ? 2 : 1;

  const scored: HybridChunkHit[] = allChunks
    .map((c) => {
      const hay = (c.source_text || c.content).toLowerCase();
      const titleHay = `${c.section_title || c.source_section} ${c.subsection_title || ''}`.toLowerCase();

      // 1. Exact Match Score
      let exactScore = 0;
      let matchedDistinct = 0;
      for (const term of searchTerms) {
        if (hay.includes(term) || titleHay.includes(term)) {
          matchedDistinct++;
          exactScore += term.length >= 5 ? 3.5 : 1.8;
          if (titleHay.includes(term)) exactScore += 2.5;
          const idx = hay.indexOf(term);
          if (idx >= 0 && hay.indexOf(term, idx + term.length) >= 0) exactScore += 1.0;
        }
      }
      for (const alias of expandedAliases) {
        if (hay.includes(alias) || titleHay.includes(alias)) {
          matchedDistinct++;
          exactScore += 4.5;
        }
      }
      const cleanQ = searchTerms.join(' ');
      if (cleanQ.length > 4 && hay.includes(cleanQ)) exactScore += 6.0;

      // 2. FTS5 Score
      const ftsScore = ftsScoreMap.get(c.id) || 0;

      // 3. Semantic Vector Cosine Similarity Score
      let vectorScore = 0;
      if (c.embedding) {
        try {
          const emb = JSON.parse(c.embedding) as number[];
          const sim = cosineSimilarity(queryVec, emb);
          if (sim >= 0.14) {
            vectorScore = Math.round(sim * 12 * 100) / 100;
          }
        } catch {
          vectorScore = 0;
        }
      }

      // 4. Metadata & Source Quality Bonus
      let metadataScore = 0;
      if (c.verification_status === 'Disahkan') metadataScore += 0.8;
      if (c.content_type === 'HEADER') metadataScore -= 4.0;
      if (c.source_page_pdf >= 20 && c.source_page_pdf <= 33) metadataScore += 0.5;
      if (opts.contentTypes && c.content_type && opts.contentTypes.includes(c.content_type as ChunkContentType)) {
        metadataScore += 2.0;
      }

      // Guard against pure semantic noise when zero distinct query keywords match and vector similarity is weak
      const totalScore =
        matchedDistinct >= minDistinctRequired || vectorScore >= 4.0
          ? exactScore + ftsScore + vectorScore + metadataScore
          : 0;

      return {
        id: c.id,
        section_id: c.section_id,
        content: c.content,
        source_text: c.source_text,
        document_id: c.document_id,
        document_title: c.document_title,
        document_version: c.document_version,
        source_page_pdf: c.source_page_pdf,
        source_page_printed: c.source_page_printed,
        source_section: c.source_section,
        section_title: c.section_title,
        subsection_title: c.subsection_title,
        content_type: c.content_type,
        table_id: c.table_id,
        verification_status: c.verification_status,
        category_code: c.category_code,
        score: Math.round(totalScore * 100) / 100,
        exactScore: Math.round(exactScore * 100) / 100,
        ftsScore: Math.round(ftsScore * 100) / 100,
        vectorScore,
        metadataScore,
        matchedDistinct,
      };
    })
    .filter((c) => c.score >= minThreshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored;
}

export function searchManualChunks(query: string, limit = 10, categoryFilter?: string) {
  return hybridSearchManualChunks(query, { limit, categoryFilter });
}


