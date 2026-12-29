-- =============================================================================
-- e-MANUAL360 AI — FASA 2: SUPABASE / POSTGRESQL SAFE NON-DESTRUCTIVE MIGRATION
-- SMK TERIANG HILIR (NEE 0028) · BUKU MANUAL PENGURUSAN 2027
-- =============================================================================
-- Nota: Skrip ini selamat dijalankan berulang kali (idempotent).
-- Ia TIDAK memadam data sedia ada dan mengekalkan integriti nama asal
-- (original_name vs verified_name) serta rujukan halaman PDF & halaman bercetak.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Dokumen Sumber Rasmi (PDF Kanonik & Word Semakan)
CREATE TABLE IF NOT EXISTS manual_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('PDF', 'DOC', 'DOCX')),
  role_type TEXT NOT NULL CHECK (role_type IN ('CANONICAL', 'VERIFICATION')),
  total_pages_pdf INTEGER,
  checksum TEXT,
  storage_path TEXT,
  uploaded_by UUID,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verification_status TEXT NOT NULL DEFAULT 'Disahkan',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Halaman Dokumen Mentah (1..339+ halaman)
CREATE TABLE IF NOT EXISTS document_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES manual_documents(id) ON DELETE CASCADE,
  page_pdf INTEGER NOT NULL,
  page_printed INTEGER,
  raw_text TEXT NOT NULL DEFAULT '',
  heading_detected TEXT,
  has_tables BOOLEAN NOT NULL DEFAULT FALSE,
  has_images_or_charts BOOLEAN NOT NULL DEFAULT FALSE,
  extraction_method TEXT NOT NULL DEFAULT 'PDF_TEXT',
  extraction_status TEXT NOT NULL DEFAULT 'COMPLETED',
  confidence_note TEXT,
  batch_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, page_pdf)
);

-- 3. Kelompok Pemprosesan Berperingkat (Batch Processing)
CREATE TABLE IF NOT EXISTS extraction_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES manual_documents(id) ON DELETE CASCADE,
  batch_number INTEGER NOT NULL,
  page_start INTEGER NOT NULL,
  page_end INTEGER NOT NULL,
  total_pages INTEGER NOT NULL,
  processed_pages INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'RUNNING', 'PAUSED', 'STOPPED', 'COMPLETED', 'FAILED')),
  started_by UUID,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Log Ralat & Halaman Memerlukan OCR / Semakan Manusia
CREATE TABLE IF NOT EXISTS extraction_errors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID REFERENCES extraction_batches(id) ON DELETE SET NULL,
  document_id UUID REFERENCES manual_documents(id) ON DELETE CASCADE,
  page_pdf INTEGER,
  error_stage TEXT NOT NULL,
  error_message TEXT NOT NULL,
  raw_excerpt TEXT,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Profil Guru (Dengan Perlindungan Integriti Nama: original_name & verified_name)
CREATE TABLE IF NOT EXISTS teachers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bil_manual INTEGER,
  full_name TEXT NOT NULL,
  original_name TEXT NOT NULL,
  verified_name TEXT,
  normalized_name TEXT NOT NULL,
  jawatan_hakiki TEXT NOT NULL,
  gred TEXT,
  opsyen TEXT,
  unit_bidang TEXT,
  panitia_list JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_pentadbir BOOLEAN NOT NULL DEFAULT FALSE,
  original_text TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Belum disemak',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Profil Staf / AKP
CREATE TABLE IF NOT EXISTS staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bil_manual INTEGER,
  full_name TEXT NOT NULL,
  original_name TEXT NOT NULL,
  verified_name TEXT,
  jawatan TEXT NOT NULL,
  gred TEXT,
  unit TEXT,
  original_text TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Belum disemak',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Jawatankuasa Rasmi
CREATE TABLE IF NOT EXISTS committees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  standard_code TEXT,
  description TEXT,
  original_text TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Belum disemak',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Ahli Jawatankuasa (Integriti nama ahli verbatim)
CREATE TABLE IF NOT EXISTS committee_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id UUID NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL,
  staff_id UUID REFERENCES staff(id) ON DELETE SET NULL,
  member_name_verbatim TEXT NOT NULL,
  original_name TEXT NOT NULL,
  verified_name TEXT,
  role_title TEXT NOT NULL,
  notes TEXT,
  original_text TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Belum disemak',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Portfolio Guru & Staf
CREATE TABLE IF NOT EXISTS teacher_portfolios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID REFERENCES teachers(id) ON DELETE CASCADE,
  staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
  portfolio_title TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_name TEXT,
  original_text TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Belum disemak',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Senarai Tugas Rasmi
