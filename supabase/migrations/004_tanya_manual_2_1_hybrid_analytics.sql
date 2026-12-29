-- =============================================================================
-- e-MANUAL360 AI — TANYA MANUAL AI 2.1: HYBRID SEARCH, 5 CONFLICTS & ANALYTICS
-- SMK TERIANG HILIR (NEE 0028) · BUKU MANUAL PENGURUSAN 2027
-- =============================================================================
-- Migrasi selamat & idempoten:
-- 1. Menambah document_title, document_version & fts_vector pada document_chunks.
-- 2. Menyokong 5 kategori konflik dalam source_conflicts.
-- 3. Menambah jadual query_cache, custom_benchmark_cases & lajur analitik pada retrieval_logs.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Metadata tambahan pada document_chunks (Bahagian 4)
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS document_title TEXT DEFAULT 'BUKU MANUAL PENGURUSAN SMK TERIANG HILIR 2027';
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS document_version TEXT DEFAULT '2027.V1';
ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS fts_vector tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce(section_title, '') || ' ' || coalesce(subsection_title, '') || ' ' || coalesce(source_text, content, ''))
  ) STORED;

CREATE INDEX IF NOT EXISTS idx_chunks_fts ON public.document_chunks USING GIN (fts_vector);
CREATE INDEX IF NOT EXISTS idx_chunks_doc_ver ON public.document_chunks(document_id, document_version, verification_status);

-- 2. Pengembangan 5 kategori konflik pada source_conflicts (Bahagian 6)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'source_conflicts_conflict_category_check'
  ) THEN
    ALTER TABLE public.source_conflicts DROP CONSTRAINT source_conflicts_conflict_category_check;
  END IF;
  ALTER TABLE public.source_conflicts
    ADD CONSTRAINT source_conflicts_conflict_category_check
    CHECK (conflict_category IN ('FIELD_CONFLICT', 'AGGREGATE_CONFLICT', 'SOURCE_CONFLICT', 'VERSION_CONFLICT', 'UNVERIFIED_DATA'));
EXCEPTION WHEN others THEN
  NULL;
END $$;

-- 3. Lajur analitik & validasi pada retrieval_logs (Bahagian 9 & 11)
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS intent_category TEXT;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS answer_type TEXT;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS entities_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS confidence_score NUMERIC(5,2) DEFAULT 0;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS has_evidence BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS has_conflict BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS invalid_citation_flag BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS irrelevant_retrieval_flag BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS unsupported_claim_flag BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS admin_review_status TEXT DEFAULT 'BELUM_DISEMAK';
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS admin_flag_reason TEXT;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS answer_excerpt TEXT;
ALTER TABLE public.retrieval_logs ADD COLUMN IF NOT EXISTS citations_json JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 4. Jadual cache pertanyaan & kes ujian tersimpan pentadbir (Bahagian 11 & 12)
CREATE TABLE IF NOT EXISTS public.query_cache (
  cache_key TEXT PRIMARY KEY,
  question_normalized TEXT NOT NULL,
  category_filter TEXT NOT NULL DEFAULT 'SEMUA',
  response_json JSONB NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 1,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.custom_benchmark_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  intent_category TEXT NOT NULL,
  reference_answer TEXT NOT NULL,
  expected_section TEXT,
  expected_page_pdf INTEGER,
  created_by TEXT,
  source_log_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.query_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_benchmark_cases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_manage_custom_benchmarks" ON public.custom_benchmark_cases;
CREATE POLICY "admin_manage_custom_benchmarks" ON public.custom_benchmark_cases
  FOR ALL TO authenticated
  USING ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'))
  WITH CHECK ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'));
