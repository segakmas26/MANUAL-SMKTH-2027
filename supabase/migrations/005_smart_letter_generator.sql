-- =============================================================================
-- e-MANUAL360 AI — FASA 4: SMART LETTER GENERATOR 1.0
-- SMK TERIANG HILIR (NEE0026) · SISTEM SURAT RASMI SEKOLAH BERASASKAN AI
-- =============================================================================
-- Migrasi selamat & idempoten tanpa memadamkan mana-mana jadual sedia ada.
-- Menyokong:
--  1. Peningkatan jadual letter_templates dengan 15 kategori & kunci templat rasmi
--  2. Tetapan Kepala Surat Sekolah (Logo kiri sebagai lalai, fon, jidar, format rujukan)
--  3. Rekod surat (letter_records) & sejarah versi penuh (letter_versions)
--  4. Pangkalan data penerima pintar (letter_recipients) & penandatangan (letter_signatories)
--  5. Aliran kelulusan & ulasan (letter_approvals, letter_comments)
--  6. Pendaftar nombor rujukan pilihan (letter_reference_sequences) & jejak audit (letter_audit_logs)
--  7. Dasar keselamatan RLS & Supabase Storage bucket 'school-letters'

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Peningkatan selamat pada letter_templates sedia ada
ALTER TABLE public.letter_templates ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'PANGGILAN_MESYUARAT';
ALTER TABLE public.letter_templates ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.letter_templates ADD COLUMN IF NOT EXISTS variables_json JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.letter_templates ADD COLUMN IF NOT EXISTS header_config_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.letter_templates ADD COLUMN IF NOT EXISTS footer_format TEXT DEFAULT 'Sekian, terima kasih.';
ALTER TABLE public.letter_templates ADD COLUMN IF NOT EXISTS signatory_format TEXT DEFAULT 'Saya yang menjalankan amanah,';
ALTER TABLE public.letter_templates ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.letter_templates ADD COLUMN IF NOT EXISTS is_locked BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.letter_templates ADD COLUMN IF NOT EXISTS usage_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.letter_templates ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 2. Tetapan Kepala Surat Sekolah
CREATE TABLE IF NOT EXISTS public.letter_header_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_name TEXT NOT NULL DEFAULT 'SEKOLAH MENENGAH KEBANGSAAN TERIANG HILIR',
  school_code TEXT NOT NULL DEFAULT 'NEE0026',
  address_line_1 TEXT NOT NULL DEFAULT 'KM 1, Jalan Sungai Buloh, Simpang Durian',
  address_line_2 TEXT NOT NULL DEFAULT '72400 Jelebu, Negeri Sembilan',
  phone TEXT NOT NULL DEFAULT '06-4914411',
  email TEXT NOT NULL DEFAULT 'nee0028@moe.edu.my',
  website TEXT DEFAULT 'www.smkterianghilir1.edu.my',
  logo_position TEXT NOT NULL DEFAULT 'LEFT' CHECK (logo_position IN ('LEFT', 'CENTER', 'DUAL')),
  school_slogan TEXT NOT NULL DEFAULT '“BERKHIDMAT UNTUK NEGARA”',
  secondary_motto TEXT NOT NULL DEFAULT 'KEBERSAMAAN THRIANS MEMACU KECEMERLANGAN',
  default_font_family TEXT NOT NULL DEFAULT 'Arial',
  default_font_size INTEGER NOT NULL DEFAULT 11,
  default_line_spacing NUMERIC(3,2) NOT NULL DEFAULT 1.35,
  margin_top_mm INTEGER NOT NULL DEFAULT 18,
  margin_bottom_mm INTEGER NOT NULL DEFAULT 18,
  margin_left_mm INTEGER NOT NULL DEFAULT 22,
  margin_right_mm INTEGER NOT NULL DEFAULT 20,
  text_alignment TEXT NOT NULL DEFAULT 'JUSTIFY' CHECK (text_alignment IN ('LEFT', 'JUSTIFY')),
  date_format TEXT NOT NULL DEFAULT 'DD MMMM YYYY',
  ref_mode TEXT NOT NULL DEFAULT 'HANDWRITTEN' CHECK (ref_mode IN ('HANDWRITTEN', 'AUTO')),
  default_ref_prefix TEXT NOT NULL DEFAULT 'SMKTH.600-1/2/1',
  footer_note TEXT DEFAULT 'Surat cetakan komputer ini disediakan melalui e-MANUAL360 AI SMK Teriang Hilir.',
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Pangkalan Data Penandatangan Rasmi
CREATE TABLE IF NOT EXISTS public.letter_signatories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID REFERENCES public.teachers(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  jawatan TEXT NOT NULL,
  department_unit TEXT NOT NULL,
  role_rank INTEGER NOT NULL DEFAULT 5,
  allowed_categories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  valid_from DATE DEFAULT '2027-01-01',
  valid_until DATE DEFAULT '2027-12-31',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Pangkalan Data Penerima Pintar (Dalaman & Luaran)
CREATE TABLE IF NOT EXISTS public.letter_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_type TEXT NOT NULL DEFAULT 'EXTERNAL' CHECK (recipient_type IN ('TEACHER', 'STAFF', 'COMMITTEE', 'UNIT', 'PARENT', 'EXTERNAL')),
  teacher_id UUID REFERENCES public.teachers(id) ON DELETE SET NULL,
  committee_id UUID REFERENCES public.committees(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  jawatan_or_role TEXT,
  organization_name TEXT,
  address_lines TEXT,
  email TEXT,
  phone TEXT,
  salutation_default TEXT DEFAULT 'Tuan / Puan,',
  is_verified_manual BOOLEAN NOT NULL DEFAULT FALSE,
  source_page_pdf INTEGER,
  source_page_printed INTEGER,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Pendaftar Siri Nombor Rujukan (Pilihan / Terkawal)
CREATE TABLE IF NOT EXISTS public.letter_reference_sequences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  prefix_format TEXT NOT NULL,
  year INTEGER NOT NULL DEFAULT 2027,
  current_seq INTEGER NOT NULL DEFAULT 0,
  padding_digits INTEGER NOT NULL DEFAULT 2,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Rekod Induk Surat Rasmi (Smart Letter Records)
CREATE TABLE IF NOT EXISTS public.letter_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID REFERENCES public.letter_templates(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  unit_name TEXT DEFAULT 'PENTADBIRAN',
  title TEXT NOT NULL,
  reference_mode TEXT NOT NULL DEFAULT 'HANDWRITTEN' CHECK (reference_mode IN ('HANDWRITTEN', 'AUTO')),
  reference_number TEXT,
  sequence_id UUID REFERENCES public.letter_reference_sequences(id) ON DELETE SET NULL,
  letter_date TEXT NOT NULL,
  recipient_summary TEXT NOT NULL,
  recipients_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  salutation TEXT NOT NULL DEFAULT 'Tuan / Puan,',
  subject TEXT NOT NULL,
  opening_text TEXT NOT NULL,
  paragraphs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  closing_text TEXT NOT NULL DEFAULT 'Sekian, terima kasih.',
  slogan_text TEXT NOT NULL DEFAULT '“BERKHIDMAT UNTUK NEGARA”',
  signatory_phrase TEXT NOT NULL DEFAULT 'Saya yang menjalankan amanah,',
  signatory_id UUID REFERENCES public.letter_signatories(id) ON DELETE SET NULL,
  signatory_name TEXT NOT NULL,
  signatory_title TEXT NOT NULL,
  sk_list_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  layout_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_traceability_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_prompt_used TEXT,
  ai_tone_used TEXT,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'ISSUED', 'ARCHIVED')),
  current_version INTEGER NOT NULL DEFAULT 1,
  share_token TEXT UNIQUE,
  share_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  storage_docx_path TEXT,
  storage_pdf_path TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by_name TEXT,
  submitted_at TIMESTAMPTZ,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by_name TEXT,
  approved_at TIMESTAMPTZ,
  issued_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_letter_records_unique_ref
  ON public.letter_records(reference_number)
  WHERE reference_number IS NOT NULL AND reference_number <> '';

CREATE INDEX IF NOT EXISTS idx_letter_records_filters
  ON public.letter_records(status, category, unit_name, created_at DESC);

-- 7. Sejarah Versi Dokumen
CREATE TABLE IF NOT EXISTS public.letter_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_id UUID NOT NULL REFERENCES public.letter_records(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  snapshot_json JSONB NOT NULL,
  change_summary TEXT NOT NULL,
  edited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  edited_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(letter_id, version_number)
);

-- 8. Aliran Kerja Kelulusan & Komen Semakan
CREATE TABLE IF NOT EXISTS public.letter_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_id UUID NOT NULL REFERENCES public.letter_records(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('SUBMIT', 'START_REVIEW', 'APPROVE', 'REJECT', 'ISSUE', 'ARCHIVE', 'REOPEN_DRAFT')),
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  notes TEXT,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.letter_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_id UUID NOT NULL REFERENCES public.letter_records(id) ON DELETE CASCADE,
  paragraph_index INTEGER,
  comment_text TEXT NOT NULL,
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Log Audit Surat
CREATE TABLE IF NOT EXISTS public.letter_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_id UUID REFERENCES public.letter_records(id) ON DELETE SET NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Row Level Security (RLS)
ALTER TABLE public.letter_header_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_signatories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_reference_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated_read_letter_settings" ON public.letter_header_settings;
CREATE POLICY "authenticated_read_letter_settings" ON public.letter_header_settings
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "admin_manage_letter_settings" ON public.letter_header_settings;
CREATE POLICY "admin_manage_letter_settings" ON public.letter_header_settings
  FOR ALL TO authenticated
  USING ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'ADMIN', 'PENTADBIR'))
  WITH CHECK ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'ADMIN', 'PENTADBIR'));

