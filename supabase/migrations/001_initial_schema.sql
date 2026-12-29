-- ============================================================================
-- e-MANUAL360 AI — SMK TERIANG HILIR 2027
-- Complete 20-Table Supabase PostgreSQL + pgvector Schema & RLS Policies
-- Zero-Hallucination & Full Source Provenance Architecture
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Enumerations
DO $$ BEGIN
  CREATE TYPE app_role AS ENUM ('SUPER_ADMIN', 'PENTADBIR', 'GURU');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('Belum disemak', 'Disahkan', 'Perlu pembetulan', 'Ditolak', 'PERLU PENGESAHAN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE letter_status AS ENUM ('DRAF', 'MENUNGGU_KELULUSAN', 'DILULUSKAN', 'DITOLAK');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. manual_documents
CREATE TABLE IF NOT EXISTS manual_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('PDF', 'DOCX', 'DOC')),
  role_type TEXT NOT NULL CHECK (role_type IN ('CANONICAL', 'VERIFICATION')),
  total_pages_pdf INTEGER,
  checksum TEXT,
  storage_path TEXT,
  uploaded_by UUID,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verification_status verification_status NOT NULL DEFAULT 'Belum disemak'
);

-- 2. profiles (RBAC linked to auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_user_id UUID UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role app_role NOT NULL DEFAULT 'GURU',
  teacher_id UUID,
  staff_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. departments (Bidang & Unit Pentadbiran)
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  head_name TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER,
  source_page_printed INTEGER,
  source_section TEXT,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 4. teachers (All 51 canonical teachers + unique IDs, never merged)
CREATE TABLE IF NOT EXISTS teachers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bil_manual INTEGER,
  full_name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  jawatan_hakiki TEXT NOT NULL,
  gred TEXT,
  opsyen TEXT,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  unit_bidang TEXT,
  panitia_list TEXT[] DEFAULT '{}',
  is_pentadbir BOOLEAN NOT NULL DEFAULT FALSE,
  raw_record TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 5. staff (AKP & Non-Teaching Personnel)
CREATE TABLE IF NOT EXISTS staff (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bil_manual INTEGER,
  full_name TEXT NOT NULL,
  jawatan TEXT NOT NULL,
  gred TEXT,
  unit TEXT,
  raw_record TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 6. organizational_positions (Hierarchy nodes across multiple charts)
CREATE TABLE IF NOT EXISTS organizational_positions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chart_type TEXT NOT NULL,
  parent_id UUID REFERENCES organizational_positions(id) ON DELETE CASCADE,
  position_title TEXT NOT NULL,
  holder_name TEXT,
  teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL,
  staff_id UUID REFERENCES staff(id) ON DELETE SET NULL,
  tier_level INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 7. committees
CREATE TABLE IF NOT EXISTS committees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  standard_code TEXT,
  description TEXT,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 8. committee_members
CREATE TABLE IF NOT EXISTS committee_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  committee_id UUID NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL,
  staff_id UUID REFERENCES staff(id) ON DELETE SET NULL,
  member_name_verbatim TEXT NOT NULL,
  role_title TEXT NOT NULL,
  notes TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 9. teacher_portfolios
CREATE TABLE IF NOT EXISTS teacher_portfolios (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_id UUID REFERENCES teachers(id) ON DELETE CASCADE,
  staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
  portfolio_title TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_name TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 10. teacher_duties
CREATE TABLE IF NOT EXISTS teacher_duties (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  committee_id UUID REFERENCES committees(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL,
  duty_text TEXT NOT NULL,
  duty_order INTEGER NOT NULL DEFAULT 1,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 11. school_events (Takwim Persekolahan, Cuti, Peperiksaan, Program)
CREATE TABLE IF NOT EXISTS school_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  event_type TEXT NOT NULL,
  unit_category TEXT NOT NULL,
  start_date DATE,
  end_date DATE,
  date_label_verbatim TEXT NOT NULL,
  coordinator TEXT,
  secretary TEXT,
  notes TEXT,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 12. manual_sections (Digital Manual Categories A-J & Subsections)
CREATE TABLE IF NOT EXISTS manual_sections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_code TEXT NOT NULL,
  category_title TEXT NOT NULL,
  section_code TEXT,
  section_title TEXT NOT NULL,
  parent_section_id UUID REFERENCES manual_sections(id) ON DELETE CASCADE,
  content_verbatim TEXT NOT NULL,
  page_pdf_start INTEGER NOT NULL,
  page_pdf_end INTEGER NOT NULL,
  page_printed_start INTEGER,
  page_printed_end INTEGER,
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE SET NULL,
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 13. document_chunks (RAG Vector Embeddings with pgvector)
CREATE TABLE IF NOT EXISTS document_chunks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source_document_id UUID REFERENCES manual_documents(id) ON DELETE CASCADE,
  section_id UUID REFERENCES manual_sections(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding vector(768),
  source_page_pdf INTEGER NOT NULL,
  source_page_printed INTEGER,
  source_section TEXT NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 14. source_citations (Cross-references & conflict pairs PDF vs Word)
CREATE TABLE IF NOT EXISTS source_citations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
  verification_status verification_status NOT NULL DEFAULT 'Disahkan',
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- 15. letter_templates
CREATE TABLE IF NOT EXISTS letter_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  subject_template TEXT NOT NULL,
  body_template TEXT NOT NULL,
  footer_note TEXT,
  signatory_name TEXT NOT NULL DEFAULT 'NORLEILA BINTI ISMAIL',
  signatory_title TEXT NOT NULL DEFAULT 'Pengetua, SMK Teriang Hilir',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. generated_letters
CREATE TABLE IF NOT EXISTS generated_letters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  template_id UUID REFERENCES letter_templates(id) ON DELETE SET NULL,
  teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL,
  recipient_name TEXT NOT NULL,
  recipient_jawatan TEXT NOT NULL,
  portfolio_title TEXT NOT NULL,
  reference_number TEXT,
  letter_date TEXT,
  subject TEXT NOT NULL,
  official_duties TEXT NOT NULL,
  ai_suggested_duties TEXT,
  rendered_body TEXT NOT NULL,
  status letter_status NOT NULL DEFAULT 'DRAF',
  source_page_pdf INTEGER,
  source_page_printed INTEGER,
  source_section TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. chatbot_conversations
CREATE TABLE IF NOT EXISTS chatbot_conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. chatbot_messages
CREATE TABLE IF NOT EXISTS chatbot_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES chatbot_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  citations JSONB DEFAULT '[]'::jsonb,
  certainty_level TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. admin_approvals (Verification Queue & Conflict Resolution)
CREATE TABLE IF NOT EXISTS admin_approvals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
  status verification_status NOT NULL DEFAULT 'Belum disemak',
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance & Vector Indexes
CREATE INDEX IF NOT EXISTS idx_teachers_name_trgm ON teachers USING gin (full_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_manual_sections_cat ON manual_sections(category_code, page_pdf_start);
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding ON document_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_school_events_dates ON school_events(start_date, unit_category);
CREATE INDEX IF NOT EXISTS idx_committee_members_teacher ON committee_members(teacher_id);
CREATE INDEX IF NOT EXISTS idx_generated_letters_teacher ON generated_letters(teacher_id, status);
CREATE INDEX IF NOT EXISTS idx_admin_approvals_status ON admin_approvals(status);

-- Row-Level Security (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizational_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE committees ENABLE ROW LEVEL SECURITY;
ALTER TABLE committee_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_duties ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE manual_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE manual_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE source_citations ENABLE ROW LEVEL SECURITY;
ALTER TABLE letter_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE generated_letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function for RLS role check
CREATE OR REPLACE FUNCTION current_user_role() RETURNS app_role AS $$
  SELECT role FROM profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Authenticated school users can read verified directory & manual knowledge
CREATE POLICY "Read official manual data" ON manual_sections FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Read teachers directory" ON teachers FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Read staff directory" ON staff FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Read committees" ON committees FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Read committee members" ON committee_members FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Read portfolios" ON teacher_portfolios FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Read duties" ON teacher_duties FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Read events" ON school_events FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Read org positions" ON organizational_positions FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Read chunks" ON document_chunks FOR SELECT TO authenticated USING (TRUE);

-- Teachers see own conversations & own approved letters; Admins see & manage all
CREATE POLICY "Own or admin letters" ON generated_letters FOR SELECT TO authenticated
  USING (
    current_user_role() IN ('SUPER_ADMIN', 'PENTADBIR')
    OR (status = 'DILULUSKAN' AND teacher_id IN (SELECT teacher_id FROM profiles WHERE auth_user_id = auth.uid()))
  );

CREATE POLICY "Admins manage letters" ON generated_letters FOR ALL TO authenticated
  USING (current_user_role() IN ('SUPER_ADMIN', 'PENTADBIR'))
  WITH CHECK (current_user_role() IN ('SUPER_ADMIN', 'PENTADBIR'));

CREATE POLICY "Own chatbot conversations" ON chatbot_conversations FOR ALL TO authenticated
  USING (user_id IN (SELECT id FROM profiles WHERE auth_user_id = auth.uid()) OR current_user_role() = 'SUPER_ADMIN');

CREATE POLICY "Own chatbot messages" ON chatbot_messages FOR ALL TO authenticated
  USING (conversation_id IN (SELECT id FROM chatbot_conversations WHERE user_id IN (SELECT id FROM profiles WHERE auth_user_id = auth.uid())) OR current_user_role() = 'SUPER_ADMIN');

CREATE POLICY "Admins manage verification queue" ON admin_approvals FOR ALL TO authenticated
  USING (current_user_role() IN ('SUPER_ADMIN', 'PENTADBIR'))
  WITH CHECK (current_user_role() IN ('SUPER_ADMIN', 'PENTADBIR'));

CREATE POLICY "Super admin views audit logs" ON audit_logs FOR SELECT TO authenticated
  USING (current_user_role() IN ('SUPER_ADMIN', 'PENTADBIR'));
