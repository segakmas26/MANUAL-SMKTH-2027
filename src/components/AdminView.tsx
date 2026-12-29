import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileSignature,
  FileUp,
  Flag,
  Lock,
  MessageSquareText,
  PauseCircle,
  Play,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  StopCircle,
  Trash2,
  UserCog,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch, downloadAuthenticatedBlob } from '../lib/api';
import type {
  AdminApproval,
  AppRole,
  AuthUser,
  Benchmark50Report,
  ChatbotAnalyticsReport,
  ChatbotFeedbackItem,
  CustomBenchmarkCase,
  DataVerificationItem,
  IngestionProgressPayload,
  Phase2AccuracyReport,
  Phase3ChatbotReport,
  RagCitation,
  RetrievalLogItem,
  SmartLetterQaReport,
  TanyaManual21StatsReport,
  Teacher,
  VerificationCategory,
} from '../types';
import { ManualRefLink, renderTextWithPdfLinks } from './ManualRefLink';

interface AdminViewProps {
  authUser: AuthUser | null;
  onOpenAuth: () => void;
  onRefreshDashboard: () => void;
  onJumpManualPage?: (pagePdf: number) => void;
}

interface AdminOverviewResponse {
  stats: {
    documentsCount: number;
    chunksCount: number;
    pendingApprovals: number;
    verifiedApprovals: number;
    draftLetters: number;
    approvedLetters: number;
  };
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
  approvals: AdminApproval[];
  users: Array<{
    id: string;
    full_name: string;
    email: string;
    role: AppRole;
    created_at: string;
  }>;
  auditLogs: Array<{
    id: string;
    actor_name: string;
    actor_role: string;
    action: string;
    target_type: string;
    details: string;
    created_at: string;
  }>;
}

interface AcceptanceReport {
  total: number;
  passed: number;
  failed: number;
  metrics: {
    teacherExtractionCompleteness: number;
    staffCount: number;
    committeesCount: number;
    manualPagesIndexed: number;
    chunksIndexed: number;
    eventsCount: number;
    discrepanciesFlagged: number;
  };
  results: Array<{
    id: number;
    name: string;
    passed: boolean;
    details: string;
    durationMs: number;
  }>;
}

const VERIFICATION_CATEGORIES: Array<{ id: VerificationCategory; label: string }> = [
  { id: 'SEMUA', label: 'Semua Kategori' },
  { id: 'GURU_STAF', label: '1. Guru dan Staf' },
  { id: 'CARTA_ORGANISASI', label: '2. Carta Organisasi' },
  { id: 'JAWATANKUASA', label: '3. Jawatankuasa' },
  { id: 'PORTFOLIO', label: '4. Portfolio' },
  { id: 'SENARAI_TUGAS', label: '5. Senarai Tugas' },
  { id: 'TAKWIM', label: '6. Takwim' },
  { id: 'DASAR_KETETAPAN', label: '7. Dasar & Ketetapan' },
];

const EXPORT_CATEGORIES: Array<{
  key: 'teachers' | 'staff' | 'committees' | 'portfolios' | 'duties' | 'events' | 'orgchart';
  title: string;
  desc: string;
}> = [
  { key: 'teachers', title: '1. Senarai Guru (51)', desc: 'Nama asal, verified_name, gred, opsyen, bidang & rujukan halaman.' },
  { key: 'staff', title: '2. Staf Sokongan (AKP & PPM)', desc: 'Rekod penuh staf sokongan termasuk rekod PPKI.' },
  { key: 'committees', title: '3. Jawatankuasa & Ahli', desc: 'Semua jawatankuasa, peranan ahli & original_name verbatim.' },
  { key: 'portfolios', title: '4. Portfolio Guru', desc: 'Pemetaan portfolio individu merentas unit pentadbiran.' },
  { key: 'duties', title: '5. Senarai Tugas Rasmi', desc: 'Senarai tugasan bernombor mengikut jawatankuasa.' },
  { key: 'events', title: '6. Takwim Sekolah 2027', desc: 'Tarikh mula/tamat, label asal, unit & penyelaras.' },
  { key: 'orgchart', title: '7. Carta Organisasi', desc: 'Hierarki jawatan, melapor kepada & pemegang jawatan.' },
];