DROP POLICY IF EXISTS "authenticated_read_signatories" ON public.letter_signatories;
CREATE POLICY "authenticated_read_signatories" ON public.letter_signatories
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "admin_manage_signatories" ON public.letter_signatories;
CREATE POLICY "admin_manage_signatories" ON public.letter_signatories
  FOR ALL TO authenticated
  USING ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'ADMIN', 'PENTADBIR'))
  WITH CHECK ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'ADMIN', 'PENTADBIR'));

DROP POLICY IF EXISTS "authenticated_read_letter_records" ON public.letter_records;
CREATE POLICY "authenticated_read_letter_records" ON public.letter_records
  FOR SELECT TO authenticated
  USING (
    created_by = auth.uid()
    OR status IN ('APPROVED', 'ISSUED')
    OR (auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'ADMIN', 'PENTADBIR')
  );

DROP POLICY IF EXISTS "creator_insert_letter_records" ON public.letter_records;
CREATE POLICY "creator_insert_letter_records" ON public.letter_records
  FOR INSERT TO authenticated
  WITH CHECK (
    (auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'ADMIN', 'PENTADBIR', 'PENYEDIA_SURAT', 'GURU', 'PENGGUNA')
  );

DROP POLICY IF EXISTS "owner_or_admin_update_letter_records" ON public.letter_records;
CREATE POLICY "owner_or_admin_update_letter_records" ON public.letter_records
  FOR UPDATE TO authenticated
  USING (
    created_by = auth.uid()
    OR (auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'ADMIN', 'PENTADBIR')
  );

-- 11. Supabase Storage Bucket untuk arkib PDF & DOCX surat
INSERT INTO storage.buckets (id, name, public)
VALUES ('school-letters', 'school-letters', FALSE)
ON CONFLICT (id) DO NOTHING;
