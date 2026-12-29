import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  History,
  MessageSquare,
  Printer,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { apiFetch, downloadAuthenticatedBlob } from '../../lib/api';
import type {
  AuthUser,
  SmartLetterApproval,
  SmartLetterComment,
  SmartLetterHeaderSettings,
  SmartLetterLayoutConfig,
  SmartLetterRecord,
  SmartLetterReferenceSequence,
  SmartLetterSignatory,
  SmartLetterTone,
  SmartLetterVersion,
} from '../../types';

interface SmartLetterA4EditorProps {
  letterId: string;
  authUser: AuthUser | null;
  headerSettings: SmartLetterHeaderSettings;
  signatories: SmartLetterSignatory[];
  sequences: SmartLetterReferenceSequence[];
  onBack: () => void;
  onRefresh: () => Promise<void>;
  onOpenAuth: () => void;
}

const TONES: Array<{ value: SmartLetterTone; label: string }> = [
  { value: 'RINGKAS_PADAT', label: '1. Ringkas & Padat' },
  { value: 'FORMAL_STANDARD', label: '2. Formal Standard KPM' },
  { value: 'FORMAL_TERPERINCI', label: '3. Formal Terperinci' },
  { value: 'DIPLOMATIK_SOPAN', label: '4. Diplomatik & Sopan' },
  { value: 'TEGAS_PROFESIONAL', label: '5. Tegas & Profesional' },
];