export const AdminView: React.FC<AdminViewProps> = ({
  authUser,
  onOpenAuth,
  onRefreshDashboard,
  onJumpManualPage,
}) => {
  const isAdmin =
    authUser &&
    (authUser.role === 'SUPER_ADMIN' || authUser.role === 'ADMIN' || authUser.role === 'PENTADBIR');
  const [subTab, setSubTab] = useState<
    'progress' | 'verification' | 'export' | 'chatbotFeedback' | 'tests' | 'ingestion' | 'users' | 'appointmentLetters' | 'audit'
  >('progress');

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [selectedApproval, setSelectedApproval] = useState<AdminApproval | null>(null);
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [docRoleType, setDocRoleType] = useState<'VERIFICATION' | 'CANONICAL'>('VERIFICATION');
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Phase 2 Ingestion Progress state
  const [progress, setProgress] = useState<IngestionProgressPayload | null>(null);
  const [batchFile, setBatchFile] = useState<File | null>(null);
  const [batchDocRole, setBatchDocRole] = useState<'VERIFICATION' | 'CANONICAL'>('VERIFICATION');
  const [batchSize, setBatchSize] = useState(10);
  const [useAiBatch, setUseAiBatch] = useState(false);
  const [ingestionBusy, setIngestionBusy] = useState(false);

  // Phase 2 Verification Center state
  const [verifCategory, setVerifCategory] = useState<VerificationCategory>('SEMUA');
  const [verifStatusFilter, setVerifStatusFilter] = useState<string>('SEMUA');
  const [verifSearch, setVerifSearch] = useState('');
  const [verifItems, setVerifItems] = useState<DataVerificationItem[]>([]);
  const [verifSummary, setVerifSummary] = useState<Array<{ category: string; total: number; verified: number; pending: number }>>([]);
  const [selectedVerif, setSelectedVerif] = useState<DataVerificationItem | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editExtractedData, setEditExtractedData] = useState('');
  const [editVerifiedName, setEditVerifiedName] = useState('');
  const [verifNotes, setVerifNotes] = useState('');
  const [sourceModal, setSourceModal] = useState<{
    item: DataVerificationItem;
    rawPageText: string;
    pageMeta: Record<string, unknown> | null;
  } | null>(null);

  // Tests state (Phase 1, 2 & 3)
  const [testReport, setTestReport] = useState<AcceptanceReport | null>(null);
  const [runningTests, setRunningTests] = useState(false);
  const [phase2Report, setPhase2Report] = useState<Phase2AccuracyReport | null>(null);
  const [runningPhase2Tests, setRunningPhase2Tests] = useState(false);
  const [phase3Report, setPhase3Report] = useState<Phase3ChatbotReport | null>(null);
  const [runningPhase3Tests, setRunningPhase3Tests] = useState(false);
  const [stats21Report, setStats21Report] = useState<TanyaManual21StatsReport | null>(null);
  const [runningStats21Tests, setRunningStats21Tests] = useState(false);
  const [exportBusyKey, setExportBusyKey] = useState<string | null>(null);

  // Phase 3 Chatbot Feedback, Analytics 2.1 & Retrieval Logs state
  const [chatFeedbackItems, setChatFeedbackItems] = useState<ChatbotFeedbackItem[]>([]);
  const [retrievalLogs, setRetrievalLogs] = useState<RetrievalLogItem[]>([]);
  const [chatAnalytics, setChatAnalytics] = useState<ChatbotAnalyticsReport | null>(null);
  const [customTestCases, setCustomTestCases] = useState<CustomBenchmarkCase[]>([]);
  const [inspectedLog, setInspectedLog] = useState<RetrievalLogItem | null>(null);
  const [flagReason, setFlagReason] = useState('');
  const [newTestRefAnswer, setNewTestRefAnswer] = useState('');
  const [newTestPagePdf, setNewTestPagePdf] = useState('');
  const [logActionBusy, setLogActionBusy] = useState(false);

  // TANYA MANUAL AI 2.1 50+ Question Benchmark state
  const [benchmarkReport, setBenchmarkReport] = useState<Benchmark50Report | null>(null);
  const [runningBenchmark, setRunningBenchmark] = useState(false);
  const [benchmarkGroupFilter, setBenchmarkGroupFilter] = useState<string>('SEMUA');

  // Fasa 4 Smart Letter Generator 1.0 QA (16 Tests)
  const [phase4QaReport, setPhase4QaReport] = useState<SmartLetterQaReport | null>(null);
  const [runningPhase4Qa, setRunningPhase4Qa] = useState(false);

  // Bulk 2027 Official Appointment Letters state
  const [letterTeachers, setLetterTeachers] = useState<Teacher[]>([]);
  const [loadingLetterTeachers, setLoadingLetterTeachers] = useState(false);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([]);
  const [letterSearch, setLetterSearch] = useState('');
  const [bulkLetterFormat, setBulkLetterFormat] = useState<'pdf-merged' | 'pdf' | 'docx'>('pdf-merged');
  const [bulkLetterRuj, setBulkLetterRuj] = useState('');
  const [bulkLetterTarikh, setBulkLetterTarikh] = useState('');
  const [downloadingBulkLetters, setDownloadingBulkLetters] = useState(false);

  const loadOverview = async () => {
    if (!isAdmin) return;
    try {
      const res = await apiFetch<AdminOverviewResponse>('/api/admin/overview');
      setOverview(res);
      if (res.approvals[0] && !selectedApproval) {
        setSelectedApproval(res.approvals[0]);
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memuatkan panel admin.');
    }
  };

  const loadProgress = async () => {
    if (!isAdmin) return;
    try {
      const res = await apiFetch<IngestionProgressPayload>('/api/admin/phase2/progress');
      setProgress(res);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memuatkan kemajuan ekstraksi.');
    }
  };

  const loadVerification = async (
    cat: VerificationCategory = verifCategory,
    st: string = verifStatusFilter,
    q: string = verifSearch
  ) => {
    if (!isAdmin) return;
    try {
      const qs = new URLSearchParams();
      if (cat && cat !== 'SEMUA') qs.set('category', cat);
      if (st && st !== 'SEMUA') qs.set('status', st);
      if (q.trim()) qs.set('q', q.trim());
      const res = await apiFetch<{
        items: DataVerificationItem[];
        summaryByCategory: Array<{ category: string; total: number; verified: number; pending: number }>;
      }>(`/api/admin/verification?${qs.toString()}`);
      setVerifItems(res.items);
      setVerifSummary(res.summaryByCategory);
      if (res.items.length > 0 && (!selectedVerif || !res.items.some((x) => x.id === selectedVerif.id))) {
        const first = res.items[0];
        setSelectedVerif(first);
        setEditExtractedData(first.extracted_data);
        setEditVerifiedName(first.verified_name || '');
        setEditMode(false);
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memuatkan Pusat Pengesahan Data.');
    }
  };

  const loadChatbotMonitoring = async () => {
    if (!isAdmin) return;
    try {
      const [fbRes, logRes, analyticsRes, tcRes] = await Promise.all([
        apiFetch<{ items: ChatbotFeedbackItem[] }>('/api/admin/chatbot/feedback'),
        apiFetch<{ logs: RetrievalLogItem[] }>('/api/admin/chatbot/logs'),
        apiFetch<ChatbotAnalyticsReport>('/api/admin/chatbot/analytics'),
        apiFetch<{ items: CustomBenchmarkCase[] }>('/api/admin/chatbot/test-cases'),
      ]);
      setChatFeedbackItems(fbRes.items);
      setRetrievalLogs(logRes.logs);
      setChatAnalytics(analyticsRes);
      setCustomTestCases(tcRes.items);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memuatkan log, analitik & maklum balas chatbot.');
    }
  };

  const loadAppointmentTeachers = async () => {
    if (!isAdmin) return;
    setLoadingLetterTeachers(true);
    try {
      const res = await apiFetch<{ teachers: Teacher[] }>('/api/directory?sort=bil');
      setLetterTeachers(res.teachers);
      setSelectedTeacherIds((prev) =>
        prev.length > 0 ? prev.filter((id) => res.teachers.some((t) => t.id === id)) : res.teachers.map((t) => t.id)
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memuatkan senarai guru.');
    } finally {
      setLoadingLetterTeachers(false);
    }
  };

  useEffect(() => {
    loadOverview();
    loadProgress();
    loadVerification();
    loadChatbotMonitoring();
    loadAppointmentTeachers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser]);

  // Poll progress every 1.5s while a phased ingestion batch job is running
  useEffect(() => {
    if (!isAdmin || !progress?.isRunning) return;
    const timer = setInterval(() => {
      void loadProgress();
    }, 1500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, progress?.isRunning]);

  if (!isAdmin) {
    return (
      <div className="border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
        <Lock className="mx-auto h-10 w-10 text-amber-600 dark:text-amber-400" />
        <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
          Akses Terhad — Pengurusan Admin (RBAC)
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-600 dark:text-slate-300">
          Modul Ekstraksi Berperingkat, Pusat Pengesahan Data 7 Kategori, Eksport Data (XLSX/CSV/JSON), Pengurusan Pengguna, Log Audit dan Ujian Ketepatan Sistem hanya dibuka kepada peranan PENTADBIR atau SUPER ADMIN.
        </p>
        <button
          onClick={onOpenAuth}
          className="mt-5 bg-[#0C1F44] px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-800"
        >
          Log Masuk / Aktifkan Akaun Admin
        </button>
      </div>
    );
  }

  // Phase 2 Ingestion Handlers
  const handleStartIngestion = async () => {
    setIngestionBusy(true);
    setFeedback('');
    try {
      const fd = new FormData();
      fd.append('batchSize', String(batchSize));
      fd.append('useAiEnrichment', String(useAiBatch));
      fd.append('roleType', batchDocRole);
      if (batchFile) {
        fd.append('file', batchFile);
      }
      const res = await apiFetch<{
        documentId: string;
        docName: string;
        totalPages: number;
        batchCount: number;
        conflictsFound: number;
      }>('/api/admin/phase2/ingestion/start', {
        method: 'POST',
        body: fd,
      });
      setFeedback(
        `Ekstraksi berperingkat dimulakan untuk "${res.docName}" (${res.totalPages} halaman dalam ${res.batchCount} kelompok).${
          res.conflictsFound > 0 ? ` ${res.conflictsFound} perbezaan dikesan ke Pusat Pengesahan.` : ''
        }`
      );
      setBatchFile(null);
      await loadProgress();
      await loadVerification();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memulakan ekstraksi.');
    } finally {
      setIngestionBusy(false);
    }
  };

  const handleResumeIngestion = async () => {
    setIngestionBusy(true);
    try {
      const res = await apiFetch<{ documentId: string; resumedBatches: number }>('/api/admin/phase2/ingestion/resume', {
        method: 'POST',
        body: JSON.stringify({ documentId: progress?.activeDocumentId || undefined }),
      });
      setFeedback(
        res.resumedBatches > 0
          ? `Menyambung semula ${res.resumedBatches} kelompok pemprosesan yang belum selesai.`
          : 'Semua kelompok bagi dokumen aktif telah pun selesai diproses.'
      );
      await loadProgress();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menyambung pemprosesan.');
    } finally {
      setIngestionBusy(false);
    }
  };

  const handleStopIngestion = async () => {
    setIngestionBusy(true);
    try {
      await apiFetch('/api/admin/phase2/ingestion/stop', {
        method: 'POST',
        body: JSON.stringify({ documentId: progress?.activeDocumentId || undefined }),
      });
      setFeedback('Arahan HENTIKAN dihantar. Pemprosesan kelompok dijeda dengan selamat tanpa kehilangan rekod.');
      await loadProgress();
    } finally {
      setIngestionBusy(false);
    }
  };

  // Phase 2 Verification Handlers
  const handleSelectVerifItem = (item: DataVerificationItem) => {
    setSelectedVerif(item);
    setEditExtractedData(item.extracted_data);
    setEditVerifiedName(item.verified_name || '');
    setVerifNotes('');
    setEditMode(false);
  };

  const handleVerifAction = async (action: 'SAHKAN' | 'TOLAK' | 'EDIT' | 'PERLU_SEMAKAN') => {
    if (!selectedVerif) return;
    try {
      const res = await apiFetch<{ item: DataVerificationItem }>(`/api/admin/verification/${selectedVerif.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          action,
          extractedData: editExtractedData,
          verifiedName: editVerifiedName,
          notes: verifNotes,
        }),
      });
      setSelectedVerif(res.item);
      setEditMode(false);
      setFeedback(`Rekod berjaya dikemaskini (${action} → ${res.item.verification_status}). Nama asal dikekalkan.`);
      await Promise.all([loadVerification(), loadProgress()]);
      onRefreshDashboard();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal mengemas kini pengesahan.');
    }
  };

  const handleViewSource = async (item: DataVerificationItem) => {
    try {
      const res = await apiFetch<{
        item: DataVerificationItem;
        rawPageText: string;
        pageMeta: Record<string, unknown> | null;
      }>(`/api/admin/verification/${item.id}/source`);
      setSourceModal(res);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memuatkan sumber halaman.');
    }
  };

  // Export Handler
  const handleExport = async (
    category: 'teachers' | 'staff' | 'committees' | 'portfolios' | 'duties' | 'events' | 'orgchart',
    format: 'xlsx' | 'csv' | 'json'
  ) => {
    const busyKey = `${category}-${format}`;
    setExportBusyKey(busyKey);
    try {
      await downloadAuthenticatedBlob(
        `/api/admin/export/${category}?format=${format}`,
        `SMKTH2027_${category}.${format}`
      );
      setFeedback(`Fail eksport ${category.toUpperCase()} (${format.toUpperCase()}) berjaya dimuat turun.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal mengeksport data.');
    } finally {
      setExportBusyKey(null);
    }
  };

  // Phase 1 Upload & Conflict handlers
  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setFeedback('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('roleType', docRoleType);
      fd.append('title', file.name);
      const res = await apiFetch<{
        fileName: string;
        pagesExtracted: number;
        charactersExtracted: number;
        conflictsFound: number;
      }>('/api/admin/ingest', {
        method: 'POST',
        body: fd,
      });
      setFeedback(
        `Berjaya memuat naik ${res.fileName}: ${res.pagesExtracted} bahagian/halaman diekstrak, ${res.conflictsFound} perbezaan baharu dikesan dalam Jadual Semakan.`
      );
      setFile(null);
      await loadOverview();
      onRefreshDashboard();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Muat naik gagal.');
    } finally {
      setUploading(false);
    }
  };

  const handleReviewStatus = async (status: string) => {
    if (!selectedApproval) return;
    await apiFetch(`/api/admin/approvals/${selectedApproval.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reviewerNotes }),
    });
    setFeedback(`Rekod "${selectedApproval.record_name}" dikemaskini kepada: ${status}.`);
    setReviewerNotes('');
    await loadOverview();
    onRefreshDashboard();
  };

  const handleRoleChange = async (userId: string, role: string) => {
    try {
      await apiFetch(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      setFeedback('Peranan pengguna berjaya dikemas kini.');
      loadOverview();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal mengubah peranan.');
    }
  };

  const handleRunTests = async () => {
    setRunningTests(true);
    try {
      const rep = await apiFetch<AcceptanceReport>('/api/admin/tests/run', { method: 'POST' });
      setTestReport(rep);
      loadOverview();
    } finally {
      setRunningTests(false);
    }
  };

  const handleRunPhase2Tests = async () => {
    setRunningPhase2Tests(true);
    try {
      const rep = await apiFetch<Phase2AccuracyReport>('/api/admin/phase2/tests/run', { method: 'POST' });
      setPhase2Report(rep);
      loadOverview();
    } finally {
      setRunningPhase2Tests(false);
    }
  };

  const handleRunPhase3Tests = async () => {
    setRunningPhase3Tests(true);
    try {
      const rep = await apiFetch<Phase3ChatbotReport>('/api/admin/phase3/tests/run', { method: 'POST' });
      setPhase3Report(rep);
      void loadOverview();
    } finally {
      setRunningPhase3Tests(false);
    }
  };

  const handleRunStats21Tests = async () => {
    setRunningStats21Tests(true);
    try {
      const rep = await apiFetch<TanyaManual21StatsReport>('/api/admin/phase3/statistics-tests/run', { method: 'POST' });
      setStats21Report(rep);
      void loadOverview();
    } finally {
      setRunningStats21Tests(false);
    }
  };

  const handleRunBenchmark50 = async () => {
    setRunningBenchmark(true);
    try {
      const rep = await apiFetch<Benchmark50Report>('/api/admin/phase3/benchmark/run', { method: 'POST' });
      setBenchmarkReport(rep);
      setBenchmarkGroupFilter('SEMUA');
      void loadOverview();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menjalankan suite benchmark 50+ soalan.');
    } finally {
      setRunningBenchmark(false);
    }
  };

  const handleRunPhase4Qa = async () => {
    setRunningPhase4Qa(true);
    try {
      const rep = await apiFetch<SmartLetterQaReport>('/api/admin/phase4/tests/run', { method: 'POST' });
      setPhase4QaReport(rep);
      void loadOverview();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menjalankan suite ujian QA Smart Letter.');
    } finally {
      setRunningPhase4Qa(false);
    }
  };

  const handleOpenLogInspector = (log: RetrievalLogItem) => {
    setInspectedLog(log);
    setFlagReason(log.admin_flag_reason || '');
    setNewTestRefAnswer(log.answer_excerpt || '');
    try {
      const parsed = JSON.parse(log.citations_json || '[]') as RagCitation[];
      setNewTestPagePdf(parsed[0]?.pagePdf ? String(parsed[0].pagePdf) : '');
    } catch {
      setNewTestPagePdf('');
    }
  };

  const handleFlagLog = async (logId: string, status: 'FLAGGED' | 'RESOLVED' | 'OK') => {
    setLogActionBusy(true);
    try {
      const res = await apiFetch<{ log: RetrievalLogItem }>(`/api/admin/chatbot/logs/${logId}/flag`, {
        method: 'POST',
        body: JSON.stringify({ status, reason: flagReason }),
      });
      setInspectedLog(res.log);
      setFeedback(`Status semakan log dikemaskini kepada ${status}.`);
      await loadChatbotMonitoring();
      void loadOverview();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menandakan log.');
    } finally {
      setLogActionBusy(false);
    }
  };

  const handleSaveLogAsTestCase = async (log: RetrievalLogItem) => {
    if (!newTestRefAnswer.trim()) {
      setFeedback('Sila masukkan jawapan rujukan terlebih dahulu sebelum menyimpan kes ujian.');
      return;
    }
    setLogActionBusy(true);
    try {
      let firstSection: string | undefined;
      try {
        const parsed = JSON.parse(log.citations_json || '[]') as RagCitation[];
        firstSection = parsed[0]?.section;
      } catch {
        firstSection = undefined;
      }
      await apiFetch('/api/admin/chatbot/test-cases', {
        method: 'POST',
        body: JSON.stringify({
          question: log.question,
          intentCategory: log.intent_category || log.query_type,
          referenceAnswer: newTestRefAnswer.trim(),
          expectedSection: firstSection,
          expectedPagePdf: newTestPagePdf ? Number(newTestPagePdf) : undefined,
          sourceLogId: log.id,
        }),
      });
      setFeedback(`Soalan "${log.question}" telah disimpan ke suite kes ujian benchmark tersuai.`);
      await loadChatbotMonitoring();
      void loadOverview();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menyimpan kes ujian.');
    } finally {
      setLogActionBusy(false);
    }
  };

  const handleDeleteCustomTestCase = async (id: string) => {
    try {
      await apiFetch(`/api/admin/chatbot/test-cases/${id}`, { method: 'DELETE' });
      setFeedback('Kes ujian tersuai dipadamkan.');
      await loadChatbotMonitoring();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memadam kes ujian.');
    }
  };

  const handleUpdateChatbotFeedbackStatus = async (id: string, adminStatus: 'BARU' | 'DISEMAK' | 'SELESAI') => {
    try {
      await apiFetch(`/api/admin/chatbot/feedback/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ adminStatus }),
      });
      setFeedback(`Status maklum balas chatbot dikemaskini kepada ${adminStatus}. Data manual asal kekal tidak berubah.`);
      void loadChatbotMonitoring();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal mengemas kini maklum balas.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1">
          {[
            { id: 'progress', label: 'Kemajuan Ekstraksi (Modul 7)' },
            { id: 'verification', label: 'Pusat Pengesahan Data (7 Kategori)' },
            { id: 'export', label: 'Eksport Data (XLSX/CSV/JSON)' },
            { id: 'chatbotFeedback', label: 'Maklum Balas & Log Chatbot' },
            { id: 'tests', label: 'Ujian Ketepatan (Fasa 1, 2 & 3)' },
            { id: 'ingestion', label: 'Semakan Konflik PDF vs Word' },
            { id: 'users', label: 'Pengguna & RBAC' },
            { id: 'appointmentLetters', label: 'Surat Lantikan Guru 2027' },
            { id: 'audit', label: 'Log Audit' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-[#0C1F44] text-white'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {progress && (
          <div className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
            Halaman: {progress.metrics.processedPages}/{progress.metrics.totalPages} · Belum Disahkan:{' '}
            {progress.metrics.unverifiedDataCount}
          </div>
        )}
      </div>

      {feedback && (
        <div className="border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-200">
          {feedback}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: EXTRACTION PROGRESS DASHBOARD (MODUL 1 & MODUL 7)              */}
      {/* ===================================================================== */}
      {subTab === 'progress' && progress && (
        <div className="space-y-4">
          {/* 12 Live Progress & Entity Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Jumlah Halaman', value: progress.metrics.totalPages, accent: 'text-slate-900 dark:text-white' },
              { label: 'Halaman Diproses', value: progress.metrics.processedPages, accent: 'text-blue-700 dark:text-blue-400' },
              { label: 'Belum Diproses', value: progress.metrics.unprocessedPages, accent: 'text-amber-700 dark:text-amber-400' },
              { label: 'Jumlah Guru', value: progress.metrics.teachersCount, accent: 'text-slate-900 dark:text-white' },
              { label: 'Jumlah Staf', value: progress.metrics.staffCount, accent: 'text-slate-900 dark:text-white' },
              { label: 'Jawatankuasa', value: progress.metrics.committeesCount, accent: 'text-slate-900 dark:text-white' },
              { label: 'Jumlah Portfolio', value: progress.metrics.portfoliosCount, accent: 'text-slate-900 dark:text-white' },
              { label: 'Senarai Tugas', value: progress.metrics.dutiesCount, accent: 'text-slate-900 dark:text-white' },
              { label: 'Aktiviti Takwim', value: progress.metrics.eventsCount, accent: 'text-slate-900 dark:text-white' },
              { label: 'Data Disahkan', value: progress.metrics.verifiedDataCount, accent: 'text-emerald-700 dark:text-emerald-400' },
              { label: 'Belum Disahkan', value: progress.metrics.unverifiedDataCount, accent: 'text-amber-700 dark:text-amber-400' },
              { label: 'Perlu Pembetulan', value: progress.metrics.needsCorrectionCount, accent: 'text-red-700 dark:text-red-400' },
            ].map((card) => (
              <div
                key={card.label}
                className="border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {card.label}
                </div>
                <div className={`mt-1 font-mono-tabular text-2xl font-bold ${card.accent}`}>{card.value}</div>
              </div>
            ))}
          </div>

          {/* Phased Batch Control Panel */}
          <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Activity className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                  Enjin Ingesti & Ekstraksi Berperingkat Mengikut Julat Halaman (Sehingga 339+ Halaman)
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Setiap kelompok halaman diproses secara berperingkat, disemak integriti nama (original_name vs verified_name), dan disimpan ke pangkalan data tanpa rekod berganda.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleStartIngestion}
                  disabled={ingestionBusy}
                  className="inline-flex items-center gap-1.5 bg-[#0C1F44] px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  MULA EKSTRAKSI
                </button>
                <button
                  onClick={handleResumeIngestion}
                  disabled={ingestionBusy}
                  className="inline-flex items-center gap-1.5 bg-[#1D4ED8] px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  SAMBUNG PEMPROSESAN
                </button>
                <button
                  onClick={handleStopIngestion}
                  disabled={ingestionBusy}
                  className="inline-flex items-center gap-1.5 bg-red-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  <StopCircle className="h-3.5 w-3.5" />
                  HENTIKAN
                </button>
                <button
                  onClick={() => setSubTab('verification')}
                  className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  SEMAK DATA
                </button>
                <button
                  onClick={() => setSubTab('export')}
                  className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Download className="h-3.5 w-3.5 text-blue-700" />
                  EKSPORT DATA
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4 dark:border-slate-800">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Fail PDF / Word Pilihan (Kosong = PDF Kanonik 281 hlm)
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setBatchFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:mr-2 file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-semibold dark:text-slate-300 dark:file:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Peranan Dokumen
                </label>
                <select
                  value={batchDocRole}
                  onChange={(e) => setBatchDocRole(e.target.value as 'VERIFICATION' | 'CANONICAL')}
                  className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="VERIFICATION">Dokumen Semakan Silang (Word/PDF)</option>
                  <option value="CANONICAL">Dokumen Kanonik Utama</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Saiz Kelompok Halaman
                </label>
                <select
                  value={batchSize}
                  onChange={(e) => setBatchSize(Number(e.target.value))}
                  className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value={10}>10 halaman / kelompok</option>
                  <option value={20}>20 halaman / kelompok</option>
                  <option value={30}>30 halaman / kelompok</option>
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={useAiBatch}
                    onChange={(e) => setUseAiBatch(e.target.checked)}
                    className="h-4 w-4"
                  />
                  Aktifkan Pengesanan AI Gemini Berperingkat
                </label>
              </div>
            </div>
          </div>

          {/* Batches & Error Log */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="overflow-x-auto border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800">
                <span>Kelompok Pemprosesan (extraction_batches)</span>
                {progress.isRunning && (
                  <span className="font-mono-tabular text-blue-700 dark:text-blue-400">SEDANG DIPROSES...</span>
                )}
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                    <th className="px-3 py-2 font-semibold">#</th>
                    <th className="px-3 py-2 font-semibold">DOKUMEN</th>
                    <th className="px-3 py-2 font-semibold">JULAT HALAMAN</th>
                    <th className="px-3 py-2 font-semibold">DIPROSES</th>
                    <th className="px-3 py-2 font-semibold">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {progress.batches.map((b) => (
                    <tr key={b.id}>
                      <td className="px-3 py-2 font-mono-tabular">{b.batch_number}</td>
                      <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">{b.file_name}</td>
                      <td className="px-3 py-2 font-mono-tabular">
                        <ManualRefLink
                          pagePdf={b.page_start}
                          onJumpManualPage={onJumpManualPage}
                          className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          m/s {b.page_start} – {b.page_end}
                        </ManualRefLink>
                      </td>
                      <td className="px-3 py-2 font-mono-tabular">
                        {b.processed_pages}/{b.total_pages}
                      </td>
                      <td className="px-3 py-2 font-mono-tabular font-bold">
                        <span
                          className={
                            b.status === 'COMPLETED'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : b.status === 'RUNNING'
                              ? 'text-blue-700 dark:text-blue-400'
                              : b.status === 'FAILED'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border border-slate-200 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800">
                Log Semakan OCR / Ralat Ekstraksi ({progress.errors.length})
              </div>
              <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
                {progress.errors.length === 0 ? (
                  <p className="p-4 text-slate-500">Tiada ralat ekstraksi direkodkan.</p>
                ) : (
                  progress.errors.map((err) => (
                    <div key={err.id} className="p-3.5">
                      <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                        <span className="font-bold text-amber-700 dark:text-amber-400">{err.error_stage}</span>
                        <ManualRefLink
                          pagePdf={err.page_pdf}
                          onJumpManualPage={onJumpManualPage}
                          className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          PDF m/s {err.page_pdf ?? '-'}
                        </ManualRefLink>
                      </div>
                      <p className="mt-1 text-slate-800 dark:text-slate-200">{err.error_message}</p>
                      {err.raw_excerpt && (
                        <p className="mt-1 truncate font-mono-tabular text-[11px] text-slate-500">
                          "{err.raw_excerpt}"
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: PUSAT PENGESAHAN DATA (MODUL 4 — 7 KATEGORI)                  */}
      {/* ===================================================================== */}
      {subTab === 'verification' && (
        <div className="space-y-4">
          {/* 7 Category Tabs + Filters */}
          <div className="space-y-3 border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap gap-1.5">
              {VERIFICATION_CATEGORIES.map((cat) => {
                const stat = verifSummary.find((s) => s.category === cat.id);
                return (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setVerifCategory(cat.id);
                      void loadVerification(cat.id, verifStatusFilter, verifSearch);
                    }}
                    className={`border px-2.5 py-1.5 text-xs font-semibold ${
                      verifCategory === cat.id
                        ? 'border-[#0C1F44] bg-[#0C1F44] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {cat.label}
                    {stat ? ` (${stat.pending} semak / ${stat.total})` : ''}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={verifSearch}
                  onChange={(e) => setVerifSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void loadVerification(verifCategory, verifStatusFilter, verifSearch);
                  }}
                  placeholder="Cari nama guru, seksyen, atau kandungan data..."
                  className="w-full border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <select
                value={verifStatusFilter}
                onChange={(e) => {
                  setVerifStatusFilter(e.target.value);
                  void loadVerification(verifCategory, e.target.value, verifSearch);
                }}
                className="border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="SEMUA">Semua Status</option>
                <option value="PERLU PENGESAHAN">PERLU PENGESAHAN</option>
                <option value="Belum disemak">Belum disemak</option>
                <option value="Perlu semakan">Perlu semakan</option>
                <option value="Disahkan">Disahkan</option>
                <option value="Ditolak">Ditolak</option>
              </select>
              <button
                onClick={() => void loadVerification(verifCategory, verifStatusFilter, verifSearch)}
                className="bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Tapis Rekod
              </button>
            </div>
          </div>

          {/* Master-Detail Verification Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="overflow-x-auto border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                    <th className="px-3 py-2.5 font-semibold">DATA ASAL & NAMA</th>
                    <th className="px-3 py-2.5 font-semibold">DOKUMEN & HALAMAN</th>
                    <th className="px-3 py-2.5 font-semibold">STATUS</th>
                    <th className="px-3 py-2.5 font-semibold">PEGAWAI / TARIKH</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {verifItems.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                        Tiada rekod pengesahan sepadan dengan penapis semasa.
                      </td>
                    </tr>
                  ) : (
                    verifItems.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => handleSelectVerifItem(item)}
                        className={`cursor-pointer ${
                          selectedVerif?.id === item.id
                            ? 'bg-blue-50 dark:bg-blue-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {item.original_name || item.source_section}
                          </div>
                          <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                            {item.original_data}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono-tabular text-[11px] text-slate-500">
                          <div>{item.document_name}</div>
                          <div>
                            <ManualRefLink
                              pagePdf={item.source_pdf_page}
                              onJumpManualPage={onJumpManualPage}
                              className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                            >
                              PDF {item.source_pdf_page} · Bercetak {item.source_printed_page ?? '-'}
                            </ManualRefLink>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
                          <span
                            className={
                              item.verification_status === 'Disahkan'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : item.verification_status === 'Ditolak'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {item.verification_status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono-tabular text-[11px] text-slate-500">
                          <div>{item.verified_by || '-'}</div>
                          <div>{item.extracted_at.slice(0, 10)}</div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Right Detail & Actions Panel */}
            <div className="border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              {selectedVerif ? (
                <div className="space-y-3.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono-tabular text-[11px] font-bold uppercase text-blue-700 dark:text-blue-400">
                        {selectedVerif.category} · {selectedVerif.verification_status}
                      </span>
                      <h4 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                        {selectedVerif.source_section}
                      </h4>
                      <div className="font-mono-tabular text-[11px] text-slate-500">
                        {selectedVerif.document_name} ·{' '}
                        <ManualRefLink
                          pagePdf={selectedVerif.source_pdf_page}
                          onJumpManualPage={onJumpManualPage}
                          showIcon
                          className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          PDF m/s {selectedVerif.source_pdf_page} · Bercetak m/s{' '}
                          {selectedVerif.source_printed_page ?? '-'}
                        </ManualRefLink>
                      </div>
                    </div>
                    <button
                      onClick={() => void handleViewSource(selectedVerif)}
                      className="inline-flex shrink-0 items-center gap-1 border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <Eye className="h-3.5 w-3.5 text-blue-700" />
                      LIHAT SUMBER
                    </button>
                  </div>

                  {/* Name Integrity Block */}
                  {(selectedVerif.original_name || selectedVerif.verified_name) && (
                    <div className="grid grid-cols-1 gap-2 border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/40">
                      <div>
                        <span className="text-[11px] font-bold text-slate-500">
                          original_name (Kunci Kekal Sumber Asal):
                        </span>
                        <div className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                          {selectedVerif.original_name}
                        </div>
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-slate-500">
                          verified_name (Diisi Hanya Selepas Pengesahan):
                        </span>
                        {editMode ? (
                          <input
                            type="text"
                            value={editVerifiedName}
                            onChange={(e) => setEditVerifiedName(e.target.value)}
                            placeholder="Nama rasmi yang disahkan..."
                            className="mt-1 w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                          />
                        ) : (
                          <div className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                            {selectedVerif.verified_name || 'Belum disahkan (NULL)'}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                    <div className="font-bold text-slate-700 dark:text-slate-200">Data Asal Dokumen</div>
                    <p className="mt-1 whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                      {selectedVerif.original_data}
                    </p>
                  </div>

                  <div className="border border-blue-200 bg-blue-50/40 p-3 dark:border-blue-900/50 dark:bg-blue-950/20">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-blue-800 dark:text-blue-300">Data Hasil Ekstraksi</span>
                      <button
                        onClick={() => setEditMode((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline dark:text-blue-400"
                      >
                        <Edit3 className="h-3 w-3" />
                        {editMode ? 'Batal Edit' : 'EDIT'}
                      </button>
                    </div>
                    {editMode ? (
                      <textarea
                        rows={3}
                        value={editExtractedData}
                        onChange={(e) => setEditExtractedData(e.target.value)}
                        className="mt-1.5 w-full border border-slate-300 bg-white p-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                      />
                    ) : (
                      <p className="mt-1 whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                        {selectedVerif.extracted_data}
                      </p>
                    )}
                  </div>

                  {selectedVerif.discrepancy_notes && (
                    <div className="border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                      <strong>Nota / Percanggahan:</strong> {selectedVerif.discrepancy_notes}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Catatan Pegawai Pengesah
                    </label>
                    <input
                      type="text"
                      value={verifNotes}
                      onChange={(e) => setVerifNotes(e.target.value)}
                      placeholder="Masukkan sebab pengesahan/penolakan/pembetulan..."
                      className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => void handleVerifAction('SAHKAN')}
                      className="inline-flex items-center gap-1 bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> SAHKAN
                    </button>
                    {editMode && (
                      <button
                        onClick={() => void handleVerifAction('EDIT')}
                        className="inline-flex items-center gap-1 bg-[#1D4ED8] px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> SIMPAN EDIT
                      </button>
                    )}
                    <button
                      onClick={() => void handleVerifAction('PERLU_SEMAKAN')}
                      className="inline-flex items-center gap-1 bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                    >
                      <PauseCircle className="h-3.5 w-3.5" /> PERLU SEMAKAN
                    </button>
                    <button
                      onClick={() => void handleVerifAction('TOLAK')}
                      className="inline-flex items-center gap-1 bg-red-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-800"
                    >
                      <XCircle className="h-3.5 w-3.5" /> TOLAK
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Pilih mana-mana rekod di sebelah kiri untuk disemak dan disahkan.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: DATA EXPORT CENTER (MODUL 8 — XLSX, CSV, JSON)                 */}
      {/* ===================================================================== */}
      {subTab === 'export' && (
        <div className="space-y-4">
          <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <FileSpreadsheet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              Pusat Eksport Data Rasmi (Excel .XLSX, CSV & JSON)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Semua fail eksport mengekalkan medan <code className="font-mono-tabular">original_name</code>, <code className="font-mono-tabular">verified_name</code>, status pengesahan, dan nombor halaman PDF serta halaman bercetak.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {EXPORT_CATEGORIES.map((cat) => (
              <div
                key={cat.key}
                className="flex flex-col justify-between border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{cat.title}</h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{cat.desc}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {(['xlsx', 'csv', 'json'] as const).map((fmt) => {
                    const busy = exportBusyKey === `${cat.key}-${fmt}`;
                    return (
                      <button
                        key={fmt}
                        disabled={Boolean(exportBusyKey)}
                        onClick={() => void handleExport(cat.key, fmt)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 font-mono-tabular text-xs font-bold text-white disabled:opacity-50 ${
                          fmt === 'xlsx'
                            ? 'bg-emerald-700 hover:bg-emerald-800'
                            : fmt === 'csv'
                            ? 'bg-[#1D4ED8] hover:bg-blue-800'
                            : 'bg-[#0C1F44] hover:bg-slate-800'
                        }`}
                      >
                        <Download className="h-3 w-3" />
                        {busy ? '...' : fmt.toUpperCase()}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: PHASE 1 PDF VS WORD CONFLICT CHECK                             */}
      {/* ===================================================================== */}
      {subTab === 'ingestion' && overview && (
        <div className="space-y-4">
          <form
            onSubmit={handleUpload}
            className="grid grid-cols-1 gap-4 border border-slate-200 bg-white p-5 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="lg:col-span-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Muat Naik Fail PDF / Word Semakan Pantas
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Muat naik fail Word (<code className="font-mono-tabular">.doc/.docx</code>) untuk menyemak ketepatan terhadap PDF kanonik. Perbezaan dipaparkan tanpa memilih secara automatik.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 lg:col-span-7">
              <select
                value={docRoleType}
                onChange={(e) => setDocRoleType(e.target.value as 'VERIFICATION' | 'CANONICAL')}
                className="border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="VERIFICATION">Dokumen Semakan (Word / Bandingan)</option>
                <option value="CANONICAL">Dokumen Kanonik (PDF)</option>
              </select>
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="max-w-xs text-xs text-slate-600 file:mr-3 file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold dark:text-slate-300 dark:file:bg-slate-800"
              />
              <button
                type="submit"
                disabled={!file || uploading}
                className="inline-flex items-center gap-1.5 bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
              >
                <FileUp className="h-3.5 w-3.5" />
                {uploading ? 'Mengekstrak...' : 'Proses & Banding'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="overflow-x-auto border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800">
                Jadual Semakan Data (PDF vs Word / Anomali Sumber)
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                    <th className="px-3 py-2.5 font-semibold">NAMA</th>
                    <th className="px-3 py-2.5 font-semibold">JAWATAN / KATEGORI</th>
                    <th className="px-3 py-2.5 font-semibold">SUMBER</th>
                    <th className="px-3 py-2.5 font-semibold">HALAMAN</th>
                    <th className="px-3 py-2.5 font-semibold">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {overview.approvals.map((ap) => (
                    <tr
                      key={ap.id}
                      onClick={() => setSelectedApproval(ap)}
                      className={`cursor-pointer ${
                        selectedApproval?.id === ap.id
                          ? 'bg-blue-50 dark:bg-blue-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-3 py-2.5 font-bold text-slate-900 dark:text-white">{ap.record_name}</td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{ap.role_or_category}</td>
                      <td className="px-3 py-2.5 text-slate-500">{ap.source_label}</td>
                      <td className="px-3 py-2.5 font-mono-tabular text-slate-500 whitespace-nowrap">
                        <ManualRefLink
                          pagePdf={ap.source_page_pdf}
                          onJumpManualPage={onJumpManualPage}
                          showIcon
                          className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          MS {ap.source_page_printed ?? '-'} / PDF {ap.source_page_pdf ?? '-'}
                        </ManualRefLink>
                      </td>
                      <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
                        <span
                          className={
                            ap.status === 'Disahkan'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : ap.status === 'Ditolak'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {ap.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              {selectedApproval ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      Semakan Perbezaan · {selectedApproval.status}
                    </p>
                    <h4 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                      {selectedApproval.record_name}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500">{selectedApproval.discrepancy_reason}</p>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                      <div className="font-bold text-blue-800 dark:text-blue-400">
                        Versi PDF Kanonik (
                        <ManualRefLink
                          pagePdf={selectedApproval.source_page_pdf}
                          onJumpManualPage={onJumpManualPage}
                          className="font-mono-tabular text-blue-700 hover:text-blue-900 dark:text-blue-300"
                        >
                          MS {selectedApproval.source_page_printed ?? '-'} / PDF{' '}
                          {selectedApproval.source_page_pdf ?? '-'}
                        </ManualRefLink>
                        )
                      </div>
                      <p className="mt-1 text-slate-800 dark:text-slate-200">{selectedApproval.pdf_value}</p>
                    </div>

                    <div className="border border-slate-200 bg-amber-50/40 p-3 dark:border-slate-700 dark:bg-amber-950/20">
                      <div className="font-bold text-amber-800 dark:text-amber-400">Versi Word / Semakan Silang</div>
                      <p className="mt-1 text-slate-800 dark:text-slate-200">
                        {selectedApproval.word_or_alt_value || 'Tiada padanan Word dimuat naik.'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Catatan Pengesahan Pentadbir
                    </label>
                    <textarea
                      rows={2}
                      value={reviewerNotes}
                      onChange={(e) => setReviewerNotes(e.target.value)}
                      placeholder="Masukkan keputusan pengesahan rasmi..."
                      className="w-full border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleReviewStatus('Disahkan')}
                      className="inline-flex items-center gap-1 bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Disahkan
                    </button>
                    <button
                      onClick={() => handleReviewStatus('Perlu pembetulan')}
                      className="inline-flex items-center gap-1 bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" /> Perlu Pembetulan
                    </button>
                    <button
                      onClick={() => handleReviewStatus('Ditolak')}
                      className="inline-flex items-center gap-1 bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Ditolak
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Pilih baris semakan untuk membandingkan versi.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: USERS & RBAC                                                   */}
      {/* ===================================================================== */}
      {subTab === 'users' && overview && (
        <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <UserCog className="h-4 w-4 text-blue-700" />
              Pengurusan Pengguna & Kawalan Akses Peranan (RBAC)
            </h3>
            <span className="text-xs text-slate-500">Hanya SUPER_ADMIN boleh mengubah peranan pengguna.</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50">
                  <th className="px-4 py-3 font-semibold">Nama Penuh</th>
                  <th className="px-4 py-3 font-semibold">E-mel</th>
                  <th className="px-4 py-3 font-semibold">Peranan Semasa</th>
                  <th className="px-4 py-3 font-semibold">Ubah Peranan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{u.full_name}</td>
                    <td className="px-4 py-3 font-mono-tabular text-slate-600 dark:text-slate-300">{u.email}</td>
                    <td className="px-4 py-3 font-mono-tabular font-semibold text-blue-700 dark:text-blue-400">
                      {u.role}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        disabled={authUser?.role !== 'SUPER_ADMIN'}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="border border-slate-300 bg-white px-2.5 py-1 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                      >
                        <option value="PENGGUNA">PENGGUNA</option>
                        <option value="GURU">GURU</option>
                        <option value="PENYEDIA_SURAT">PENYEDIA_SURAT</option>
                        <option value="PENTADBIR">PENTADBIR</option>
                        <option value="ADMIN">ADMIN</option>
                        <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5B: BULK OFFICIAL 2027 APPOINTMENT LETTERS                        */}
      {/* ===================================================================== */}
      {subTab === 'appointmentLetters' && (() => {
        const q = letterSearch.trim().toLowerCase();
        const filteredTeachers = letterTeachers.filter((t) => {
          if (!q) return true;
          return (
            t.full_name.toLowerCase().includes(q) ||
            t.jawatan_hakiki.toLowerCase().includes(q) ||
            t.unit_bidang.toLowerCase().includes(q) ||
            String(t.bil_manual).includes(q)
          );
        });
        const selectedSet = new Set(selectedTeacherIds);
        const allFilteredSelected =
          filteredTeachers.length > 0 && filteredTeachers.every((t) => selectedSet.has(t.id));

        const toggleOne = (id: string) => {
          setSelectedTeacherIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
          );
        };

        const toggleFiltered = () => {
          if (allFilteredSelected) {
            const removeSet = new Set(filteredTeachers.map((t) => t.id));
            setSelectedTeacherIds((prev) => prev.filter((id) => !removeSet.has(id)));
          } else {
            const merged = new Set([...selectedTeacherIds, ...filteredTeachers.map((t) => t.id)]);
            setSelectedTeacherIds(Array.from(merged));
          }
        };

        const handleBulkDownloadLetters = async () => {
          if (selectedTeacherIds.length === 0) {
            setFeedback('Sila tick sekurang-kurangnya seorang guru sebelum memuat turun.');
            return;
          }
          setDownloadingBulkLetters(true);
          setFeedback('');
          const isMerged = bulkLetterFormat === 'pdf-merged';
          const ext = bulkLetterFormat === 'docx' ? 'DOCX' : 'PDF';
          const outFile = isMerged
            ? 'Surat_Lantikan_Rasmi_SMKTH_2027_Gabungan.pdf'
            : `Surat_Lantikan_Rasmi_SMKTH_2027_${ext}.zip`;
          try {
            await downloadAuthenticatedBlob('/api/letters/official-zip', outFile, {
              method: 'POST',
              body: JSON.stringify({
                teacherIds: selectedTeacherIds,
                format: bulkLetterFormat,
                rujKami: bulkLetterRuj.trim() || undefined,
                tarikh: bulkLetterTarikh.trim() || undefined,
              }),
            });
            setFeedback(
              isMerged
                ? `Berjaya memuat turun 1 fail PDF gabungan (${selectedTeacherIds.length} muka surat A4 — sedia untuk dicetak).`
                : `Berjaya memuat turun ZIP ${ext} bagi ${selectedTeacherIds.length} surat lantikan tugas rasmi 2027.`
            );
          } catch (err) {
            setFeedback(
              err instanceof Error ? err.message : 'Gagal memuat turun fail surat lantikan.'
            );
          } finally {
            setDownloadingBulkLetters(false);
          }
        };

        return (
          <div className="space-y-4">
            <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <FileSignature className="h-4 w-4 text-[#1f5f52]" />
                    Muat Turun Pukal Surat Lantikan Tugas Guru 2027
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Tick guru yang ingin dimuat turun (lalai semua {letterTeachers.length} guru dipilih). Setiap surat dijana tepat 1 muka surat A4 — pilih 1 Fail PDF Gabungan untuk cetakan terus tanpa membuka banyak fail.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBulkDownloadLetters}
                  disabled={downloadingBulkLetters || selectedTeacherIds.length === 0}
                  className="inline-flex shrink-0 items-center justify-center gap-2 bg-[#1f5f52] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#184b41] disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {downloadingBulkLetters
                    ? bulkLetterFormat === 'pdf-merged'
                      ? `Menjana 1 Fail PDF (${selectedTeacherIds.length} guru)...`
                      : `Menjana ZIP ${bulkLetterFormat.toUpperCase()} (${selectedTeacherIds.length} guru)...`
                    : bulkLetterFormat === 'pdf-merged'
                    ? `Muat Turun 1 Fail PDF (${selectedTeacherIds.length} Guru)`
                    : `Muat Turun Semua Surat Lantikan (${selectedTeacherIds.length} Guru)`}
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Cari Guru / Jawatan / Bidang
                  </label>
                  <div className="relative">
                    <Search className="absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={letterSearch}
                      onChange={(e) => setLetterSearch(e.target.value)}
                      placeholder="Taip nama atau jawatan..."
                      className="w-full border border-slate-300 bg-white py-1.5 pr-2.5 pl-8 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Format Fail Muat Turun
                  </label>
                  <select
                    value={bulkLetterFormat}
                    onChange={(e) =>
                      setBulkLetterFormat(e.target.value as 'pdf-merged' | 'pdf' | 'docx')
                    }
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="pdf-merged">1 Fail PDF Gabungan (Semua Guru — Mudah Cetak)</option>
                    <option value="pdf">ZIP PDF Berasingan (1 m/s A4 setiap guru)</option>
                    <option value="docx">ZIP DOCX Berasingan (Boleh disunting dalam Word)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    No. Rujukan (Pilihan)
                  </label>
                  <input
                    type="text"
                    value={bulkLetterRuj}
                    onChange={(e) => setBulkLetterRuj(e.target.value)}
                    placeholder="Lalai: SMKTH. 800-1/9/1(   )"
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Tarikh Surat (Pilihan)
                  </label>
                  <input
                    type="text"
                    value={bulkLetterTarikh}
                    onChange={(e) => setBulkLetterTarikh(e.target.value)}
                    placeholder="Biarkan kosong jika tidak diisi"
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTeacherIds(letterTeachers.map((t) => t.id))}
                    className="border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Tick Semua ({letterTeachers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedTeacherIds([])}
                    className="border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Nyahpilih Semua
                  </button>
                </div>
                <div className="font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300">
                  Dipilih: <strong>{selectedTeacherIds.length}</strong> / {letterTeachers.length} guru
                  {q ? ` · Dipaparkan: ${filteredTeachers.length}` : ''}
                </div>
              </div>
            </div>

            <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50">
                      <th className="w-10 px-4 py-2.5">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={toggleFiltered}
                          aria-label="Tick semua guru dipaparkan"
                          className="h-4 w-4 accent-[#1f5f52]"
                        />
                      </th>
                      <th className="w-14 px-2 py-2.5 font-semibold">Bil</th>
                      <th className="px-3 py-2.5 font-semibold">Nama Guru</th>
                      <th className="px-3 py-2.5 font-semibold">Jawatan Hakiki & Gred</th>
                      <th className="px-3 py-2.5 font-semibold">Bidang</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Individu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loadingLetterTeachers ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                          Memuatkan senarai guru...
                        </td>
                      </tr>
                    ) : filteredTeachers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                          Tiada guru sepadan dengan carian.
                        </td>
                      </tr>
                    ) : (
                      filteredTeachers.map((t) => {
                        const checked = selectedSet.has(t.id);
                        const safeName = t.full_name.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
                        return (
                          <tr
                            key={t.id}
                            onClick={() => toggleOne(t.id)}
                            className={`cursor-pointer transition-colors ${
                              checked
                                ? 'bg-[#e7f4ee]/45 dark:bg-emerald-950/20'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleOne(t.id)}
                                aria-label={`Pilih ${t.full_name}`}
                                className="h-4 w-4 accent-[#1f5f52]"
                              />
                            </td>
                            <td className="px-2 py-2.5 font-mono-tabular text-slate-500">
                              {t.bil_manual}
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">
                              {t.full_name}
                            </td>
                            <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                              {t.jawatan_hakiki} {t.gred ? `(${t.gred})` : ''}
                            </td>
                            <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                              {t.unit_bidang}
                            </td>
                            <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => {
                                  const params = new URLSearchParams();
                                  params.set('useAi', '0');
                                  if (bulkLetterRuj.trim()) params.set('rujKami', bulkLetterRuj.trim());
                                  if (bulkLetterTarikh.trim()) params.set('tarikh', bulkLetterTarikh.trim());
                                  const ext = bulkLetterFormat === 'docx' ? 'docx' : 'pdf';
                                  void downloadAuthenticatedBlob(
                                    `/api/letters/official/${t.id}/${ext}?${params.toString()}`,
                                    `Surat_Lantikan_${safeName}_2027.${ext}`
                                  ).catch((e) => setFeedback(e instanceof Error ? e.message : 'Gagal memuat turun.'));
                                }}
                                className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <Download className="h-3 w-3" />
                                {bulkLetterFormat === 'docx' ? 'DOCX' : 'PDF'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ===================================================================== */}
      {/* TAB 6: AUDIT LOGS                                                     */}
      {/* ===================================================================== */}
      {subTab === 'audit' && overview && (
        <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
            Log Audit Sistem & Rekod Aktiviti Sebenar
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50">
                  <th className="px-4 py-2.5 font-semibold">Masa (UTC)</th>
                  <th className="px-4 py-2.5 font-semibold">Pelaku & Peranan</th>
                  <th className="px-4 py-2.5 font-semibold">Tindakan</th>
                  <th className="px-4 py-2.5 font-semibold">Sasaran & Butiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 font-mono-tabular text-slate-500 whitespace-nowrap">
                      {log.created_at}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-slate-900 dark:text-white">{log.actor_name}</span>{' '}
                      <span className="font-mono-tabular text-[11px] text-slate-500">({log.actor_role})</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular font-semibold text-blue-700 dark:text-blue-400">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300">
                      {log.target_type} · {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 6B: CHATBOT ANALYTICS, FEEDBACK & RETRIEVAL LOG INSPECTOR (2.1)   */}
      {/* ===================================================================== */}
      {subTab === 'chatbotFeedback' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <BarChart3 className="h-4 w-4 text-blue-700" />
                Analitik Kualiti, Maklum Balas & Pemeriksa Log TANYA MANUAL AI 2.1
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Memantau soalan dijawab dengan bukti, kes tiada bukti, konflik sumber, bendera sitasi/halusinasi, serta menyimpan kes ujian baharu tanpa mengubah fakta manual asal.
              </p>
            </div>
            <button
              onClick={() => void loadChatbotMonitoring()}
              className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Muat Semula
            </button>
          </div>

          {/* 6 Analytics KPI Cards */}
          {chatAnalytics && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  {
                    label: 'Jumlah Soalan',
                    value: chatAnalytics.summary.totalQuestions,
                    accent: 'text-slate-900 dark:text-white',
                  },
                  {
                    label: 'Ada Bukti Sah',
                    value: chatAnalytics.summary.answeredWithEvidence,
                    accent: 'text-emerald-700 dark:text-emerald-400',
                  },
                  {
                    label: 'Tiada Bukti / Gagal',
                    value: chatAnalytics.summary.noEvidenceCount,
                    accent: 'text-red-700 dark:text-red-400',
                  },
                  {
                    label: 'Soalan Konflik',
                    value: chatAnalytics.summary.conflictQuestionsCount,
                    accent: 'text-amber-700 dark:text-amber-400',
                  },
                  {
                    label: 'Isu Sitasi / Ditanda',
                    value:
                      chatAnalytics.summary.invalidCitationCount +
                      chatAnalytics.summary.unsupportedClaimCount +
                      chatAnalytics.summary.flaggedCount,
                    accent: 'text-red-700 dark:text-red-400',
                  },
                  {
                    label: 'Purata Latensi (ms)',
                    value: `${chatAnalytics.summary.avgLatencyMs} ms`,
                    accent: 'text-blue-700 dark:text-blue-400',
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {kpi.label}
                    </div>
                    <div className={`mt-1 font-mono-tabular text-2xl font-bold ${kpi.accent}`}>{kpi.value}</div>
                  </div>
                ))}
              </div>

              {/* Top Categories & Failed Questions */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800">
                    Kategori Soalan Popular (13 Kategori Niat)
                  </div>
                  <div className="divide-y divide-slate-100 p-3 text-xs dark:divide-slate-800">
                    {chatAnalytics.topCategories.length === 0 ? (
                      <p className="py-3 text-slate-500">Belum ada rekod kategori pertanyaan.</p>
                    ) : (
                      chatAnalytics.topCategories.map((cat) => (
                        <div key={cat.category} className="flex items-center justify-between py-2">
                          <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                            {cat.category}
                          </span>
                          <span className="font-mono-tabular font-bold text-blue-700 dark:text-blue-400">
                            {cat.count} soalan
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-amber-700 dark:border-slate-800 dark:text-amber-400">
                    Soalan Kerap Gagal / Tiada Bukti / Ditanda ({chatAnalytics.failedQuestions.length})
                  </div>
                  <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto p-3 text-xs dark:divide-slate-800">
                    {chatAnalytics.failedQuestions.length === 0 ? (
                      <p className="py-3 text-slate-500">Tiada soalan bermasalah atau tiada bukti direkodkan.</p>
                    ) : (
                      chatAnalytics.failedQuestions.map((fq, idx) => (
                        <div key={`${fq.question}-${idx}`} className="flex items-start justify-between gap-2 py-2">
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">{fq.question}</div>
                            <div className="font-mono-tabular text-[10px] text-slate-500">
                              {fq.category} · {fq.responseStatus}
                              {fq.reviewStatus ? ` · ${fq.reviewStatus}` : ''}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono-tabular text-[11px] font-bold text-red-700 dark:text-red-400">
                            {fq.frequency}x
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800">
              Maklum Balas Jawapan Chatbot ({chatFeedbackItems.length})
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50">
                  <th className="px-3 py-2.5 font-semibold">PENGGUNA & MASA</th>
                  <th className="px-3 py-2.5 font-semibold">SOALAN & CATATAN</th>
                  <th className="px-3 py-2.5 font-semibold">PENILAIAN</th>
                  <th className="px-3 py-2.5 font-semibold">STATUS SEMAKAN</th>
                  <th className="px-3 py-2.5 font-semibold">TINDAKAN PENTADBIR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {chatFeedbackItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                      Belum ada maklum balas chatbot direkodkan.
                    </td>
                  </tr>
                ) : (
                  chatFeedbackItems.map((fb) => (
                    <tr key={fb.id}>
                      <td className="px-3 py-2.5 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300">
                        <div className="font-bold text-slate-900 dark:text-white">{fb.user_name || 'Tetamu'}</div>
                        <div>{fb.created_at}</div>
                      </td>
                      <td className="px-3 py-2.5 max-w-md">
                        <div className="font-semibold text-slate-900 dark:text-white">{fb.question}</div>
                        {fb.comment && (
                          <div className="mt-0.5 text-[11px] text-red-700 dark:text-red-400">
                            Ulasan: "{fb.comment}"
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono-tabular font-bold whitespace-nowrap">
                        <span
                          className={
                            fb.rating === 'MEMBANTU'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : fb.rating === 'TIDAK_TEPAT'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {fb.rating}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono-tabular text-[11px] font-bold">
                        {fb.admin_status}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => void handleUpdateChatbotFeedbackStatus(fb.id, 'DISEMAK')}
                            className="border border-blue-300 px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300"
                          >
                            Tandakan Disemak
                          </button>
                          <button
                            onClick={() => void handleUpdateChatbotFeedbackStatus(fb.id, 'SELESAI')}
                            className="border border-emerald-300 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                          >
                            Selesai
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800">
              <span>Log Carian & Pemeriksa Kualiti Enjin RAG ({retrievalLogs.length} rekod terkini)</span>
              <span className="font-normal normal-case text-slate-400">Klik baris untuk periksa bukti, sitasi, tanda bermasalah atau simpan sebagai kes ujian</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50">
                  <th className="px-3 py-2 font-semibold">SOALAN</th>
                  <th className="px-3 py-2 font-semibold">NIAT / JENIS</th>
                  <th className="px-3 py-2 font-semibold">BUKTI & KEYAKINAN</th>
                  <th className="px-3 py-2 font-semibold">STATUS & SEMAKAN</th>
                  <th className="px-3 py-2 font-semibold">MASA</th>
                  <th className="px-3 py-2 font-semibold">PERIKSA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {retrievalLogs.map((rl) => {
                  const hasFlag =
                    rl.admin_review_status === 'FLAGGED' ||
                    rl.invalid_citation_flag === 1 ||
                    rl.unsupported_claim_flag === 1;
                  return (
                    <tr
                      key={rl.id}
                      onClick={() => handleOpenLogInspector(rl)}
                      className={`cursor-pointer hover:bg-blue-50/50 dark:hover:bg-slate-800/60 ${
                        hasFlag ? 'bg-red-50/40 dark:bg-red-950/10' : ''
                      }`}
                    >
                      <td className="px-3 py-2 font-medium text-slate-900 dark:text-white max-w-sm">
                        <div className="line-clamp-2">{rl.question}</div>
                      </td>
                      <td className="px-3 py-2 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300">
                        <div>{rl.intent_category || rl.query_type}</div>
                        <div className="text-[10px] text-slate-400">
                          {rl.answer_type || '-'} · {rl.category_filter || 'SEMUA'}
                        </div>
                      </td>
                      <td className="px-3 py-2 font-mono-tabular text-[11px] text-slate-500">
                        <div>{rl.chunk_count} sitasi · {rl.source_tables}</div>
                        <div className="text-[10px]">
                          Keyakinan: {rl.confidence_score != null ? `${Math.round(rl.confidence_score * 100)}%` : '-'}
                        </div>
                      </td>
                      <td className="px-3 py-2 font-mono-tabular text-[11px] font-bold">
                        <div>{rl.response_status}</div>
                        {rl.admin_review_status && rl.admin_review_status !== 'BELUM_DISEMAK' && (
                          <div
                            className={
                              rl.admin_review_status === 'FLAGGED'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }
                          >
                            [{rl.admin_review_status}]
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono-tabular text-[11px] text-slate-500 whitespace-nowrap">
                        {rl.latency_ms ?? '-'} ms
                      </td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenLogInspector(rl);
                          }}
                          className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 hover:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Eye className="h-3 w-3" /> Periksa
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Custom Benchmark Cases saved by Admin */}
          <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800">
              Kes Ujian Benchmark Tersuai Pentadbir ({customTestCases.length})
            </div>
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {customTestCases.length === 0 ? (
                <p className="p-4 text-slate-500">
                  Belum ada kes ujian tambahan. Buka mana-mana rekod log di atas dan klik "Simpan Sebagai Kes Ujian" untuk menambah ke suite benchmark.
                </p>
              ) : (
                customTestCases.map((tc) => (
                  <div key={tc.id} className="flex items-start justify-between gap-4 p-3.5">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{tc.question}</div>
                      <div className="mt-0.5 text-slate-600 dark:text-slate-300">
                        Rujukan: {tc.reference_answer}
                      </div>
                      <div className="mt-0.5 font-mono-tabular text-[10px] text-slate-500">
                        {tc.intent_category}
                        {tc.expected_page_pdf ? (
                          <>
                            {' · '}
                            <ManualRefLink
                              pagePdf={tc.expected_page_pdf}
                              onJumpManualPage={onJumpManualPage}
                              className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                            >
                              PDF m/s {tc.expected_page_pdf}
                            </ManualRefLink>
                          </>
                        ) : null}
                        {tc.created_by ? ` · Oleh ${tc.created_by}` : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => void handleDeleteCustomTestCase(tc.id)}
                      className="inline-flex shrink-0 items-center gap-1 border border-red-200 px-2 py-1 text-[10px] font-bold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" /> Padam
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 7: UJIAN KETEPATAN (BENCHMARK 50+ + FASA 3 + STATS 2.1 + F2 + F1) */}
      {/* ===================================================================== */}
      {subTab === 'tests' && (
        <div className="space-y-6">
          {/* FASA 4: SMART LETTER GENERATOR 1.0 QA SUITE (16 UJIAN) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <ClipboardCheck className="h-4 w-4 text-amber-600" />
                  Suite Ujian QA Smart Letter Generator 1.0 (16 Ujian)
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Mengesahkan penjanaan surat AI bahasa Melayu, Bridge Manual Verification, 5 nada surat, kepala surat logo kiri boleh ubah, mod rujukan tulis tangan, eksport PDF & DOCX sebenar, kawalan cetak terus tanpa sekatan, pemeliharaan Surat Lantikan 2027, dan integrasi Chatbot-ke-Surat.
                </p>
              </div>
              <button
                onClick={() => void handleRunPhase4Qa()}
                disabled={runningPhase4Qa}
                className="inline-flex items-center gap-2 bg-[#0C1F44] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5 text-amber-400" />
                {runningPhase4Qa ? 'Menjalankan 16 Ujian QA...' : 'Jalankan 16 Ujian QA Smart Letter'}
              </button>
            </div>

            {phase4QaReport && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">UJIAN QA SMART LETTER</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                      {phase4QaReport.passed}/{phase4QaReport.total} LULUS
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">KETEPATAN MODUL</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-blue-700 dark:text-blue-400">
                      {Math.round((phase4QaReport.passed / Math.max(1, phase4QaReport.total)) * 100)}%
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">UJIAN GAGAL</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-red-700 dark:text-red-400">
                      {phase4QaReport.failed}
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-slate-200 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                  {phase4QaReport.results.map((r) => (
                    <div key={r.id} className="flex flex-wrap items-start justify-between gap-2 p-3.5 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="bg-[#0C1F44] px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-white">
                            QA{r.id}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">{r.name}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{r.details}</p>
                      </div>
                      <div className="shrink-0 font-mono-tabular">
                        <span
                          className={`font-bold ${
                            r.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {r.passed ? 'LULUS' : 'GAGAL'}
                        </span>
                        <span className="ml-2 text-[11px] text-slate-400">({r.durationMs} ms)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* TANYA MANUAL AI 2.1: 50+ Question Benchmark Suite (11 Categories) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <BarChart3 className="h-4 w-4 text-[#1D4ED8]" />
                  Suite Benchmark Kualiti 50+ Soalan TANYA MANUAL AI 2.1 (11 Kategori)
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Mengukur Retrieval Precision, Retrieval Recall, Citation Accuracy, Answer Correctness, Unsupported Claim Rate, dan Average Latency merentas 11 kategori utama serta kes ujian tersuai pentadbir.
                </p>
              </div>
              <button
                onClick={() => void handleRunBenchmark50()}
                disabled={runningBenchmark}
                className="inline-flex items-center gap-2 bg-[#1D4ED8] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                {runningBenchmark ? 'Menjalankan 54+ Ujian Benchmark...' : 'Jalankan Benchmark 50+ Soalan'}
              </button>
            </div>

            {benchmarkReport && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    {
                      label: 'Answer Correctness',
                      value: `${benchmarkReport.metrics.answerCorrectness}% (${benchmarkReport.passed}/${benchmarkReport.total})`,
                      accent: 'text-emerald-700 dark:text-emerald-400',
                    },
                    {
                      label: 'Citation Accuracy',
                      value: `${benchmarkReport.metrics.citationAccuracy}%`,
                      accent: 'text-emerald-700 dark:text-emerald-400',
                    },
                    {
                      label: 'Retrieval Recall',
                      value: `${benchmarkReport.metrics.retrievalRecall}%`,
                      accent: 'text-blue-700 dark:text-blue-400',
                    },
                    {
                      label: 'Retrieval Precision',
                      value: `${benchmarkReport.metrics.retrievalPrecision}%`,
                      accent: 'text-blue-700 dark:text-blue-400',
                    },
                    {
                      label: 'Unsupported Claim Rate',
                      value: `${benchmarkReport.metrics.unsupportedClaimRate}%`,
                      accent:
                        benchmarkReport.metrics.unsupportedClaimRate === 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400',
                    },
                    {
                      label: 'Purata Latensi',
                      value: `${benchmarkReport.metrics.avgLatencyMs} ms`,
                      accent: 'text-slate-900 dark:text-white',
                    },
                  ].map((m) => (
                    <div
                      key={m.label}
                      className="border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="text-[11px] font-semibold uppercase text-slate-500">{m.label}</div>
                      <div className={`mt-1 font-mono-tabular text-lg font-bold ${m.accent}`}>{m.value}</div>
                    </div>
                  ))}
                </div>

                {/* 11-Category Breakdown Filter */}
                <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Pecahan 11 Kategori Benchmark (Klik untuk tapis)
                    </span>
                    {benchmarkGroupFilter !== 'SEMUA' && (
                      <button
                        onClick={() => setBenchmarkGroupFilter('SEMUA')}
                        className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                      >
                        Papar Semua ({benchmarkReport.total})
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {benchmarkReport.byGroup.map((g) => (
                      <button
                        key={g.group}
                        onClick={() =>
                          setBenchmarkGroupFilter(benchmarkGroupFilter === g.group ? 'SEMUA' : g.group)
                        }
                        className={`border p-2.5 text-left text-xs transition ${
                          benchmarkGroupFilter === g.group
                            ? 'border-[#0C1F44] bg-[#0C1F44] text-white'
                            : 'border-slate-200 bg-slate-50 hover:border-blue-500 dark:border-slate-700 dark:bg-slate-800/50'
                        }`}
                      >
                        <div className="font-bold">{g.group}</div>
                        <div className="mt-0.5 font-mono-tabular text-[11px] opacity-85">
                          {g.passed}/{g.total} LULUS ({g.accuracyPercent}%) · R:{g.avgRecall}% P:{g.avgPrecision}%
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Per-case Benchmark Results */}
                <div className="max-h-[460px] divide-y divide-slate-200 overflow-y-auto border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                  {benchmarkReport.results
                    .filter((r) => benchmarkGroupFilter === 'SEMUA' || r.group === benchmarkGroupFilter)
                    .map((r) => (
                      <div key={r.id} className="space-y-1.5 p-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="mr-2 bg-[#0C1F44] px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-white">
                              #{r.id} {r.group}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">{r.question}</span>
                          </div>
                          <div className="font-mono-tabular text-[11px]">
                            <span
                              className={`font-bold ${
                                r.answerCorrect
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-700 dark:text-red-400'
                              }`}
                            >
                              {r.answerCorrect ? 'LULUS' : 'GAGAL'}
                            </span>
                            <span className="ml-2 text-slate-500">
                              {r.intent} · P:{Math.round(r.retrievalPrecision * 100)}% R:{Math.round(r.retrievalRecall * 100)}% · {r.latencyMs}ms
                            </span>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">{r.jawapanExcerpt}</p>
                        {r.formattedCitations.length > 0 && (
                          <div className="font-mono-tabular text-[10px] text-slate-500">
                            {renderTextWithPdfLinks(r.formattedCitations.slice(0, 2).join(' · '), onJumpManualPage)}
                          </div>
                        )}
                        {!r.answerCorrect && (
                          <div className="text-[11px] font-semibold text-red-700 dark:text-red-400">
                            {r.details}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>

          {/* Phase 3 Chatbot Testing Center (10 Tests A - J) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <MessageSquareText className="h-4 w-4 text-blue-700" />
                  Pusat Ujian Chatbot TANYA MANUAL AI (Fasa 3 — 10 Ujian A–J)
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Menguji carian nama tepat, portfolio, jawatankuasa, senarai tugas, takwim, berbilang sumber, perbualan multi-turn, soalan luar manual, konflik sumber, dan validasi sitasi halaman.
                </p>
              </div>
              <button
                onClick={handleRunPhase3Tests}
                disabled={runningPhase3Tests}
                className="inline-flex items-center gap-2 bg-[#0C1F44] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                {runningPhase3Tests ? 'Menjalankan 10 Ujian Chatbot...' : 'Jalankan 10 Ujian Chatbot (A–J)'}
              </button>
            </div>

            {phase3Report && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">UJIAN CHATBOT LULUS</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                      {phase3Report.passed}/{phase3Report.total} LULUS
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">PERATUS KETEPATAN SEBENAR</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-blue-700 dark:text-blue-400">
                      {phase3Report.accuracyPercent}%
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">UJIAN GAGAL</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-red-700 dark:text-red-400">
                      {phase3Report.failed}
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-slate-200 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                  {phase3Report.results.map((r) => (
                    <div key={r.id} className="space-y-2 p-4 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="mr-2 bg-[#0C1F44] px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-white">
                            Ujian {r.code}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">{r.name}</span>
                        </div>
                        <div className="font-mono-tabular">
                          <span
                            className={`font-bold ${
                              r.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {r.passed ? 'LULUS' : 'GAGAL'}
                          </span>
                          <span className="ml-2 text-[11px] text-slate-400">({r.durationMs} ms)</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                        <div className="border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/40">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Soalan Ujian</div>
                          <p className="mt-1 font-medium text-slate-800 dark:text-slate-200">{r.question}</p>
                        </div>
                        <div className="border border-blue-200 bg-blue-50/40 p-2.5 dark:border-blue-900/40 dark:bg-blue-950/20">
                          <div className="text-[10px] font-bold uppercase text-blue-800 dark:text-blue-300">
                            Jawapan Chatbot ({r.statusMaklumat})
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                            {r.chatbotAnswer}
                          </p>
                        </div>
                        <div className="border border-emerald-200 bg-emerald-50/40 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                          <div className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
                            Jawapan Rujukan & Sitasi ({r.sources.length})
                          </div>
                          <p className="mt-1 text-slate-800 dark:text-slate-200">{r.referenceAnswer}</p>
                          {r.sources.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-x-2 gap-y-1 font-mono-tabular text-[10px] text-slate-500">
                              {r.sources.slice(0, 3).map((s, si) => (
                                <ManualRefLink
                                  key={`${s.pagePdf}-${si}`}
                                  pagePdf={s.pagePdf}
                                  onJumpManualPage={onJumpManualPage}
                                  className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                                >
                                  {s.section} [PDF {s.pagePdf}, Bercetak {s.pagePrinted ?? '-'}]
                                </ManualRefLink>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500">{r.details}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* TANYA MANUAL AI 2.1: 8 Mandatory Statistical Verification Tests */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Activity className="h-4 w-4 text-emerald-700" />
                  Ujian Statistik TANYA MANUAL AI 2.1 (8 Soalan Mandatori Profil Sekolah)
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Mengesahkan jawapan tepat bagi bilangan guru lelaki (13), guru perempuan (39), jadual kaum (51), pecahan jantina (52), AKP (10), jumlah keseluruhan tercatat (62), dan pengesanan percanggahan agregat (51+10=61 vs 62).
                </p>
              </div>
              <button
                onClick={handleRunStats21Tests}
                disabled={runningStats21Tests}
                className="inline-flex items-center gap-2 bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                {runningStats21Tests ? 'Menguji 8 Soalan Statistik...' : 'Jalankan 8 Ujian Statistik 2.1'}
              </button>
            </div>

            {stats21Report && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">UJIAN STATISTIK 2.1</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                      {stats21Report.passed}/{stats21Report.total} LULUS
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">KETEPATAN STATISTIK</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-blue-700 dark:text-blue-400">
                      {stats21Report.accuracyPercent}%
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">UJIAN GAGAL</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-red-700 dark:text-red-400">
                      {stats21Report.failed}
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-slate-200 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                  {stats21Report.results.map((r) => (
                    <div key={r.id} className="space-y-2 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="mr-2 bg-emerald-700 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-white">
                            S{r.id}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">{r.question}</span>
                        </div>
                        <div className="font-mono-tabular">
                          <span
                            className={`font-bold ${
                              r.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {r.passed ? 'LULUS' : 'GAGAL'}
                          </span>
                          <span className="ml-2 text-[11px] text-slate-400">
                            {r.statusMaklumat} · {r.durationMs} ms
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        <div className="border border-blue-200 bg-blue-50/40 p-2.5 dark:border-blue-900/40 dark:bg-blue-950/20">
                          <div className="text-[10px] font-bold uppercase text-blue-800 dark:text-blue-300">
                            Jawapan Chatbot ({r.queryType})
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                            {r.chatbotAnswer}
                          </p>
                        </div>
                        <div className="border border-emerald-200 bg-emerald-50/40 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                          <div className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
                            Jangkaan & Sitasi ({r.sources.length})
                          </div>
                          <p className="mt-1 text-slate-800 dark:text-slate-200">{r.expectedAnswer}</p>
                          {r.sources.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-x-2 gap-y-1 font-mono-tabular text-[10px] text-slate-500">
                              {r.sources.map((s, si) => (
                                <ManualRefLink
                                  key={`${s.pagePdf}-${si}`}
                                  pagePdf={s.pagePdf}
                                  onJumpManualPage={onJumpManualPage}
                                  className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                                >
                                  {s.section} [PDF {s.pagePdf}, Bercetak {s.pagePrinted ?? '-'}]
                                </ManualRefLink>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500">{r.details}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Phase 2 10-Point Accuracy Verification Suite */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Suite Ujian Ketepatan Data Fasa 2 (10 Ujian Kritikal + Senarai Semakan Manusia)
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Mengesahkan integriti nama (original_name vs verified_name), nama berulang, relasi guru-jawatankuasa, offset halaman PDF vs bercetak, jadual, carta, tarikh, rekod berganda, konflik PDF vs Word, dan 17 jadual DB.
                </p>
              </div>
              <button
                onClick={handleRunPhase2Tests}
                disabled={runningPhase2Tests}
                className="inline-flex items-center gap-2 bg-[#1D4ED8] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                {runningPhase2Tests ? 'Menguji 10 Kriteria Fasa 2...' : 'Jalankan 10 Ujian Ketepatan Fasa 2'}
              </button>
            </div>

            {phase2Report && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">UJIAN FASA 2</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                      {phase2Report.passed}/{phase2Report.total} LULUS
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">REKOD DISAHKAN</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                      {phase2Report.verifiedSummary.verifiedRecords}
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">PERLU SEMAKAN MANUSIA</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-amber-700 dark:text-amber-400">
                      {phase2Report.verifiedSummary.pendingHumanReview}
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-[11px] font-semibold text-slate-500">DITOLAK / PEMBETULAN</div>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-red-700 dark:text-red-400">
                      {phase2Report.verifiedSummary.needsCorrectionOrRejected}
                    </div>
                  </div>
                </div>

                <div className="border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  {phase2Report.verifiedSummary.note}
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                  {phase2Report.results.map((r) => (
                    <div key={r.id} className="flex items-start justify-between gap-4 px-5 py-3 text-xs">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{r.name}</div>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-300">{r.details}</p>
                      </div>
                      <div className="shrink-0 text-right font-mono-tabular">
                        <span
                          className={`font-bold ${
                            r.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {r.passed ? 'LULUS' : 'GAGAL'}
                        </span>
                        <div className="text-[11px] text-slate-400">{r.durationMs} ms</div>
                      </div>
                    </div>
                  ))}
                </div>

                {phase2Report.humanReviewDiscrepancies.length > 0 && (
                  <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                    <div className="border-b border-slate-200 px-5 py-3 text-xs font-bold uppercase tracking-wider text-amber-700 dark:border-slate-800 dark:text-amber-400">
                      Laporan Percanggahan Memerlukan Semakan Manusia ({phase2Report.humanReviewDiscrepancies.length})
                    </div>
                    <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
                      {phase2Report.humanReviewDiscrepancies.map((d) => (
                        <div key={d.id} className="flex items-start justify-between gap-4 px-5 py-2.5">
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">
                              [{d.category}] {d.originalName || d.sourceSection}
                            </div>
                            <p className="text-slate-600 dark:text-slate-300">{d.reason}</p>
                          </div>
                          <div className="shrink-0 text-right font-mono-tabular text-[11px]">
                            <div className="font-bold text-amber-700 dark:text-amber-400">{d.status}</div>
                            <ManualRefLink
                              pagePdf={d.sourcePdfPage}
                              onJumpManualPage={onJumpManualPage}
                              className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                            >
                              PDF {d.sourcePdfPage} · Bercetak {d.sourcePrintedPage ?? '-'}
                            </ManualRefLink>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Phase 1 12-Point Acceptance Suite (Preserved) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <ClipboardCheck className="h-4 w-4 text-blue-700" />
                  Suite Ujian Penerimaan Sistem Fasa 1 (12 Ujian Automatik)
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Mengesahkan ketepatan pengekstrakan 51 guru, rujukan halaman PDF vs bercetak, sifar halusinasi RAG, penjanaan DOCX & ZIP, RBAC, dan Takwim 2027.
                </p>
              </div>
              <button
                onClick={handleRunTests}
                disabled={runningTests}
                className="inline-flex items-center gap-2 bg-[#0C1F44] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                {runningTests ? 'Menjalankan 12 Ujian...' : 'Jalankan Semua 12 Ujian Fasa 1'}
              </button>
            </div>

            {testReport && (
              <div className="divide-y divide-slate-100 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {testReport.results.map((r) => (
                  <div key={r.id} className="flex items-start justify-between gap-4 px-5 py-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{r.name}</div>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-300">{r.details}</p>
                    </div>
                    <div className="shrink-0 text-right font-mono-tabular">
                      <span
                        className={`font-bold ${
                          r.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {r.passed ? 'LULUS' : 'GAGAL'}
                      </span>
                      <div className="text-[11px] text-slate-400">{r.durationMs} ms</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SOURCE PAGE MODAL ([LIHAT SUMBER])                                    */}
      {/* ===================================================================== */}
      {sourceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <BookOpen className="h-4 w-4 text-blue-700" />
                  Teks Sumber Asal Dokumen — {sourceModal.item.document_name}
                </h4>
                <div className="font-mono-tabular text-[11px] text-slate-500">
                  <ManualRefLink
                    pagePdf={sourceModal.item.source_pdf_page}
                    onJumpManualPage={onJumpManualPage}
                    onBeforeJump={() => setSourceModal(null)}
                    showIcon
                    className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                  >
                    Halaman PDF {sourceModal.item.source_pdf_page} · Halaman Bercetak{' '}
                    {sourceModal.item.source_printed_page ?? '-'}
                  </ManualRefLink>{' '}
                  · {sourceModal.item.source_section}
                </div>
              </div>
              <button
                onClick={() => setSourceModal(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 text-xs">
              <pre className="whitespace-pre-wrap font-mono-tabular leading-relaxed text-slate-800 dark:text-slate-200">
                {sourceModal.rawPageText}
              </pre>
            </div>
          </div>
        </div>
      )}
      {/* ===================================================================== */}
      {/* CHATBOT Q&A LOG INSPECTOR MODAL (2.1)                                 */}
      {/* ===================================================================== */}
      {inspectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Eye className="h-4 w-4 text-blue-700" />
                  Pemeriksa Jawapan, Bukti & Sitasi TANYA MANUAL AI 2.1
                </h4>
                <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-500">
                  {inspectedLog.intent_category || inspectedLog.query_type} · {inspectedLog.answer_type || '-'} · Keyakinan:{' '}
                  {inspectedLog.confidence_score != null ? `${Math.round(inspectedLog.confidence_score * 100)}%` : '-'} ·{' '}
                  {inspectedLog.latency_ms ?? '-'} ms
                </div>
              </div>
              <button
                onClick={() => setInspectedLog(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <div className="text-[10px] font-bold uppercase text-slate-500">Soalan Pengguna</div>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">{inspectedLog.question}</p>
              </div>

              <div className="flex flex-wrap gap-2 font-mono-tabular text-[11px]">
                <span className="border border-slate-300 px-2 py-0.5 font-bold">
                  Status: {inspectedLog.response_status}
                </span>
                <span className="border border-slate-300 px-2 py-0.5 font-bold">
                  Semakan: {inspectedLog.admin_review_status || 'BELUM_DISEMAK'}
                </span>
                {inspectedLog.invalid_citation_flag === 1 && (
                  <span className="border border-red-300 bg-red-50 px-2 py-0.5 font-bold text-red-700">
                    FLAG: Sitasi Tidak Sah
                  </span>
                )}
                {inspectedLog.irrelevant_retrieval_flag === 1 && (
                  <span className="border border-amber-300 bg-amber-50 px-2 py-0.5 font-bold text-amber-800">
                    FLAG: Retrieval Tidak Relevan
                  </span>
                )}
                {inspectedLog.unsupported_claim_flag === 1 && (
                  <span className="border border-red-300 bg-red-50 px-2 py-0.5 font-bold text-red-700">
                    FLAG: Dakwaan Tanpa Bukti
                  </span>
                )}
              </div>

              {inspectedLog.answer_excerpt && (
                <div className="border border-blue-200 bg-blue-50/40 p-3 dark:border-blue-900/50 dark:bg-blue-950/20">
                  <div className="text-[10px] font-bold uppercase text-blue-800 dark:text-blue-300">
                    Ringkasan Jawapan Dijana
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                    {inspectedLog.answer_excerpt}
                  </p>
                </div>
              )}

              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase text-slate-500">
                  Bukti & Sitasi Dipadankan ({inspectedLog.chunk_count})
                </div>
                <div className="space-y-1.5">
                  {(() => {
                    try {
                      const parsed = JSON.parse(inspectedLog.citations_json || '[]') as RagCitation[];
                      if (parsed.length === 0) {
                        return <p className="text-slate-500">Tiada sitasi direkodkan.</p>;
                      }
                      return parsed.map((c, i) => (
                        <div
                          key={i}
                          className="border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/40"
                        >
                          <div className="font-bold text-slate-900 dark:text-white">
                            <ManualRefLink
                              pagePdf={c.pagePdf}
                              onJumpManualPage={onJumpManualPage}
                              onBeforeJump={() => setInspectedLog(null)}
                              showIcon
                              className="font-mono-tabular font-bold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                            >
                              {c.formattedCitation || `${c.section} (PDF m/s ${c.pagePdf}, Bercetak m/s ${c.pagePrinted ?? '-'})`}
                            </ManualRefLink>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{c.excerpt}</p>
                        </div>
                      ));
                    } catch {
                      return <p className="text-slate-500">Format sitasi tidak dapat dipaparkan.</p>;
                    }
                  })()}
                </div>
              </div>

              {/* Action 1: Flag / Mark Resolved */}
              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                <div className="text-[11px] font-bold uppercase text-slate-700 dark:text-slate-200">
                  Tandakan Jawapan Bermasalah / Status Semakan
                </div>
                <input
                  type="text"
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  placeholder="Catatan sebab masalah sitasi/jawapan..."
                  className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={logActionBusy}
                    onClick={() => void handleFlagLog(inspectedLog.id, 'FLAGGED')}
                    className="inline-flex items-center gap-1 bg-red-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    <Flag className="h-3.5 w-3.5" /> Tandakan Jawapan Bermasalah
                  </button>
                  <button
                    disabled={logActionBusy}
                    onClick={() => void handleFlagLog(inspectedLog.id, 'OK')}
                    className="inline-flex items-center gap-1 bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Sahkan OK
                  </button>
                  <button
                    disabled={logActionBusy}
                    onClick={() => void handleFlagLog(inspectedLog.id, 'RESOLVED')}
                    className="inline-flex items-center gap-1 border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Selesai Semakan
                  </button>
                </div>
              </div>

              {/* Action 2: Save as Custom Benchmark Test Case */}
              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                <div className="text-[11px] font-bold uppercase text-blue-800 dark:text-blue-300">
                  Simpan Sebagai Kes Ujian Benchmark
                </div>
                <textarea
                  rows={2}
                  value={newTestRefAnswer}
                  onChange={(e) => setNewTestRefAnswer(e.target.value)}
                  placeholder="Masukkan jawapan rujukan sebenar untuk semakan regresi..."
                  className="w-full border border-slate-300 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    value={newTestPagePdf}
                    onChange={(e) => setNewTestPagePdf(e.target.value)}
                    placeholder="Halaman PDF jangkaan (cth: 24)"
                    className="w-56 border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    disabled={logActionBusy}
                    onClick={() => void handleSaveLogAsTestCase(inspectedLog)}
                    className="inline-flex items-center gap-1 bg-[#1D4ED8] px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    <PlusCircle className="h-3.5 w-3.5" /> Simpan Sebagai Kes Ujian
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
