export type AppRole = 'SUPER_ADMIN' | 'ADMIN' | 'PENTADBIR' | 'PENYEDIA_SURAT' | 'GURU' | 'PENGGUNA';

export type NavTab =
  | 'dashboard'
  | 'manual'
  | 'directory'
  | 'orgchart'
  | 'committees'
  | 'takwim'
  | 'chatbot'
  | 'myteacher'
  | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
  teacherId: string | null;
}

export interface Teacher {
  id: string;
  bil_manual: number;
  full_name: string;
  original_name?: string;
  verified_name?: string | null;
  normalized_name: string;
  jawatan_hakiki: string;
  gred: string;
  opsyen: string;
  phone?: string | null;
  unit_bidang: string;
  panitia_list: string[];
  is_pentadbir: number;
  source_page_pdf: number;
  source_page_printed: number | null;
  source_section: string;
  verification_status: string;
  portfolio_count?: number;
  committee_count?: number;
}

export interface StaffMember {
  id: string;
  bil_manual: number;
  full_name: string;
  original_name?: string;
  verified_name?: string | null;
  jawatan: string;
  gred: string;
  phone?: string | null;
  unit: string;
  raw_record: string;
  source_page_pdf: number;
  source_page_printed: number | null;
  source_section: string;
  verification_status: string;
}

export interface ManualCategory {
  category_code: string;
  category_title: string;
  page_count: number;
  min_pdf: number;
  max_pdf: number;
}

export interface ManualSection {
  id: string;
  category_code: string;
  category_title: string;
  section_code: string;
  section_title: string;
  content_verbatim: string;
  page_pdf_start: number;
  page_pdf_end: number;
  page_printed_start: number | null;
  page_printed_end: number | null;
  verification_status: string;
}

export interface CommitteeSummary {
  id: string;
  code: string;
  name: string;
  category: string;
  standard_code: string;
  source_page_pdf: number;
  source_page_printed: number | null;
  source_section: string;
  member_count: number;
  duty_count: number;
}

export interface OrgPosition {
  id: string;
  chart_type: string;
  parent_id: string | null;
  position_title: string;
  holder_name: string | null;
  teacher_id: string | null;
  tier_level: number;
  sort_order: number;
  source_page_pdf: number;
  source_page_printed: number | null;
  source_section: string;
  teacher_gred?: string;
  teacher_opsyen?: string;
}

export interface SchoolEvent {
  id: string;
  title: string;
  event_type: string;
  unit_category: string;
  start_date: string | null;
  end_date: string | null;
  date_label_verbatim: string;
  coordinator: string | null;
  secretary: string | null;
  notes: string | null;
  source_page_pdf: number;
  source_page_printed: number | null;
  source_section: string;
  verification_status: string;
}

export interface RagCitation {
  id?: string;
  sourceTable?: string;
  section: string;
  pagePdf: number;
  pagePrinted: number | null;
  excerpt: string;
  formattedCitation?: string;
}

export interface ValidationGateSummary {
  passed: boolean;
  invalidCitationFlag: boolean;
  irrelevantRetrievalFlag: boolean;
  unsupportedClaimFlag: boolean;
  notes: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: RagCitation[];
  formattedCitations?: string[];
  certainty_level?: string;
  statusMaklumat?: string;
  queryType?: string;
  answerType?: string;
  confidenceScore?: number;
  hasConflict?: boolean;
  validationGate?: ValidationGateSummary;
  resolvedSubject?: string | null;
  feedbackSubmitted?: 'MEMBANTU' | 'TIDAK_TEPAT' | 'TIDAK_LENGKAP';
  followUpQuestions?: string[];
  created_at?: string;
}

export interface LetterTemplate {
  id: string;
  name: string;
  code: string;
  subject_template: string;
  body_template: string;
  footer_note: string;
  signatory_name: string;
  signatory_title: string;
}

export interface GeneratedLetter {
  id: string;
  template_id: string;
  teacher_id: string;
  recipient_name: string;
  recipient_jawatan: string;
  portfolio_title: string;
  reference_number: string | null;
  letter_date: string | null;
  subject: string;
  official_duties: string;
  ai_suggested_duties: string | null;
  rendered_body: string;
  status: 'DRAF' | 'MENUNGGU_KELULUSAN' | 'DILULUSKAN' | 'DITOLAK';
  source_page_pdf: number | null;
  source_page_printed: number | null;
  source_section: string | null;
  created_at: string;
  approved_at: string | null;
}

export interface OfficialSourceReference {
  aspect: 'PENGURUSAN' | 'KURIKULUM' | 'HEM' | 'KOKURIKULUM';
  item: string;
  pagePdf: number;
  pagePrinted: number | null;
  section?: string;
}