export const SmartLetterA4Editor: React.FC<SmartLetterA4EditorProps> = ({
  letterId,
  authUser,
  headerSettings,
  signatories,
  sequences,
  onBack,
  onRefresh,
  onOpenAuth,
}) => {
  const isApprover =
    authUser && (authUser.role === 'SUPER_ADMIN' || authUser.role === 'ADMIN' || authUser.role === 'PENTADBIR');

  const [letter, setLetter] = useState<SmartLetterRecord | null>(null);
  const [versions, setVersions] = useState<SmartLetterVersion[]>([]);
  const [approvals, setApprovals] = useState<SmartLetterApproval[]>([]);
  const [comments, setComments] = useState<SmartLetterComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refining, setRefining] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Editable form states
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [refMode, setRefMode] = useState<'HANDWRITTEN' | 'AUTO'>('HANDWRITTEN');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [selectedSeqId, setSelectedSeqId] = useState(sequences[0]?.id || '');
  const [letterDate, setLetterDate] = useState('');
  const [recipientDisplay, setRecipientDisplay] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [salutation, setSalutation] = useState('Tuan / Puan,');
  const [openingText, setOpeningText] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [closingText, setClosingText] = useState('');
  const [sloganBlock, setSloganBlock] = useState('');
  const [signatoryId, setSignatoryId] = useState('');
  const [signatoryName, setSignatoryName] = useState('');
  const [signatoryTitle, setSignatoryTitle] = useState('');
  const [skText, setSkText] = useState('');
  const [attachmentsText, setAttachmentsText] = useState('');
  const [layoutConfig, setLayoutConfig] = useState<SmartLetterLayoutConfig>({
    headerMode: headerSettings.logo_position || 'LEFT',
    fontFamily: headerSettings.default_font_family || 'Arial',
    fontSize: headerSettings.default_font_size || 11,
    lineSpacing: headerSettings.default_line_spacing || 1.35,
    marginTopMm: headerSettings.margin_top_mm || 18,
    marginBottomMm: headerSettings.margin_bottom_mm || 18,
    marginLeftMm: headerSettings.margin_left_mm || 22,
    marginRightMm: headerSettings.margin_right_mm || 20,
    textAlignment: 'JUSTIFY',
    showFooter: true,
  });

  // Side drawer tabs inside editor
  const [leftTab, setLeftTab] = useState<'EDIT' | 'FORMAT' | 'AI' | 'WORKFLOW' | 'VERSIONS'>('EDIT');
  const [aiTone, setAiTone] = useState<SmartLetterTone>('FORMAL_STANDARD');
  const [aiCustomInstruction, setAiCustomInstruction] = useState('');
  const [workflowNotes, setWorkflowNotes] = useState('');
  const [newComment, setNewComment] = useState('');

  const hydrateForm = (rec: SmartLetterRecord) => {
    setLetter(rec);
    setTitle(rec.title);
    setSubject(rec.subject);
    setRefMode(rec.ref_mode === 'AUTO' ? 'AUTO' : 'HANDWRITTEN');
    setReferenceNumber(rec.reference_number || '');
    setLetterDate(rec.letter_date || '');
    setRecipientDisplay(rec.recipient_display || '');
    setRecipientAddress(rec.recipient_address || '');
    setSalutation(rec.salutation || 'Tuan / Puan,');
    setOpeningText(rec.opening_text || '');
    setBodyText((rec.paragraphs || []).join('\n\n'));
    setClosingText(rec.closing_text || 'Sekian, terima kasih.');
    setSloganBlock(rec.slogan_block || '“BERKHIDMAT UNTUK NEGARA”');
    setSignatoryId(rec.signatory_id || '');
    setSignatoryName(rec.signatory_name || '');
    setSignatoryTitle(rec.signatory_title || '');
    setSkText((rec.sk_list || []).join('\n'));
    setAttachmentsText((rec.attachments || []).join('\n'));
    setLayoutConfig({
      headerMode: rec.layout_config?.headerMode || headerSettings.logo_position || 'LEFT',
      fontFamily: rec.layout_config?.fontFamily || headerSettings.default_font_family || 'Arial',
      fontSize: rec.layout_config?.fontSize || headerSettings.default_font_size || 11,
      lineSpacing: rec.layout_config?.lineSpacing || headerSettings.default_line_spacing || 1.35,
      marginTopMm: rec.layout_config?.marginTopMm ?? headerSettings.margin_top_mm ?? 18,
      marginBottomMm: rec.layout_config?.marginBottomMm ?? headerSettings.margin_bottom_mm ?? 18,
      marginLeftMm: rec.layout_config?.marginLeftMm ?? headerSettings.margin_left_mm ?? 22,
      marginRightMm: rec.layout_config?.marginRightMm ?? headerSettings.margin_right_mm ?? 20,
      textAlignment: rec.layout_config?.textAlignment || 'JUSTIFY',
      showFooter: rec.layout_config?.showFooter !== false,
    });
    setAiTone(rec.tone_used || 'FORMAL_STANDARD');
  };

  const loadLetter = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{
        letter: SmartLetterRecord;
        versions: SmartLetterVersion[];
        approvals: SmartLetterApproval[];
        comments: SmartLetterComment[];
      }>(`/api/smart-letters/${letterId}`);
      hydrateForm(res.letter);
      setVersions(res.versions);
      setApprovals(res.approvals);
      setComments(res.comments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuatkan rekod surat.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLetter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letterId]);

  useEffect(() => {
    if (!selectedSeqId && sequences[0]) {
      setSelectedSeqId(sequences[0].id);
    }
  }, [sequences, selectedSeqId]);

  const parsedParagraphs = bodyText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const handleSaveChanges = async (summaryText = 'Kemaskini kandungan dan susun atur surat') => {
    if (!authUser) {
      onOpenAuth();
      return false;
    }
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const res = await apiFetch<{ letter: SmartLetterRecord }>(`/api/smart-letters/${letterId}`, {
        method: 'PUT',
        body: JSON.stringify({
          title,
          subject,
          refMode,
          referenceNumber: refMode === 'AUTO' ? referenceNumber.trim() || null : null,
          letterDate: letterDate.trim() || null,
          recipientDisplay,
          recipientAddress,
          salutation,
          openingText,
          paragraphs: parsedParagraphs,
          closingText,
          sloganBlock,
          signatoryId: signatoryId || null,
          signatoryName,
          signatoryTitle,
          skList: skText.split('\n').map((s) => s.trim()).filter(Boolean),
          attachments: attachmentsText.split('\n').map((s) => s.trim()).filter(Boolean),
          layoutConfig,
          toneUsed: aiTone,
          changeSummary: summaryText,
        }),
      });
      hydrateForm(res.letter);
      setFeedback(`Perubahan disimpan (Versi v${res.letter.current_version}).`);
      await Promise.all([loadLetter(), onRefresh()]);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan surat.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleAllocateReference = async () => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!selectedSeqId) return;
    setError('');
    try {
      const res = await apiFetch<{ referenceNumber: string }>('/api/smart-letters/references/allocate', {
        method: 'POST',
        body: JSON.stringify({ sequenceId: selectedSeqId }),
      });
      setRefMode('AUTO');
      setReferenceNumber(res.referenceNumber);
      setFeedback(`Nombor rujukan rasmi dijana: ${res.referenceNumber}. Klik Simpan Perubahan untuk mengesahkan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menjana nombor rujukan.');
    }
  };

  const handleRefineTone = async () => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    setRefining(true);
    setError('');
    try {
      const res = await apiFetch<{
        subject: string;
        openingText: string;
        paragraphs: string[];
        toneApplied: SmartLetterTone;
      }>('/api/smart-letters/ai/refine', {
        method: 'POST',
        body: JSON.stringify({
          subject,
          openingText,
          paragraphs: parsedParagraphs,
          tone: aiTone,
          customInstruction: aiCustomInstruction.trim() || undefined,
        }),
      });
      setSubject(res.subject);
      setOpeningText(res.openingText);
      setBodyText(res.paragraphs.join('\n\n'));
      setFeedback(`Teks disunting mengikut nada ${res.toneApplied} tanpa mengubah fakta tarikh atau nama.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyunting nada dengan AI.');
    } finally {
      setRefining(false);
    }
  };

  const handleImmediatePrint = async () => {
    if (authUser) {
      try {
        await apiFetch(`/api/smart-letters/${letterId}/mark-printed`, { method: 'POST' });
        void loadLetter();
        void onRefresh();
      } catch {
        // Still allow browser print
      }
    }
    window.print();
  };

  const handleDownloadExport = async (fmt: 'pdf' | 'docx') => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    setExporting(true);
    setError('');
    try {
      const ok = await handleSaveChanges(`Eksport ${fmt.toUpperCase()}`);
      if (!ok) return;
      const safeTitle = (title || subject).replace(/[^A-Za-z0-9]+/g, '_').slice(0, 45) || 'Surat_Rasmi';
      await downloadAuthenticatedBlob(`/api/smart-letters/${letterId}/export/${fmt}`, `${safeTitle}.${fmt}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Gagal memuat turun ${fmt.toUpperCase()}.`);
    } finally {
      setExporting(false);
    }
  };

  const handleWorkflowAction = async (
    action: 'SUBMIT' | 'START_REVIEW' | 'APPROVE' | 'REJECT' | 'ISSUE' | 'ARCHIVE' | 'REOPEN_DRAFT'
  ) => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    setError('');
    try {
      const res = await apiFetch<{ letter: SmartLetterRecord }>(`/api/smart-letters/${letterId}/workflow`, {
        method: 'POST',
        body: JSON.stringify({ action, notes: workflowNotes.trim() || undefined }),
      });
      hydrateForm(res.letter);
      setWorkflowNotes('');
      setFeedback(`Status surat dikemaskini kepada ${res.letter.workflow_status}.`);
      await Promise.all([loadLetter(), onRefresh()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengemas kini status kelulusan.');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !newComment.trim()) return;
    try {
      await apiFetch(`/api/smart-letters/${letterId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ commentText: newComment.trim() }),
      });
      setNewComment('');
      await loadLetter();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah catatan.');
    }
  };

  const handleRestoreVersion = async (verId: string, verNum: number) => {
    if (!authUser) return;
    try {
      const res = await apiFetch<{ letter: SmartLetterRecord }>(
        `/api/smart-letters/${letterId}/versions/${verId}/restore`,
        { method: 'POST' }
      );
      hydrateForm(res.letter);
      setFeedback(`Surat dipulihkan kepada kandungan versi v${verNum}.`);
      await Promise.all([loadLetter(), onRefresh()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan versi.');
    }
  };

  const handleSaveAsTemplate = async () => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    try {
      await apiFetch(`/api/smart-letters/${letterId}/save-as-template`, {
        method: 'POST',
        body: JSON.stringify({ templateName: `${title || subject.slice(0, 40)} (Templat)` }),
      });
      setFeedback('Surat ini berjaya disimpan sebagai templat baharu dalam pustaka templat.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan templat.');
    }
  };

  if (loading) {
    return (
      <div className="border border-slate-200 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        Memuatkan Editor Surat A4...
      </div>
    );
  }

  if (!letter) {
    return (
      <div className="border border-red-200 bg-white p-8 text-center text-xs text-red-700 dark:border-slate-800 dark:bg-slate-900">
        {error || 'Rekod surat tidak ditemui.'}
      </div>
    );
  }

  const headerMode = layoutConfig.headerMode || headerSettings.logo_position || 'LEFT';
  const refDisplay =
    refMode === 'AUTO' && referenceNumber.trim()
      ? referenceNumber.trim()
      : '........................................';

  // Split content by [PAGE_BREAK] for live visual A4 page preview
  const pageBlocks = bodyText.split(/\[PAGE_BREAK\]/g);

  return (
    <div className="space-y-4">
      {/* Top Action Bar (Always allows Immediate Print & Export!) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular text-[11px] font-bold text-blue-700 dark:text-blue-400">
                {letter.category} · v{letter.current_version} · {letter.workflow_status}
              </span>
            </div>
            <div className="max-w-md truncate text-xs font-bold text-slate-900 dark:text-white">
              {subject || letter.title}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSaveChanges()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 bg-[#0C1F44] px-3 py-2 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadExport('docx')}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 bg-[#1D4ED8] px-3 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Muat Turun DOCX
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadExport('pdf')}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 bg-red-700 px-3 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Muat Turun PDF
          </button>
          <button
            type="button"
            onClick={() => void handleImmediatePrint()}
            className="inline-flex items-center gap-1.5 bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak Terus
          </button>
        </div>
      </div>

      {feedback && (
        <div className="no-print border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
          {feedback}
        </div>
      )}
      {error && (
        <div className="no-print border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Split Workspace: Left Controls + Right True A4 Preview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Control Column */}
        <div className="no-print space-y-3 lg:col-span-5">
          {/* Sub-tabs */}
          <div className="flex flex-wrap border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {[
              { id: 'EDIT', label: 'Sunting' },
              { id: 'FORMAT', label: 'Susun Atur' },
              { id: 'AI', label: '5-Nada AI' },
              { id: 'WORKFLOW', label: 'Semakan & Kelulusan' },
              { id: 'VERSIONS', label: `Versi (${versions.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLeftTab(t.id as typeof leftTab)}
                className={`flex-1 px-2.5 py-2 text-[11px] font-bold whitespace-nowrap ${
                  leftTab === t.id
                    ? 'bg-[#0C1F44] text-white'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
            {leftTab === 'EDIT' && (
              <div className="space-y-3">
                {/* Reference Number Mode */}
                <div className="border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-bold text-slate-800 dark:text-slate-200">Mod Nombor Rujukan</span>
                    <div className="flex border border-slate-300 dark:border-slate-600">
                      <button
                        type="button"
                        onClick={() => setRefMode('HANDWRITTEN')}
                        className={`px-2 py-1 text-[10px] font-bold ${
                          refMode === 'HANDWRITTEN' ? 'bg-[#0C1F44] text-white' : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        Tulis Tangan (Lalai)
                      </button>
                      <button
                        type="button"
                        onClick={() => setRefMode('AUTO')}
                        className={`px-2 py-1 text-[10px] font-bold ${
                          refMode === 'AUTO' ? 'bg-[#0C1F44] text-white' : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        Jana / Isi Rujukan
                      </button>
                    </div>
                  </div>
                  {refMode === 'HANDWRITTEN' ? (
                    <p className="text-[11px] text-slate-500">
                      Paparan cetakan akan memaparkan garisan bertitik kosong (<code className="font-mono-tabular">Ruj. Kami : ........................................</code>) untuk guru menulis nombor rujukan secara manual.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-1.5">
                        <select
                          value={selectedSeqId}
                          onChange={(e) => setSelectedSeqId(e.target.value)}
                          className="flex-1 border border-slate-300 bg-white px-2 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                        >
                          {sequences.map((seq) => (
                            <option key={seq.id} value={seq.id}>
                              {seq.unit_code} — {seq.prefix}({seq.last_number + 1})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleAllocateReference()}
                          className="bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                        >
                          Jana No. Rujukan
                        </button>
                      </div>
                      <input
                        type="text"
                        value={referenceNumber}
                        onChange={(e) => setReferenceNumber(e.target.value)}
                        placeholder="Atau taip nombor rujukan manual..."
                        className="w-full border border-slate-300 bg-white px-2.5 py-1.5 font-mono-tabular text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block font-semibold">Tarikh Surat</label>
                    <input
                      type="text"
                      value={letterDate}
                      onChange={(e) => setLetterDate(e.target.value)}
                      className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Panggilan Hormat</label>
                    <input
                      type="text"
                      value={salutation}
                      onChange={(e) => setSalutation(e.target.value)}
                      className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold">Penerima</label>
                  <textarea
                    rows={3}
                    value={recipientDisplay}
                    onChange={(e) => setRecipientDisplay(e.target.value)}
                    className="w-full border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold">Alamat Penerima</label>
                  <input
                    type="text"
                    value={recipientAddress}
                    onChange={(e) => setRecipientAddress(e.target.value)}
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold">Tajuk Surat (Huruf Besar)</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 font-bold dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold">Perenggan Pembukaan</label>
                  <input
                    type="text"
                    value={openingText}
                    onChange={(e) => setOpeningText(e.target.value)}
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="font-semibold">Perenggan Isi (Pisahkan dengan baris kosong)</label>
                    <button
                      type="button"
                      onClick={() => setBodyText((prev) => `${prev.trim()}\n\n[PAGE_BREAK]\n\n`)}
                      className="border border-slate-300 px-2 py-0.5 text-[10px] font-bold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                    >
                      + Pemisah Halaman
                    </button>
                  </div>
                  <textarea
                    rows={8}
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                    className="w-full border border-slate-300 bg-white p-2.5 leading-relaxed dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">Penutup</label>
                    <input
                      type="text"
                      value={closingText}
                      onChange={(e) => setClosingText(e.target.value)}
                      className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Slogan Rasmi</label>
                    <input
                      type="text"
                      value={sloganBlock}
                      onChange={(e) => setSloganBlock(e.target.value)}
                      className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/40">
                  <label className="mb-1 block font-semibold">Penandatangan Rasmi (Ruang Tandatangan Kosong)</label>
                  <select
                    value={signatoryId}
                    onChange={(e) => {
                      const s = signatories.find((x) => x.id === e.target.value);
                      setSignatoryId(e.target.value);
                      if (s) {
                        setSignatoryName(s.full_name);
                        setSignatoryTitle(s.jawatan_rasmi);
                      }
                    }}
                    className="mb-2 w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">-- Kekalkan Nilai Semasa --</option>
                    {signatories.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} ({s.jawatan_rasmi})
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={signatoryName}
                      onChange={(e) => setSignatoryName(e.target.value)}
                      placeholder="Nama Penandatangan"
                      className="border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      value={signatoryTitle}
                      onChange={(e) => setSignatoryTitle(e.target.value)}
                      placeholder="Jawatan Rasmi"
                      className="border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">s.k. (Satu baris setiap pihak)</label>
                    <textarea
                      rows={2}
                      value={skText}
                      onChange={(e) => setSkText(e.target.value)}
                      className="w-full border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Lampiran (Pilihan)</label>
                    <textarea
                      rows={2}
                      value={attachmentsText}
                      onChange={(e) => setAttachmentsText(e.target.value)}
                      placeholder="cth: Lampiran 1: Tentatif Program"
                      className="w-full border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => void handleSaveAsTemplate()}
                    className="inline-flex items-center gap-1 border border-slate-300 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Simpan Sebagai Templat
                  </button>
                </div>
              </div>
            )}

            {leftTab === 'FORMAT' && (
              <div className="space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  Kawalan Susun Atur & Kepala Surat Rasmi
                </h4>
                <div>
                  <label className="mb-1 block font-semibold">Kedudukan Logo Sekolah</label>
                  <select
                    value={headerMode}
                    onChange={(e) =>
                      setLayoutConfig({ ...layoutConfig, headerMode: e.target.value as 'LEFT' | 'CENTER' | 'DUAL' })
                    }
                    className="w-full border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="LEFT">Logo Sekolah di Kiri (Standard Surat Rasmi — Lalai)</option>
                    <option value="CENTER">Logo Sekolah di Tengah</option>
                    <option value="DUAL">Dwi-Logo (Logo Sekolah di Kiri & Jata di Kanan)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block font-semibold">Jenis Fon</label>
                    <select
                      value={layoutConfig.fontFamily || 'Arial'}
                      onChange={(e) => setLayoutConfig({ ...layoutConfig, fontFamily: e.target.value })}
                      className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="Arial">Arial (Rasmi KPM)</option>
                      <option value="Times New Roman">Times New Roman</option>
                      <option value="Calibri">Calibri</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Saiz Fon (pt)</label>
                    <input
                      type="number"
                      min={9}
                      max={14}
                      value={layoutConfig.fontSize || 11}
                      onChange={(e) => setLayoutConfig({ ...layoutConfig, fontSize: Number(e.target.value) })}
                      className="w-full border border-slate-300 bg-white px-2.5 py-1.5 font-mono-tabular dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Jarak Baris</label>
                    <input
                      type="number"
                      step={0.05}
                      min={1.0}
                      max={2.0}
                      value={layoutConfig.lineSpacing || 1.35}
                      onChange={(e) => setLayoutConfig({ ...layoutConfig, lineSpacing: Number(e.target.value) })}
                      className="w-full border border-slate-300 bg-white px-2.5 py-1.5 font-mono-tabular dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Penjajaran Teks</label>
                    <select
                      value={layoutConfig.textAlignment || 'JUSTIFY'}
                      onChange={(e) =>
                        setLayoutConfig({ ...layoutConfig, textAlignment: e.target.value as 'LEFT' | 'JUSTIFY' })
                      }
                      className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="JUSTIFY">Justify (Kemas Rasmi)</option>
                      <option value="LEFT">Rata Kiri (Left)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { key: 'marginTopMm', label: 'Atas (mm)' },
                    { key: 'marginBottomMm', label: 'Bawah (mm)' },
                    { key: 'marginLeftMm', label: 'Kiri (mm)' },
                    { key: 'marginRightMm', label: 'Kanan (mm)' },
                  ].map((m) => (
                    <div key={m.key}>
                      <label className="mb-1 block text-[11px] font-semibold">{m.label}</label>
                      <input
                        type="number"
                        min={10}
                        max={40}
                        value={(layoutConfig as Record<string, number>)[m.key] ?? 18}
                        onChange={(e) =>
                          setLayoutConfig({ ...layoutConfig, [m.key]: Number(e.target.value) })
                        }
                        className="w-full border border-slate-300 bg-white px-2 py-1 font-mono-tabular dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  ))}
                </div>

                <label className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    checked={layoutConfig.showFooter !== false}
                    onChange={(e) => setLayoutConfig({ ...layoutConfig, showFooter: e.target.checked })}
                  />
                  Papar catatan kaki rasmi pada cetakan & PDF/DOCX
                </label>
              </div>
            )}

            {leftTab === 'AI' && (
              <div className="space-y-3">
                <h4 className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  Penyunting Nada Bahasa Rasmi AI (5 Gaya)
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Menukar laras bahasa surat tanpa mengubah tarikh, masa, nombor atau nama penerima.
                </p>
                <div className="space-y-1.5">
                  {TONES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setAiTone(t.value)}
                      className={`block w-full border px-3 py-2 text-left font-semibold ${
                        aiTone === t.value
                          ? 'border-[#0C1F44] bg-[#0C1F44] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Arahan Penyuntingan Tambahan (Pilihan)</label>
                  <input
                    type="text"
                    value={aiCustomInstruction}
                    onChange={(e) => setAiCustomInstruction(e.target.value)}
                    placeholder="cth: Tambah penekanan kehadiran wajib..."
                    className="w-full border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleRefineTone()}
                  disabled={refining}
                  className="flex w-full items-center justify-center gap-2 bg-[#1D4ED8] px-4 py-2.5 font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {refining ? 'Menyunting...' : 'Sunting Teks Dengan Nada Ini'}
                </button>
              </div>
            )}

            {leftTab === 'WORKFLOW' && (
              <div className="space-y-4">
                <div className="border border-blue-200 bg-blue-50/70 p-3 text-[11px] text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
                  <strong>Dasar Cetakan Terus:</strong> Guru dan penyedia surat boleh mencetak atau memuat turun PDF/DOCX secara serta-merta tanpa sekatan kelulusan. Aliran semakan di bawah adalah untuk rekod tadbir urus dan pengarkiban rasmi sekolah.
                </div>

                <div>
                  <label className="mb-1 block font-semibold">Catatan Semakan / Kelulusan</label>
                  <textarea
                    rows={2}
                    value={workflowNotes}
                    onChange={(e) => setWorkflowNotes(e.target.value)}
                    placeholder="Masukkan ulasan semakan atau pengesahan..."
                    className="w-full border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleWorkflowAction('SUBMIT')}
                    className="inline-flex items-center gap-1 bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                  >
                    <Send className="h-3 w-3" /> Hantar Semakan
                  </button>
                  {isApprover && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleWorkflowAction('APPROVE')}
                        className="inline-flex items-center gap-1 bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Luluskan
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleWorkflowAction('ISSUE')}
                        className="inline-flex items-center gap-1 bg-[#1D4ED8] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-800"
                      >
                        <FileCheck2 className="h-3 w-3" /> Terbitkan
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleWorkflowAction('ARCHIVE')}
                        className="inline-flex items-center gap-1 bg-slate-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                      >
                        Arkibkan
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleWorkflowAction('REJECT')}
                        className="inline-flex items-center gap-1 bg-red-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-800"
                      >
                        <XCircle className="h-3 w-3" /> Tolak
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleWorkflowAction('REOPEN_DRAFT')}
                    className="border border-slate-300 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  >
                    Buka Semula Draf
                  </button>
                </div>

                {/* Review History */}
                {approvals.length > 0 && (
                  <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div className="mb-2 font-bold uppercase text-slate-500">Jejak Kelulusan ({approvals.length})</div>
                    <div className="max-h-40 space-y-1.5 overflow-y-auto">
                      {approvals.map((ap) => (
                        <div key={ap.id} className="border border-slate-200 bg-slate-50 p-2 text-[11px] dark:border-slate-700 dark:bg-slate-800/50">
                          <div className="font-bold">
                            {ap.action}: {ap.from_status} → {ap.to_status}
                          </div>
                          <div className="text-slate-500">
                            {ap.reviewer_name} ({ap.reviewer_role}) · {ap.created_at}
                          </div>
                          {ap.notes && <div className="mt-0.5 italic">"{ap.notes}"</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Internal Comments */}
                <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                  <div className="mb-2 flex items-center gap-1 font-bold uppercase text-slate-500">
                    <MessageSquare className="h-3.5 w-3.5" /> Catatan Dalaman ({comments.length})
                  </div>
                  <form onSubmit={handleAddComment} className="mb-2 flex gap-1.5">
                    <input
                      type="text"
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Tulis catatan semakan dalaman..."
                      className="flex-1 border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                    />
                    <button
                      type="submit"
                      className="bg-[#0C1F44] px-3 py-1.5 font-bold text-white"
                    >
                      Hantar
                    </button>
                  </form>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto">
                    {comments.map((cm) => (
                      <div key={cm.id} className="border border-slate-200 p-2 text-[11px] dark:border-slate-700">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {cm.author_name} <span className="font-normal text-slate-400">({cm.author_role})</span>
                        </div>
                        <p className="mt-0.5 text-slate-700 dark:text-slate-300">{cm.comment_text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {leftTab === 'VERSIONS' && (
              <div className="space-y-3">
                <h4 className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <History className="h-4 w-4 text-blue-700" />
                  Sejarah Versi & Pemulihan ({versions.length})
                </h4>
                <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                  {versions.map((v) => (
                    <div key={v.id} className="flex items-center justify-between gap-2 p-3">
                      <div>
                        <div className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                          Versi v{v.version_number}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300">{v.change_summary}</div>
                        <div className="font-mono-tabular text-[10px] text-slate-400">
                          {v.created_by_name} · {v.created_at}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRestoreVersion(v.id, v.version_number)}
                        className="inline-flex shrink-0 items-center gap-1 border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                      >
                        <RotateCcw className="h-3 w-3" /> Pulihkan
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Manual Verification Sources & Warnings */}
          {(letter.validation_warnings.length > 0 || letter.manual_sources.length > 0) && (
            <div className="border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
              {letter.validation_warnings.length > 0 && (
                <div className="mb-3 space-y-1 border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                  <div className="flex items-center gap-1 font-bold">
                    <AlertTriangle className="h-3.5 w-3.5" /> Peringatan Pengesahan
                  </div>
                  {letter.validation_warnings.map((w, i) => (
                    <div key={i}>• {w}</div>
                  ))}
                </div>
              )}
              {letter.manual_sources.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200">
                    <BookOpen className="h-3.5 w-3.5 text-blue-700" /> Rujukan Buku Manual 2027 ({letter.manual_sources.length})
                  </div>
                  <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                    {letter.manual_sources.map((s, idx) => (
                      <div key={idx}>
                        • <strong>{s.section}</strong> (PDF m/s {s.pagePdf}, Bercetak {s.pagePrinted ?? '-'})
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Live A4 Preview */}
        <div className="lg:col-span-7">
          <div
            className="mx-auto max-w-[210mm] border border-slate-300 bg-white text-black shadow-sm print:border-0 print:shadow-none"
            style={{
              fontFamily: layoutConfig.fontFamily || 'Arial, sans-serif',
              fontSize: `${layoutConfig.fontSize || 11}pt`,
              lineHeight: layoutConfig.lineSpacing || 1.35,
              paddingTop: `${layoutConfig.marginTopMm ?? 18}mm`,
              paddingBottom: `${layoutConfig.marginBottomMm ?? 18}mm`,
              paddingLeft: `${layoutConfig.marginLeftMm ?? 22}mm`,
              paddingRight: `${layoutConfig.marginRightMm ?? 20}mm`,
            }}
          >
            {/* Letterhead Header (LEFT default, CENTER, or DUAL) */}
            <div className="border-b-2 border-black pb-3">
              {headerMode === 'CENTER' ? (
                <div className="text-center">
                  <img
                    src={headerSettings.logo_left_path || '/assets/letter/img_p0_1.png'}
                    alt="Logo Sekolah"
                    className="mx-auto mb-2 h-16 w-auto object-contain"
                  />
                  <div className="text-[12pt] font-bold uppercase tracking-wide">{headerSettings.school_name}</div>
                  <div className="text-[9pt]">
                    {headerSettings.address_line_1}, {headerSettings.address_line_2}
                  </div>
                  <div className="text-[8.5pt]">
                    Kod Sekolah: {headerSettings.school_code} · Tel: {headerSettings.phone} · E-mel: {headerSettings.email}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4">
                  <img
                    src={headerSettings.logo_left_path || '/assets/letter/img_p0_1.png'}
                    alt="Logo Sekolah"
                    className="h-16 w-16 shrink-0 object-contain"
                  />
                  <div className={headerMode === 'DUAL' ? 'flex-1 text-center' : 'flex-1 text-left'}>
                    <div className="text-[11.5pt] font-bold uppercase tracking-wide leading-tight">
                      {headerSettings.school_name}
                    </div>
                    <div className="mt-0.5 text-[9pt] leading-snug">
                      {headerSettings.address_line_1}, {headerSettings.address_line_2}
                    </div>
                    <div className="text-[8.5pt] leading-snug">
                      Kod Sekolah: {headerSettings.school_code} · Tel: {headerSettings.phone} · E-mel: {headerSettings.email}
                    </div>
                    {headerSettings.website && (
                      <div className="text-[8pt] text-slate-700">Laman Web: {headerSettings.website}</div>
                    )}
                  </div>
                  {headerMode === 'DUAL' && (
                    <img
                      src={headerSettings.logo_right_path || '/assets/letter/img_p0_2.png'}
                      alt="Jata Negara"
                      className="h-14 w-14 shrink-0 object-contain"
                    />
                  )}
                </div>
              )}
              {headerSettings.slogan_text && (
                <div className="mt-2 text-center text-[8pt] font-bold uppercase tracking-wider">
                  {headerSettings.slogan_text}
                </div>
              )}
            </div>

            {/* Ruj. Kami & Tarikh (Right Aligned Metadata Block) */}
            <div className="mt-4 flex justify-end text-[10pt]">
              <table className="border-collapse">
                <tbody>
                  <tr>
                    <td className="pr-2 font-semibold">Ruj. Kami</td>
                    <td className="pr-1.5">:</td>
                    <td className="font-mono-tabular">{refDisplay}</td>
                  </tr>
                  <tr>
                    <td className="pr-2 font-semibold">Tarikh</td>
                    <td className="pr-1.5">:</td>
                    <td>{letterDate || '................................'}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Recipient Block */}
            <div className="mt-4 whitespace-pre-line text-[10.5pt] font-semibold leading-snug">
              {recipientDisplay}
            </div>
            {recipientAddress && (
              <div className="whitespace-pre-line text-[10pt] leading-snug">{recipientAddress}</div>
            )}

            {/* Salutation */}
            <div className="mt-5 text-[10.5pt]">{salutation}</div>

            {/* Subject */}
            <div className="mt-3 text-[11pt] font-bold uppercase leading-snug">{subject}</div>

            {/* Opening */}
            {openingText && (
              <p
                className="mt-3"
                style={{ textAlign: layoutConfig.textAlignment === 'LEFT' ? 'left' : 'justify' }}
              >
                {openingText}
              </p>
            )}

            {/* Paragraphs with optional [PAGE_BREAK] dividers */}
            <div className="mt-3 space-y-3">
              {pageBlocks.map((block, bIdx) => (
                <React.Fragment key={bIdx}>
                  {bIdx > 0 && (
                    <div className="my-6 border-t border-dashed border-slate-400 pt-1 text-center font-mono-tabular text-[9pt] text-slate-400 print:break-before-page print:border-0 print:opacity-0">
                      --- PEMISAH HALAMAN ---
                    </div>
                  )}
                  {block
                    .split(/\n{2,}/)
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((para, pIdx) => (
                      <p
                        key={pIdx}
                        className="whitespace-pre-wrap"
                        style={{ textAlign: layoutConfig.textAlignment === 'LEFT' ? 'left' : 'justify' }}
                      >
                        {para}
                      </p>
                    ))}
                </React.Fragment>
              ))}
            </div>

            {/* Closing & Slogan */}
            <div className="mt-5">{closingText}</div>
            {sloganBlock && <div className="mt-4 font-bold uppercase">{sloganBlock}</div>}
            <div className="mt-3">Saya yang menjalankan amanah,</div>

            {/* Clean Blank Signature Space (Ruang tandatangan rasmi kosong dengan nama & jawatan sahaja) */}
            <div className="mt-14">
              <div className="font-bold uppercase">({signatoryName})</div>
              <div>{signatoryTitle}</div>
            </div>

            {/* s.k. & Attachments */}
            {skText.trim() && (
              <div className="mt-6 border-t border-slate-300 pt-3 text-[9.5pt]">
                <div className="font-bold">s.k.:</div>
                <div className="whitespace-pre-line">{skText}</div>
              </div>
            )}
            {attachmentsText.trim() && (
              <div className="mt-3 text-[9.5pt]">
                <div className="font-bold">Lampiran:</div>
                <div className="whitespace-pre-line">{attachmentsText}</div>
              </div>
            )}

            {/* Footer */}
            {layoutConfig.showFooter !== false && headerSettings.footer_text && (
              <div className="mt-8 border-t border-slate-200 pt-2 text-center text-[8pt] text-slate-600">
                {headerSettings.footer_text}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