CREATE TABLE IF NOT EXISTS teacher_duties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id UUID REFERENCES committees(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL,
  duty_text TEXT NOT NULL,
  duty_order INTEGER NOT NULL DEFAULT 1,
  original_text TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Belum disemak',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Jawatan Carta Organisasi
CREATE TABLE IF NOT EXISTS organizational_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chart_type TEXT NOT NULL,
  parent_id UUID REFERENCES organizational_positions(id) ON DELETE SET NULL,
  position_title TEXT NOT NULL,
  holder_name TEXT,
  original_name TEXT,
  verified_name TEXT,
  teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL,
  staff_id UUID REFERENCES staff(id) ON DELETE SET NULL,
  tier_level INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  original_text TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Belum disemak',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Hubungan Hierarki Carta Organisasi
CREATE TABLE IF NOT EXISTS organization_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_position_id UUID NOT NULL REFERENCES organizational_positions(id) ON DELETE CASCADE,
  child_position_id UUID NOT NULL REFERENCES organizational_positions(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL DEFAULT 'MELAPOR_KEPADA',
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  original_text TEXT,
  verification_status TEXT NOT NULL DEFAULT 'Disahkan',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (parent_position_id, child_position_id)
);

-- 13. Takwim & Aktiviti Sekolah
CREATE TABLE IF NOT EXISTS school_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  event_type TEXT NOT NULL,
  unit_category TEXT NOT NULL,
  start_date DATE,
  end_date DATE,
  date_label_verbatim TEXT NOT NULL,
  coordinator TEXT,
  secretary TEXT,
  notes TEXT,
  original_text TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Belum disemak',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Seksyen Dasar & Ketetapan Manual
CREATE TABLE IF NOT EXISTS manual_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_code TEXT NOT NULL,
  category_title TEXT NOT NULL,
  section_code TEXT,
  section_title TEXT NOT NULL,
  parent_section_id UUID REFERENCES manual_sections(id) ON DELETE SET NULL,
  content_verbatim TEXT NOT NULL,
  page_pdf_start INTEGER NOT NULL,
  page_pdf_end INTEGER NOT NULL,
  page_printed_start INTEGER,
  page_printed_end INTEGER,
  original_text TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Ceraian RAG & Vektor Semantik (pgvector)
CREATE TABLE IF NOT EXISTS document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE CASCADE,
  section_id UUID REFERENCES manual_sections(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding vector(768),
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Rujukan Silang & Pertembungan PDF vs Word
CREATE TABLE IF NOT EXISTS source_citations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  pdf_excerpt TEXT NOT NULL,
  word_excerpt TEXT,
  has_conflict BOOLEAN NOT NULL DEFAULT FALSE,
  conflict_notes TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Belum disemak',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Pusat Pengesahan Data 7 Kategori (Pentadbir Verification Queue)
CREATE TABLE IF NOT EXISTS data_verification (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL CHECK (category IN (
    'GURU_STAF',
    'CARTA_ORGANISASI',
    'JAWATANKUASA',
    'PORTFOLIO',
    'SENARAI_TUGAS',
    'TAKWIM',
    'DASAR_KETETAPAN'
  )),
  target_table TEXT NOT NULL,
  target_id UUID,
  document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  document_name TEXT NOT NULL,
  source_pdf_page INTEGER NOT NULL,
  source_printed_page INTEGER,
  source_section TEXT NOT NULL,
  original_data TEXT NOT NULL,
  extracted_data TEXT NOT NULL,
  original_name TEXT,
  verified_name TEXT,
  discrepancy_notes TEXT,
  verification_status TEXT NOT NULL DEFAULT 'Belum disemak'
    CHECK (verification_status IN ('Belum disemak', 'Disahkan', 'Ditolak', 'Perlu semakan', 'PERLU PENGESAHAN')),
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Penambahan lajur selamat jika jadual sudah wujud daripada Fasa 1
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS original_name TEXT;
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS verified_name TEXT;
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS original_text TEXT;
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE staff ADD COLUMN IF NOT EXISTS original_name TEXT;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS verified_name TEXT;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS original_text TEXT;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE staff ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE committee_members ADD COLUMN IF NOT EXISTS original_name TEXT;
ALTER TABLE committee_members ADD COLUMN IF NOT EXISTS verified_name TEXT;
ALTER TABLE committee_members ADD COLUMN IF NOT EXISTS original_text TEXT;
ALTER TABLE committee_members ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE committee_members ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE organizational_positions ADD COLUMN IF NOT EXISTS original_name TEXT;
ALTER TABLE organizational_positions ADD COLUMN IF NOT EXISTS verified_name TEXT;
ALTER TABLE organizational_positions ADD COLUMN IF NOT EXISTS original_text TEXT;
ALTER TABLE organizational_positions ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE organizational_positions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Dasar RLS Asas (Pentadbir & Super Admin mengurus pengesahan; guru hanya membaca rekod rasmi)
ALTER TABLE data_verification ENABLE ROW LEVEL SECURITY;
ALTER TABLE extraction_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE extraction_errors ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_relationships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated_read_pages" ON document_pages;
CREATE POLICY "authenticated_read_pages" ON document_pages
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_read_org_rel" ON organization_relationships;
CREATE POLICY "authenticated_read_org_rel" ON organization_relationships
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "admin_manage_verification" ON data_verification;
CREATE POLICY "admin_manage_verification" ON data_verification
  FOR ALL TO authenticated
  USING ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'))
  WITH CHECK ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'));