export interface OfficialLetterData {
  teacherId: string;
  bilManual: number;
  teacherName: string;
  jawatanHakiki: string;
  gred: string;
  rujKami: string;
  tarikh: string;
  pengurusan: string[];
  kurikulum: string[];
  hem: string[];
  kokurikulum: string[];
  aiVerified?: boolean;
  sourceReferences?: OfficialSourceReference[];
}

export interface AdminApproval {
  id: string;
  entity_type: string;
  record_name: string;
  role_or_category: string;
  source_label: string;
  source_page_pdf: number | null;
  source_page_printed: number | null;
  pdf_value: string;
  word_or_alt_value: string | null;
  discrepancy_reason: string | null;
  status: string;
  reviewer_notes: string | null;
  reviewed_at: string | null;
}

export type VerificationCategory =
  | 'SEMUA'
  | 'GURU_STAF'
  | 'CARTA_ORGANISASI'
  | 'JAWATANKUASA'
  | 'PORTFOLIO'
  | 'SENARAI_TUGAS'
  | 'TAKWIM'
  | 'DASAR_KETETAPAN';

export interface DataVerificationItem {
  id: string;
  category: Exclude<VerificationCategory, 'SEMUA'>;
  target_table: string;
  target_id: string | null;
  document_id: string | null;
  document_name: string;
  source_pdf_page: number;
  source_printed_page: number | null;
  source_section: string;
  original_data: string;
  extracted_data: string;
  original_name: string | null;
  verified_name: string | null;
  discrepancy_notes: string | null;
  verification_status: 'Belum disemak' | 'Disahkan' | 'Ditolak' | 'Perlu semakan' | 'PERLU PENGESAHAN';
  verified_by: string | null;
  verified_at: string | null;
  extracted_at: string;
}

export interface IngestionProgressPayload {
  isRunning: boolean;
  activeDocumentId: string | null;
  metrics: {
    totalPages: number;
    processedPages: number;
    unprocessedPages: number;
    teachersCount: number;
    staffCount: number;
    committeesCount: number;
    portfoliosCount: number;
    dutiesCount: number;
    eventsCount: number;
    verifiedDataCount: number;
    unverifiedDataCount: number;
    needsCorrectionCount: number;
  };
  batches: Array<{
    id: string;
    document_id: string;
    file_name: string;
    batch_number: number;
    page_start: number;
    page_end: number;
    total_pages: number;
    processed_pages: number;
    status: string;
    started_at: string | null;
    completed_at: string | null;
    last_error: string | null;
  }>;
  errors: Array<{
    id: string;
    document_id: string;
    file_name: string;
    page_pdf: number | null;
    error_stage: string;
    error_message: string;
    raw_excerpt: string | null;
    resolved: number;
    created_at: string;
  }>;
  documents: Array<{
    id: string;
    title: string;
    file_name: string;
    file_type: string;
    role_type: string;
    total_pages_pdf: number;
    uploaded_at: string;
    verification_status: string;
  }>;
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
  results: Array<{
    id: number;
    name: string;
    passed: boolean;
    details: string;
    durationMs: number;
    flaggedCount: number;
  }>;
  humanReviewDiscrepancies: Array<{
    id: string;
    category: string;
    originalName: string | null;
    verifiedName: string | null;
    sourcePdfPage: number;
    sourcePrintedPage: number | null;
    sourceSection: string;
    status: string;
    reason: string;
  }>;
}

