-- =============================================================================
-- e-MANUAL360 AI — FASA 3: TANYA MANUAL AI (CHATBOT FEEDBACK & RETRIEVAL LOGS)
-- SMK TERIANG HILIR (NEE 0028) · BUKU MANUAL PENGURUSAN 2027
-- =============================================================================
-- Skrip migrasi selamat & idempoten. Tidak memadam data Fasa 1 atau Fasa 2.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Log Carian RAG & Audit Jawapan Chatbot
CREATE TABLE IF NOT EXISTS retrieval_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  conversation_id UUID,
  question TEXT NOT NULL,
  query_type TEXT NOT NULL,
  category_filter TEXT,
  source_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_tables JSONB NOT NULL DEFAULT '[]'::jsonb,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  response_status TEXT NOT NULL
    CHECK (response_status IN ('Disahkan', 'Maklumat separa', 'Tidak ditemui', 'Perlu pengesahan')),
  latency_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Maklum Balas Guru Terhadap Jawapan Chatbot (Untuk Semakan Pentadbir)
CREATE TABLE IF NOT EXISTS chatbot_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID,
  message_id UUID,
  user_id UUID,
  user_name TEXT,
  question TEXT NOT NULL,
  answer_excerpt TEXT NOT NULL,
  rating TEXT NOT NULL CHECK (rating IN ('MEMBANTU', 'TIDAK_TEPAT', 'TIDAK_LENGKAP')),
  comment TEXT,
  admin_status TEXT NOT NULL DEFAULT 'BARU' CHECK (admin_status IN ('BARU', 'DISEMAK', 'SELESAI')),
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Penambahan lajur metadata selamat pada jadual perbualan sedia ada
ALTER TABLE chatbot_conversations ADD COLUMN IF NOT EXISTS category_filter TEXT;
ALTER TABLE chatbot_messages ADD COLUMN IF NOT EXISTS query_type TEXT;
ALTER TABLE chatbot_messages ADD COLUMN IF NOT EXISTS response_status TEXT;
ALTER TABLE chatbot_messages ADD COLUMN IF NOT EXISTS source_ids JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Dasar RLS: Guru hanya boleh mengakses perbualan sendiri; pentadbir mengurus maklum balas & log
ALTER TABLE chatbot_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE retrieval_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner_manage_conversations" ON chatbot_conversations;
CREATE POLICY "owner_manage_conversations" ON chatbot_conversations
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR (auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'))
  WITH CHECK (user_id = auth.uid() OR (auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'));

DROP POLICY IF EXISTS "owner_read_messages" ON chatbot_messages;
CREATE POLICY "owner_read_messages" ON chatbot_messages
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chatbot_conversations c
      WHERE c.id = chatbot_messages.conversation_id
        AND (c.user_id = auth.uid() OR (auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'))
    )
  );

DROP POLICY IF EXISTS "users_insert_feedback" ON chatbot_feedback;
CREATE POLICY "users_insert_feedback" ON chatbot_feedback
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

DROP POLICY IF EXISTS "admin_manage_feedback" ON chatbot_feedback;
CREATE POLICY "admin_manage_feedback" ON chatbot_feedback
  FOR ALL TO authenticated
  USING ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'))
  WITH CHECK ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'));

DROP POLICY IF EXISTS "admin_read_retrieval_logs" ON retrieval_logs;
CREATE POLICY "admin_read_retrieval_logs" ON retrieval_logs
  FOR SELECT TO authenticated
  USING ((auth.jwt() ->> 'role') IN ('SUPER_ADMIN', 'PENTADBIR'));
