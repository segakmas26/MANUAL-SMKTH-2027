-- =============================================================================
-- e-MANUAL360 AI — TANYA MANUAL AI 2.1: STATISTIK BERSTRUKTUR & CHUNK METADATA
-- SMK TERIANG HILIR (NEE0026) · BUKU MANUAL PENGURUSAN 2027
-- =============================================================================
-- Migrasi selamat & idempoten:
-- 1. Menambah jadual berstruktur `school_statistics` dan `source_conflicts`
-- 2. Menambah lajur metadata struktur pada `document_chunks` tanpa memadam data sedia ada.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Jadual Statistik Rasmi Sekolah (Profil Sekolah – Statistik Staf & Murid)
CREATE TABLE IF NOT EXISTS public.school_statistics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_name TEXT NOT NULL DEFAULT 'SMK TERIANG HILIR',
  school_code TEXT NOT NULL DEFAULT 'NEE0026',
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
  aggregate_conflict_teachers BOOLEAN NOT NULL DEFAULT TRUE,
  aggregate_conflict_total BOOLEAN NOT NULL DEFAULT TRUE,
  conflict_category TEXT NOT NULL DEFAULT 'AGGREGATE_CONFLICT',
  conflict_notes TEXT,
  field_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_document_id UUID REFERENCES public.manual_documents(id) ON DELETE SET NULL,
  source_document_name TEXT NOT NULL DEFAULT 'MANUAL PENGURUSAN SMKTH 2027.pdf',
  source_section TEXT NOT NULL DEFAULT 'Profil Sekolah – Statistik Staf',
  page_number INTEGER NOT NULL DEFAULT 24,
  printed_page_number INTEGER DEFAULT 21,
  verification_status TEXT NOT NULL DEFAULT 'Perlu semakan'
    CHECK (verification_status IN ('Disahkan', 'Perlu semakan', 'PERLU PENGESAHAN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (school_code, year, stat_group)
);

-- 2. Jadual Konflik 3-Kategori (FIELD_CONFLICT, AGGREGATE_CONFLICT, SOURCE_CONFLICT)
CREATE TABLE IF NOT EXISTS public.source_conflicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conflict_category TEXT NOT NULL
    CHECK (conflict_category IN ('FIELD_CONFLICT', 'AGGREGATE_CONFLICT', 'SOURCE_CONFLICT')),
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Penambahan Lajur Struktur pada `document_chunks` Secara Selamat
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS document_id UUID;
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS section_title TEXT;
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS subsection_title TEXT;
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS page_number INTEGER;
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS printed_page_number INTEGER;
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS content_type TEXT DEFAULT 'NARRATIVE';
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS table_id TEXT;
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS source_text TEXT;

UPDATE public.document_chunks
SET document_id = COALESCE(document_id, source_document_id),
    section_title = COALESCE(section_title, source_section),
    page_number = COALESCE(page_number, source_page_pdf),
    printed_page_number = COALESCE(printed_page_number, source_page_printed),
    source_text = COALESCE(source_text, content)
WHERE document_id IS NULL
   OR section_title IS NULL
   OR page_number IS NULL
   OR source_text IS NULL;

CREATE INDEX IF NOT EXISTS idx_chunks_section_type ON public.document_chunks(content_type, page_number);
CREATE INDEX IF NOT EXISTS idx_chunks_table_id ON public.document_chunks(table_id);
CREATE INDEX IF NOT EXISTS idx_school_stats_year ON public.school_statistics(school_code, year);
CREATE INDEX IF NOT EXISTS idx_source_conflicts_cat ON public.source_conflicts(conflict_category, verification_status);

-- 4. Dasar RLS Selamat
ALTER TABLE public.school_statistics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.source_conflicts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated_read_school_statistics" ON public.school_statistics;
CREATE POLICY "authenticated_read_school_statistics" ON public.school_statistics
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "admin_manage_school_statistics" ON public.school_statistics;
CREATE POLICY "admin_manage_school_statistics" ON public.school_statistics
  FOR ALL TO authenticated
  USING ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'))
  WITH CHECK ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'));

DROP POLICY IF EXISTS "authenticated_read_source_conflicts" ON public.source_conflicts;
CREATE POLICY "authenticated_read_source_conflicts" ON public.source_conflicts
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "admin_manage_source_conflicts" ON public.source_conflicts;
CREATE POLICY "admin_manage_source_conflicts" ON public.source_conflicts
  FOR ALL TO authenticated
  USING ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'))
  WITH CHECK ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'));