export interface ChatbotFeedbackItem {
  id: string;
  conversation_id: string | null;
  message_id: string | null;
  user_id: string | null;
  user_name: string | null;
  question: string;
  answer_excerpt: string;
  rating: 'MEMBANTU' | 'TIDAK_TEPAT' | 'TIDAK_LENGKAP';
  comment: string | null;
  admin_status: 'BARU' | 'DISEMAK' | 'SELESAI';
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface RetrievalLogItem {
  id: string;
  user_id: string | null;
  conversation_id: string | null;
  question: string;
  query_type: string;
  category_filter: string | null;
  source_ids: string;
  source_tables: string;
  chunk_count: number;
  response_status: string;
  latency_ms: number | null;
  intent_category?: string | null;
  answer_type?: string | null;
  entities_json?: string | null;
  confidence_score?: number | null;
  has_evidence?: number | null;
  has_conflict?: number | null;
  invalid_citation_flag?: number | null;
  irrelevant_retrieval_flag?: number | null;
  unsupported_claim_flag?: number | null;
  admin_review_status?: string | null;
  admin_flag_reason?: string | null;
  answer_excerpt?: string | null;
  citations_json?: string | null;
  created_at: string;
}

export interface ChatbotAnalyticsReport {
  summary: {
    totalQuestions: number;
    answeredWithEvidence: number;
    noEvidenceCount: number;
    conflictQuestionsCount: number;
    invalidCitationCount: number;
    irrelevantRetrievalCount: number;
    unsupportedClaimCount: number;
    flaggedCount: number;
    avgLatencyMs: number;
    avgConfidenceScore: number;
    totalFeedback: number;
    negativeFeedback: number;
  };
  topCategories: Array<{ category: string; count: number }>;
  failedQuestions: Array<{
    question: string;
    category: string;
    responseStatus: string;
    reviewStatus: string | null;
    frequency: number;
    lastAskedAt: string;
  }>;
  recentLogs: RetrievalLogItem[];
}

export interface CustomBenchmarkCase {
  id: string;
  question: string;
  intent_category: string;
  reference_answer: string;
  expected_section: string | null;
  expected_page_pdf: number | null;
  created_by: string | null;
  source_log_id: string | null;
  created_at: string;
}

export interface Benchmark50Report {
  total: number;
  passed: number;
  failed: number;
  metrics: {
    retrievalPrecision: number;
    retrievalRecall: number;
    citationAccuracy: number;
    answerCorrectness: number;
    unsupportedClaimRate: number;
    avgLatencyMs: number;
  };
  byGroup: Array<{
    group: string;
    total: number;
    passed: number;
    accuracyPercent: number;
    avgPrecision: number;
    avgRecall: number;
  }>;
  results: Array<{
    id: number;
    group: string;
    question: string;
    intent: string;
    answerType: string;
    statusMaklumat: string;
    jawapanExcerpt: string;
    formattedCitations: string[];
    retrievalPrecision: number;
    retrievalRecall: number;
    citationValid: boolean;
    answerCorrect: boolean;
    unsupportedClaim: boolean;
    latencyMs: number;
    details: string;
  }>;
}

export interface Phase3ChatbotReport {
  total: number;
  passed: number;
  failed: number;
  accuracyPercent: number;
  results: Array<{
    id: number;
    code: string;
    name: string;
    question: string;
    chatbotAnswer: string;
    referenceAnswer: string;
    statusMaklumat: string;
    sources: Array<{
      section: string;
      pagePdf: number;
      pagePrinted: number | null;
      sourceTable?: string;
    }>;
    passed: boolean;
    details: string;
    durationMs: number;
  }>;
}

export interface TanyaManual21StatsReport {
  total: number;
  passed: number;
  failed: number;
  accuracyPercent: number;
  results: Array<{
    id: number;
    question: string;
    expectedAnswer: string;
    chatbotAnswer: string;
    statusMaklumat: string;
    queryType: string;
    sources: Array<{
      section: string;
      pagePdf: number;
      pagePrinted: number | null;
      sourceTable?: string;
    }>;
    passed: boolean;
    details: string;
    durationMs: number;
  }>;
}

// =========================================================================
// FASA 4: SMART LETTER GENERATOR 1.0 TYPES
// =========================================================================
export type SmartLetterTone =
  | 'RINGKAS_PADAT'
  | 'FORMAL_STANDARD'
  | 'FORMAL_TERPERINCI'
  | 'DIPLOMATIK_SOPAN'
  | 'TEGAS_PROFESIONAL';

export type SmartLetterWorkflowStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'ISSUED'
  | 'ARCHIVED';

export interface SmartLetterHeaderSettings {
  id?: string;
  school_name: string;
  school_code: string;
  address_line_1: string;
  address_line_2: string;
  phone: string;
  email: string;
  website: string;
  slogan_text: string;
  logo_left_path: string;
  logo_right_path: string | null;
  logo_position: 'LEFT' | 'CENTER' | 'DUAL';
  default_ref_mode: 'HANDWRITTEN' | 'AUTO';
  default_font_family: string;
  default_font_size: number;
  default_line_spacing: number;
  margin_top_mm: number;
  margin_bottom_mm: number;
  margin_left_mm: number;
  margin_right_mm: number;
  footer_text: string | null;
}

export interface SmartLetterTemplate {
  id: string;
  name: string;
  code: string;
  category: string;
  description: string | null;
  subject_template: string;
  body_template: string;
  footer_note: string | null;
  signatory_name: string;
  signatory_title: string;
  default_header_mode: 'LEFT' | 'CENTER' | 'DUAL';
  default_ref_mode: 'HANDWRITTEN' | 'AUTO';
  is_locked: number;
  is_default_system: number;
  required_fields?: string[];
  is_active: number;
}

export interface SmartLetterManualSource {
  sourceTable: string;
  section: string;
  pagePdf: number;
  pagePrinted: number | null;
  excerpt: string;
}

export interface SmartLetterRecipientItem {
  id?: string;
  recipientType: 'DALAMAN' | 'LUAR' | 'IBU_BAPA' | 'KUMPULAN';
  name: string;
  jawatan: string;
  organization: string;
  address: string;
  verified: boolean;
  sourcePagePdf?: number | null;
  sourcePagePrinted?: number | null;
}

export interface SmartLetterLayoutConfig {
  headerMode?: 'LEFT' | 'CENTER' | 'DUAL';
  fontFamily?: string;
  fontSize?: number;
  lineSpacing?: number;
  marginTopMm?: number;
  marginBottomMm?: number;
  marginLeftMm?: number;
  marginRightMm?: number;
  textAlignment?: 'LEFT' | 'JUSTIFY';
  showFooter?: boolean;
}

export interface SmartLetterRecord {
  id: string;
  template_id: string | null;
  template_code: string;
  category: string;
  title: string;
  subject: string;
  ref_mode: 'HANDWRITTEN' | 'AUTO';
  reference_number: string | null;
  reference_sequence_id: string | null;
  letter_date: string | null;
  recipient_type: 'DALAMAN' | 'LUAR' | 'IBU_BAPA' | 'KUMPULAN';
  recipients: SmartLetterRecipientItem[];
  recipient_display: string;
  recipient_address: string | null;
  salutation: string;
  opening_text: string;
  paragraphs: string[];
  closing_text: string;
  slogan_block: string;
  signatory_id: string | null;
  signatory_name: string;
  signatory_title: string;
  sk_list: string[];
  attachments: string[];
  layout_config: SmartLetterLayoutConfig;
  manual_sources: SmartLetterManualSource[];
  ai_prompt: string | null;
  tone_used: SmartLetterTone;
  workflow_status: SmartLetterWorkflowStatus;
  validation_warnings: string[];
  is_printed: number;
  printed_count: number;
  current_version: number;
  created_by: string | null;
  created_by_name: string | null;
  approved_by_name?: string | null;
  approved_at?: string | null;
  issued_at?: string | null;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SmartLetterVersion {
  id: string;
  letter_id: string;
  version_number: number;
  change_summary: string;
  created_by_name: string;
  created_at: string;
}

export interface SmartLetterApproval {
  id: string;
  letter_id: string;
  action: string;
  from_status: string;
  to_status: string;
  reviewer_name: string;
  reviewer_role: string;
  notes: string | null;
  created_at: string;
}

export interface SmartLetterComment {
  id: string;
  letter_id: string;
  author_name: string;
  author_role: string;
  comment_text: string;
  resolved: number;
  created_at: string;
}

export interface SmartLetterSignatory {
  id: string;
  teacher_id: string | null;
  full_name: string;
  jawatan_rasmi: string;
  gred: string | null;
  department_scope: string;
  priority_order: number;
  is_default_principal: number;
  is_active: number;
  source_page_pdf?: number | null;
  source_page_printed?: number | null;
}

export interface SmartLetterExternalRecipient {
  id: string;
  recipient_type: string;
  full_name: string;
  title_or_jawatan: string | null;
  organization: string;
  address: string | null;
  email: string | null;
  phone: string | null;
  source_type: string;
  verification_status: string;
}

export interface SmartLetterRecipientGroup {
  code: string;
  label: string;
  members: Array<{
    id: string;
    full_name: string;
    jawatan_hakiki: string;
    source_page_pdf?: number;
    source_page_printed?: number | null;
  }>;
  address: string;
}

export interface SmartLetterReferenceSequence {
  id: string;
  unit_code: string;
  unit_name: string;
  prefix: string;
  year: number;
  last_number: number;
  padding_length: number;
}

export interface SmartLetterDashboardStats {
  stats: {
    totalLetters: number;
    draftCount: number;
    pendingCount: number;
    approvedCount: number;
    issuedCount: number;
    archivedCount: number;
    rejectedCount: number;
    printedLettersCount: number;
    totalPrints: number;
    templatesCount: number;
  };
  byCategory: Array<{ category: string; count: number }>;
  recentLetters: Array<{
    id: string;
    template_code: string;
    category: string;
    title: string;
    subject: string;
    ref_mode: 'HANDWRITTEN' | 'AUTO';
    reference_number: string | null;
    letter_date: string | null;
    recipient_display: string;
    signatory_name: string;
    workflow_status: SmartLetterWorkflowStatus;
    is_printed: number;
    printed_count: number;
    current_version: number;
    created_by_name: string | null;
    created_at: string;
    updated_at: string;
  }>;
  topTemplates: Array<{
    id: string;
    code: string;
    name: string;
    category: string;
    usage_count: number;
  }>;
}

export interface SmartLetterQaReport {
  total: number;
  passed: number;
  failed: number;
  results: Array<{
    id: number;
    name: string;
    passed: boolean;
    details: string;
    durationMs: number;
  }>;
}

export interface ChatbotToLetterContext {
  question: string;
  answerText: string;
  citations: RagCitation[];
}



