import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  FilePlus2,
  FileSignature,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Lock,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
} from 'lucide-react';
import { apiFetch, downloadAuthenticatedBlob } from '../lib/api';
import type {
  AuthUser,
  ChatbotToLetterContext,
  CommitteeSummary,
  GeneratedLetter,
  LetterTemplate,
  OfficialLetterData,
  SmartLetterDashboardStats,
  SmartLetterExternalRecipient,
  SmartLetterHeaderSettings,
  SmartLetterRecipientGroup,
  SmartLetterRecord,
  SmartLetterReferenceSequence,
  SmartLetterSignatory,
  SmartLetterTemplate,
  StaffMember,
  Teacher,
} from '../types';
import { OfficialLetterDocument } from './OfficialLetterDocument';
import { SmartLetterDashboard } from './smartLetter/SmartLetterDashboard';
import { SmartLetterComposer } from './smartLetter/SmartLetterComposer';
import { SmartLetterA4Editor } from './smartLetter/SmartLetterA4Editor';
import { SmartLetterArchive } from './smartLetter/SmartLetterArchive';
import { SmartLetterAdminConfig } from './smartLetter/SmartLetterAdminConfig';

interface LetterGeneratorViewProps {
  authUser: AuthUser | null;
  teachers: Teacher[];
  onOpenAuth: () => void;
  chatbotContext?: ChatbotToLetterContext | null;
  onClearChatbotContext?: () => void;
}

const FALLBACK_HEADER_SETTINGS: SmartLetterHeaderSettings = {
  school_name: 'SEKOLAH MENENGAH KEBANGSAAN TERIANG HILIR',
  school_code: 'NEE0028',
  address_line_1: 'KM 1, Jalan Sungai Buloh, Simpang Durian',
  address_line_2: '72400 Jelebu, Negeri Sembilan',
  phone: '06-4914411',
  email: 'nee0028@moe.edu.my',
  website: 'www.smkterianghilir1.edu.my',
  slogan_text: 'KEBERSAMAAN THRIANS MEMACU KECEMERLANGAN · “BERKHIDMAT UNTUK NEGARA”',
  logo_left_path: '/assets/letter/img_p0_1.png',
  logo_right_path: '/assets/letter/img_p0_2.png',
  logo_position: 'LEFT',
  default_ref_mode: 'HANDWRITTEN',
  default_font_family: 'Arial',
  default_font_size: 11,
  default_line_spacing: 1.35,
  margin_top_mm: 18,
  margin_bottom_mm: 18,
  margin_left_mm: 22,
  margin_right_mm: 20,
  footer_text: 'Dokumen rasmi SMK Teriang Hilir · Dijana melalui e-MANUAL360 AI',
};

type LetterSubTab =
  | 'DASHBOARD'
  | 'COMPOSE'
  | 'EDITOR'
  | 'ARCHIVE'
  | 'CONFIG'
  | 'OFFICIAL'
  | 'DRAFTS';

export const LetterGeneratorView: React.FC<LetterGeneratorViewProps> = ({
  authUser,
  teachers,
  onOpenAuth,
  chatbotContext,
  onClearChatbotContext,
}) => {
  const isAdmin =
    authUser &&
    (authUser.role === 'SUPER_ADMIN' || authUser.role === 'ADMIN' || authUser.role === 'PENTADBIR');
  const [activeSubTab, setActiveSubTab] = useState<LetterSubTab>(
    chatbotContext ? 'COMPOSE' : 'DASHBOARD'
  );

  // Smart Letter Generator 1.0 State
  const [smartDashboard, setSmartDashboard] = useState<SmartLetterDashboardStats | null>(null);
  const [smartLetters, setSmartLetters] = useState<SmartLetterRecord[]>([]);
  const [smartTemplates, setSmartTemplates] = useState<SmartLetterTemplate[]>([]);
  const [headerSettings, setHeaderSettings] = useState<SmartLetterHeaderSettings>(FALLBACK_HEADER_SETTINGS);
  const [signatories, setSignatories] = useState<SmartLetterSignatory[]>([]);
  const [externalRecipients, setExternalRecipients] = useState<SmartLetterExternalRecipient[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [recipientGroups, setRecipientGroups] = useState<SmartLetterRecipientGroup[]>([]);
  const [refSequences, setRefSequences] = useState<SmartLetterReferenceSequence[]>([]);
  const [smartLoading, setSmartLoading] = useState(true);
  const [activeSmartLetterId, setActiveSmartLetterId] = useState<string | null>(null);
  const [composerPresetCategory, setComposerPresetCategory] = useState<string | undefined>(undefined);
  const [archiveStatusFilter, setArchiveStatusFilter] = useState<string>('SEMUA');
  const [configInitialTab, setConfigInitialTab] = useState<
    'templates' | 'header' | 'signatories' | 'recipients' | 'sequences'
  >('templates');

  // Official 2027 Letter State (Accessible to ALL teachers directly)
  const [officialTeacherId, setOfficialTeacherId] = useState('');
  const [teacherSearch, setTeacherSearch] = useState('');
  const [officialRuj, setOfficialRuj] = useState('SMKTH. 800-1/9/1(   )');
  const [officialTarikh, setOfficialTarikh] = useState('');
  const [officialLetter, setOfficialLetter] = useState<OfficialLetterData | null>(null);
  const [loadingOfficial, setLoadingOfficial] = useState(false);
  const [syncingAiOfficial, setSyncingAiOfficial] = useState(false);
  const [showRefs, setShowRefs] = useState(false);
  const [exportingAllZip, setExportingAllZip] = useState(false);

  // Admin Committee / Custom Drafts Workflow State
  const [mode, setMode] = useState<'INDIVIDUAL' | 'BATCH'>('INDIVIDUAL');
  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [committees, setCommittees] = useState<CommitteeSummary[]>([]);
  const [letters, setLetters] = useState<GeneratedLetter[]>([]);
  const [selectedLetter, setSelectedLetter] = useState<GeneratedLetter | null>(null);

  const [templateId, setTemplateId] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [selectedCommitteeId, setSelectedCommitteeId] = useState('');
  const [portfolioOverride, setPortfolioOverride] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [letterDate, setLetterDate] = useState('');
  const [aiDuties, setAiDuties] = useState('');
  const [suggestingAi, setSuggestingAi] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [selectedBatchIds, setSelectedBatchIds] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState('');

  const [editingLetter, setEditingLetter] = useState(false);
  const [editSubject, setEditSubject] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editRef, setEditRef] = useState('');
  const [editDate, setEditDate] = useState('');
  const [showTplEditor, setShowTplEditor] = useState(false);
  const [tplBody, setTplBody] = useState('');
  const [tplSubject, setTplSubject] = useState('');

  const loadData = async () => {
    const [tRes, cRes, lRes] = await Promise.all([
      apiFetch<{ templates: LetterTemplate[] }>('/api/letters/templates'),
      apiFetch<{ committees: CommitteeSummary[] }>('/api/committees'),
      apiFetch<{ letters: GeneratedLetter[] }>('/api/letters'),
    ]);
    setTemplates(tRes.templates);
    if (tRes.templates[0] && !templateId) {
      setTemplateId(tRes.templates[0].id);
      setTplSubject(tRes.templates[0].subject_template);
      setTplBody(tRes.templates[0].body_template);
    }
    setCommittees(cRes.committees);
    if (cRes.committees[0] && !selectedCommitteeId) {
      setSelectedCommitteeId(cRes.committees[0].id);
    }
    setLetters(lRes.letters);
    if (lRes.letters[0] && !selectedLetter) {
      setSelectedLetter(lRes.letters[0]);
    }
  };

  const loadSmartLetterData = async () => {
    setSmartLoading(true);
    try {
      const [dashRes, listRes, tplRes, hdrRes, sigRes, recRes, seqRes] = await Promise.all([
        apiFetch<SmartLetterDashboardStats>('/api/smart-letters/dashboard'),
        apiFetch<{ letters: SmartLetterRecord[] }>('/api/smart-letters'),
        apiFetch<{ templates: SmartLetterTemplate[] }>('/api/smart-letters/templates'),
        apiFetch<{ settings: SmartLetterHeaderSettings }>('/api/smart-letters/settings/header'),
        apiFetch<{ signatories: SmartLetterSignatory[] }>('/api/smart-letters/signatories'),
        apiFetch<{
          external: SmartLetterExternalRecipient[];
          staff: StaffMember[];
          groups: SmartLetterRecipientGroup[];
        }>('/api/smart-letters/recipients'),
        apiFetch<{ sequences: SmartLetterReferenceSequence[] }>('/api/smart-letters/references/sequences'),
      ]);
      setSmartDashboard(dashRes);
      setSmartLetters(listRes.letters);
      setSmartTemplates(tplRes.templates);
      if (hdrRes.settings) setHeaderSettings(hdrRes.settings);
      setSignatories(sigRes.signatories);
      setExternalRecipients(recRes.external);
      setStaffMembers(recRes.staff);
      setRecipientGroups(recRes.groups);
      setRefSequences(seqRes.sequences);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memuatkan modul Smart Letter Generator.');
    } finally {
      setSmartLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    void loadSmartLetterData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser]);

  useEffect(() => {
    if (chatbotContext) {
      setActiveSubTab('COMPOSE');
    }
  }, [chatbotContext]);

  useEffect(() => {
    if (teachers.length > 0) {
      if (!officialTeacherId) {
        setOfficialTeacherId(authUser?.teacherId || teachers[0].id);
      }
      if (!selectedTeacherId) {
        setSelectedTeacherId(teachers[0].id);
      }
    }
  }, [teachers, authUser, officialTeacherId, selectedTeacherId]);

  useEffect(() => {
    if (!officialTeacherId) return;
    let mounted = true;
    setLoadingOfficial(true);
    const params = new URLSearchParams();
    if (officialRuj.trim()) params.set('rujKami', officialRuj.trim());
    if (officialTarikh.trim()) params.set('tarikh', officialTarikh.trim());
    apiFetch<{ letter: OfficialLetterData }>(
      `/api/letters/official/${officialTeacherId}?${params.toString()}`
    )
      .then((res) => {
        if (mounted) setOfficialLetter(res.letter);
      })
      .catch((err) => {
        if (mounted) setFeedback(err instanceof Error ? err.message : 'Gagal memuatkan surat.');
      })
      .finally(() => mounted && setLoadingOfficial(false));
    return () => {
      mounted = false;
    };
  }, [officialTeacherId, officialRuj, officialTarikh]);

  const filteredTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.full_name.toLowerCase().includes(q) ||
        t.jawatan_hakiki.toLowerCase().includes(q) ||
        String(t.bil_manual).includes(q)
    );
  }, [teachers, teacherSearch]);

  const handleSyncOfficialAi = async () => {
    if (!officialTeacherId) return;
    setSyncingAiOfficial(true);
    setFeedback('');
    try {
      const res = await apiFetch<{ letter: OfficialLetterData }>(
        `/api/letters/official/${officialTeacherId}/ai-sync`,
        {
          method: 'POST',
          body: JSON.stringify({
            rujKami: officialRuj.trim() || undefined,
            tarikh: officialTarikh.trim() || undefined,
          }),
        }
      );
      setOfficialLetter(res.letter);
      setFeedback(
        res.letter.aiVerified
          ? `Jawatan 4 bidang bagi ${res.letter.teacherName} telah disemak silang & diselaraskan oleh AI daripada Buku Manual 2027.`
          : `Rekod kanonik Buku Manual 2027 bagi ${res.letter.teacherName} telah dimuatkan.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menyelaraskan jawatan dengan AI.');
    } finally {
      setSyncingAiOfficial(false);
    }
  };

  const handleDownloadOfficialDocx = async () => {
    if (!officialLetter) return;
    setFeedback('');
    const params = new URLSearchParams();
    if (officialRuj.trim()) params.set('rujKami', officialRuj.trim());
    if (officialTarikh.trim()) params.set('tarikh', officialTarikh.trim());
    const safeName = officialLetter.teacherName.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    try {
      await downloadAuthenticatedBlob(
        `/api/letters/official/${officialLetter.teacherId}/docx?${params.toString()}`,
        `Surat_Lantikan_${safeName}_2027.docx`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memuat turun fail DOCX.');
    }
  };

  const handleDownloadOfficialPdf = async () => {
    if (!officialLetter) return;
    setFeedback('');
    const params = new URLSearchParams();
    if (officialRuj.trim()) params.set('rujKami', officialRuj.trim());
    if (officialTarikh.trim()) params.set('tarikh', officialTarikh.trim());
    const safeName = officialLetter.teacherName.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    try {
      await downloadAuthenticatedBlob(
        `/api/letters/official/${officialLetter.teacherId}/pdf?${params.toString()}`,
        `Surat_Lantikan_${safeName}_2027.pdf`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memuat turun fail PDF.');
    }
  };

  const handleExportAllOfficialZip = async () => {
    setExportingAllZip(true);
    setFeedback('');
    try {
      await downloadAuthenticatedBlob(
        '/api/letters/official-zip',
        'Surat_Lantikan_Rasmi_SMKTH_2027.zip',
        {
          method: 'POST',
          body: JSON.stringify({
            rujKami: officialRuj.trim() || undefined,
            tarikh: officialTarikh.trim() || undefined,
          }),
        }
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal mengeksport ZIP rasmi.');
    } finally {
      setExportingAllZip(false);
    }
  };

  const handleSuggestDuties = async () => {
    setSuggestingAi(true);
    setFeedback('');
    try {
      const teacher = teachers.find((t) => t.id === selectedTeacherId);
      const comm = committees.find((c) => c.id === selectedCommitteeId);
      const res = await apiFetch<{ suggestions: string }>('/api/letters/suggest-duties', {
        method: 'POST',
        body: JSON.stringify({
          portfolioTitle:
            mode === 'BATCH'
              ? comm?.name || 'Jawatankuasa Sekolah'
              : portfolioOverride || teacher?.jawatan_hakiki || 'Jawatankuasa Sekolah',
          unitBidang: teacher?.unit_bidang || comm?.category || 'SMK Teriang Hilir',
          officialDuties: 'Tugas rasmi berdasarkan Buku Manual Pengurusan SMKTH 2027.',
        }),
      });
      setAiDuties(res.suggestions);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menjana cadangan AI.');
    } finally {
      setSuggestingAi(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setFeedback('');
    try {
      const res = await apiFetch<{ letters: GeneratedLetter[] }>('/api/letters/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          templateId,
          teacherIds: mode === 'INDIVIDUAL' ? [selectedTeacherId] : [],
          committeeId: mode === 'BATCH' ? selectedCommitteeId : undefined,
          portfolioTitleOverride: portfolioOverride.trim() || undefined,
          referenceNumber: referenceNumber.trim() || null,
          letterDate: letterDate.trim() || null,
          aiSuggestedDuties: aiDuties.trim() || null,
        }),
      });
      setFeedback(`${res.letters.length} surat draf berjaya dijana untuk semakan pentadbir.`);
      await loadData();
      if (res.letters[0]) setSelectedLetter(res.letters[0]);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Penjanaan surat gagal.');
    } finally {
      setGenerating(false);
    }
  };

  const handleUpdateLetter = async (newStatus?: GeneratedLetter['status']) => {
    if (!selectedLetter) return;
    try {
      const res = await apiFetch<{ letter: GeneratedLetter }>(`/api/letters/${selectedLetter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: newStatus || selectedLetter.status,
          subject: editingLetter ? editSubject : undefined,
          renderedBody: editingLetter ? editBody : undefined,
          referenceNumber: editingLetter ? editRef : undefined,
          letterDate: editingLetter ? editDate : undefined,
        }),
      });
      setSelectedLetter(res.letter);
      setEditingLetter(false);
      setFeedback(
        newStatus === 'DILULUSKAN'
          ? 'Surat rasmi telah DILULUSKAN dan kini tersedia dalam MyTeacher360.'
          : 'Perubahan surat telah disimpan.'
      );
      loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal mengemas kini surat.');
    }
  };

  const handleBatchZip = async () => {
    const ids = Object.keys(selectedBatchIds).filter((id) => selectedBatchIds[id]);
    const targetIds = ids.length > 0 ? ids : letters.map((l) => l.id);
    if (targetIds.length === 0) return;
    try {
      await downloadAuthenticatedBlob(
        '/api/letters/batch-zip',
        'Surat_Lantikan_Kelompok_SMKTH_2027.zip',
        {
          method: 'POST',
          body: JSON.stringify({ letterIds: targetIds }),
        }
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal eksport ZIP.');
    }
  };

  const handleSaveTemplate = async () => {
    if (!templateId) return;
    await apiFetch(`/api/letters/templates/${templateId}`, {
      method: 'PUT',
      body: JSON.stringify({ subjectTemplate: tplSubject, bodyTemplate: tplBody }),
    });
    setShowTplEditor(false);
    setFeedback('Templat surat berjaya dikemas kini.');
    loadData();
  };

  return (
    <div className="space-y-4">
      {/* Sub-mode Switcher */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setActiveSubTab('DASHBOARD')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold ${
              activeSubTab === 'DASHBOARD'
                ? 'bg-[#0C1F44] text-white'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5 text-amber-400" />
            Dashboard Surat
          </button>
          <button
            type="button"
            onClick={() => {
              setComposerPresetCategory(undefined);
              setActiveSubTab('COMPOSE');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold ${
              activeSubTab === 'COMPOSE'
                ? 'bg-[#0C1F44] text-white'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Cipta Surat AI
          </button>
          {activeSmartLetterId && (
            <button
              type="button"
              onClick={() => setActiveSubTab('EDITOR')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold ${
                activeSubTab === 'EDITOR'
                  ? 'bg-[#0C1F44] text-white'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <FileText className="h-3.5 w-3.5 text-amber-400" />
              Editor A4
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveSubTab('ARCHIVE')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold ${
              activeSubTab === 'ARCHIVE'
                ? 'bg-[#0C1F44] text-white'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Arkib & Semakan ({smartLetters.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('CONFIG')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold ${
              activeSubTab === 'CONFIG'
                ? 'bg-[#0C1F44] text-white'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            Templat & Tetapan
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('OFFICIAL')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold ${
              activeSubTab === 'OFFICIAL'
                ? 'bg-[#0C1F44] text-white'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <FileSignature className="h-3.5 w-3.5 text-amber-400" />
            Surat Lantikan 2027
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('DRAFTS')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold ${
              activeSubTab === 'DRAFTS'
                ? 'bg-[#0C1F44] text-white'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            Draf Jawatankuasa ({letters.length})
          </button>
        </div>

        {isAdmin && activeSubTab === 'OFFICIAL' && (
          <button
            type="button"
            onClick={handleExportAllOfficialZip}
            disabled={exportingAllZip}
            className="inline-flex items-center gap-1.5 bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
          >
            <Archive className="h-3.5 w-3.5" />
            {exportingAllZip ? 'Menjana ZIP...' : `Eksport ZIP Semua ${teachers.length} Guru`}
          </button>
        )}
      </div>

      {feedback && (
        <div className="no-print border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-200">
          {feedback}
        </div>
      )}

      {activeSubTab === 'DASHBOARD' && (
        <SmartLetterDashboard
          dashboard={smartDashboard}
          loading={smartLoading}
          onCreateNew={(presetCat) => {
            setComposerPresetCategory(presetCat);
            setActiveSubTab('COMPOSE');
          }}
          onOpenArchive={(statusFilter) => {
            setArchiveStatusFilter(statusFilter || 'SEMUA');
            setActiveSubTab('ARCHIVE');
          }}
          onOpenLetter={(letterId) => {
            setActiveSmartLetterId(letterId);
            setActiveSubTab('EDITOR');
          }}
          onOpenConfig={(cfgTab) => {
            setConfigInitialTab(cfgTab);
            setActiveSubTab('CONFIG');
          }}
          onOpenOfficial2027={() => setActiveSubTab('OFFICIAL')}
        />
      )}

      {activeSubTab === 'COMPOSE' && (
        <SmartLetterComposer
          authUser={authUser}
          templates={smartTemplates}
          signatories={signatories}
          teachers={teachers}
          staff={staffMembers}
          externalRecipients={externalRecipients}
          recipientGroups={recipientGroups}
          initialCategory={composerPresetCategory}
          chatbotContext={chatbotContext}
          onClearChatbotContext={onClearChatbotContext}
          onOpenAuth={onOpenAuth}
          onLetterCreated={(created) => {
            setActiveSmartLetterId(created.id);
            setActiveSubTab('EDITOR');
            void loadSmartLetterData();
          }}
        />
      )}

      {activeSubTab === 'EDITOR' && activeSmartLetterId && (
        <SmartLetterA4Editor
          letterId={activeSmartLetterId}
          authUser={authUser}
          headerSettings={headerSettings}
          signatories={signatories}
          sequences={refSequences}
          onBack={() => setActiveSubTab('ARCHIVE')}
          onRefresh={loadSmartLetterData}
          onOpenAuth={onOpenAuth}
        />
      )}

      {activeSubTab === 'ARCHIVE' && (
        <SmartLetterArchive
          authUser={authUser}
          letters={smartLetters}
          initialStatusFilter={archiveStatusFilter}
          onRefresh={loadSmartLetterData}
          onOpenEditor={(letterId) => {
            setActiveSmartLetterId(letterId);
            setActiveSubTab('EDITOR');
          }}
          onOpenAuth={onOpenAuth}
        />
      )}

      {activeSubTab === 'CONFIG' && (
        <SmartLetterAdminConfig
          authUser={authUser}
          initialSubTab={configInitialTab}
          templates={smartTemplates}
          headerSettings={headerSettings}
          signatories={signatories}
          externalRecipients={externalRecipients}
          sequences={refSequences}
          teachers={teachers}
          onRefresh={loadSmartLetterData}
          onUseTemplate={(cat) => {
            setComposerPresetCategory(cat);
            setActiveSubTab('COMPOSE');
          }}
          onOpenAuth={onOpenAuth}
        />
      )}

      {activeSubTab === 'OFFICIAL' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Teacher Selector for Official 2027 Appointment Letter */}
          <div className="no-print space-y-4 lg:col-span-4">
            <div className="space-y-3 border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 pb-2.5 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Pilih Nama Guru
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Jawatan 4 bidang diisi tepat daripada Buku Manual Pengurusan SMKTH 2027. Semua guru boleh muat turun dan cetak surat ini secara terus.
                </p>
              </div>

              <div className="relative">
                <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={teacherSearch}
                  onChange={(e) => setTeacherSearch(e.target.value)}
                  placeholder="Cari nama guru atau jawatan..."
                  className="w-full border border-slate-300 bg-slate-50 py-2 pr-3 pl-8 text-xs text-slate-900 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                {filteredTeachers.map((t) => {
                  const selected = officialTeacherId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setOfficialTeacherId(t.id)}
                      className={`block w-full px-3 py-2 text-left text-xs transition ${
                        selected
                          ? 'bg-[#0C1F44] text-white'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="font-bold">
                        <span className="font-mono-tabular opacity-75">{t.bil_manual}.</span>{' '}
                        {t.full_name}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] ${
                          selected ? 'text-amber-300' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {t.jawatan_hakiki} ({t.gred})
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2.5 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Ruj. Kami (Lalai Rasmi)
                  </label>
                  <input
                    type="text"
                    value={officialRuj}
                    onChange={(e) => setOfficialRuj(e.target.value)}
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 font-mono-tabular text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Tarikh Surat (Lalai Rasmi)
                  </label>
                  <input
                    type="text"
                    value={officialTarikh}
                    onChange={(e) => setOfficialTarikh(e.target.value)}
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 font-mono-tabular text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Official A4 Letter Preview + Download & Print Controls */}
          <div className="lg:col-span-8">
            <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {officialLetter
                    ? `Pratonton Surat Rasmi: ${officialLetter.teacherName}`
                    : 'Memuatkan surat rasmi...'}
                </div>
                {officialLetter && (
                  <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {officialLetter.aiVerified
                      ? 'Disahkan AI 100% daripada Buku Manual Pengurusan SMKTH 2027'
                      : 'Sumber Kanonik Buku Manual Pengurusan SMKTH 2027'}
                    {officialLetter.sourceReferences && officialLetter.sourceReferences.length > 0
                      ? ` · ${officialLetter.sourceReferences.length} rujukan halaman`
                      : ''}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSyncOfficialAi}
                  disabled={!officialTeacherId || loadingOfficial || syncingAiOfficial}
                  className="inline-flex items-center gap-1.5 border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingAiOfficial ? 'animate-spin' : ''}`} />
                  {syncingAiOfficial ? 'Menyelaras AI...' : 'Selaras AI daripada Manual'}
                </button>
                {officialLetter?.sourceReferences && officialLetter.sourceReferences.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowRefs((v) => !v)}
                    className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {showRefs ? 'Tutup Rujukan' : 'Rujukan Halaman'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadOfficialPdf}
                  disabled={!officialLetter || loadingOfficial || syncingAiOfficial}
                  className="inline-flex items-center gap-1.5 bg-[#1f5f52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#184b41] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Muat Turun PDF
                </button>
                <button
                  type="button"
                  onClick={handleDownloadOfficialDocx}
                  disabled={!officialLetter || loadingOfficial || syncingAiOfficial}
                  className="inline-flex items-center gap-1.5 bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Muat Turun DOCX
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  disabled={!officialLetter || loadingOfficial || syncingAiOfficial}
                  className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak
                </button>
              </div>
            </div>

            {showRefs && officialLetter?.sourceReferences && officialLetter.sourceReferences.length > 0 && (
              <div className="no-print mb-3 border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-2 font-bold text-slate-800 dark:text-slate-100">
                  Rujukan Halaman Buku Manual Pengurusan SMKTH 2027 (Tidak Dicetak pada Surat)
                </div>
                <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                  {officialLetter.sourceReferences.map((ref, idx) => (
                    <div key={`${ref.aspect}-${idx}`} className="flex items-start justify-between gap-3 py-1.5">
                      <div>
                        <span className="font-bold text-blue-800 dark:text-blue-300">{ref.aspect}</span> ·{' '}
                        <span className="text-slate-800 dark:text-slate-200">{ref.item}</span>
                        {ref.section && (
                          <span className="ml-1 text-[11px] text-slate-500">({ref.section})</span>
                        )}
                      </div>
                      <span className="shrink-0 font-mono-tabular text-[11px] text-slate-500">
                        PDF m/s {ref.pagePdf}
                        {ref.pagePrinted ? ` · Bercetak m/s ${ref.pagePrinted}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {loadingOfficial || !officialLetter ? (
              <div className="border border-slate-200 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                Menjana paparan surat lantikan rasmi 2027 daripada Buku Manual...
              </div>
            ) : (
              <OfficialLetterDocument letter={officialLetter} />
            )}
          </div>
        </div>
      ) : null}

      {activeSubTab === 'DRAFTS' && (
        <>
          {!isAdmin && (
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  Log masuk sebagai <strong>PENTADBIR</strong> atau <strong>SUPER ADMIN</strong> untuk menjana draf jawatankuasa tambahan, menyunting templat, meluluskan surat, atau mengeksport ZIP kelompok.
                </span>
              </div>
              <button
                onClick={onOpenAuth}
                className="bg-[#0C1F44] px-3.5 py-1.5 font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
              >
                Log Masuk Pentadbir
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left Control Column */}
            <div className="no-print space-y-4 lg:col-span-5">
              {isAdmin && (
                <form
                  onSubmit={handleGenerate}
                  className="space-y-3.5 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Jana Draf Surat Khusus
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowTplEditor((v) => !v)}
                      className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                    >
                      {showTplEditor ? 'Tutup Templat' : 'Sunting Templat'}
                    </button>
                  </div>

                  {showTplEditor && (
                    <div className="space-y-2 border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                      <label className="block text-[11px] font-bold">Templat Tajuk</label>
                      <input
                        type="text"
                        value={tplSubject}
                        onChange={(e) => setTplSubject(e.target.value)}
                        className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                      <label className="block text-[11px] font-bold">Templat Isi Surat</label>
                      <textarea
                        rows={5}
                        value={tplBody}
                        onChange={(e) => setTplBody(e.target.value)}
                        className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={handleSaveTemplate}
                        className="bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Simpan Templat
                      </button>
                    </div>
                  )}

                  <div className="flex border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setMode('INDIVIDUAL')}
                      className={`flex-1 py-2 text-xs font-bold ${
                        mode === 'INDIVIDUAL'
                          ? 'bg-[#0C1F44] text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Mod A: Individu
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('BATCH')}
                      className={`flex-1 py-2 text-xs font-bold ${
                        mode === 'BATCH'
                          ? 'bg-[#0C1F44] text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Mod B: Kelompok (JK)
                    </button>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Templat Surat
                    </label>
                    <select
                      value={templateId}
                      onChange={(e) => setTemplateId(e.target.value)}
                      className="w-full border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {mode === 'INDIVIDUAL' ? (
                    <>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Pilih Guru
                        </label>
                        <select
                          value={selectedTeacherId}
                          onChange={(e) => setSelectedTeacherId(e.target.value)}
                          className="w-full border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          {teachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.bil_manual}. {t.full_name} ({t.jawatan_hakiki})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Portfolio Lantikan Khusus (Pilihan — lalai ikut manual)
                        </label>
                        <input
                          type="text"
                          value={portfolioOverride}
                          onChange={(e) => setPortfolioOverride(e.target.value)}
                          placeholder="Biarkan kosong untuk guna portfolio manual pertama"
                          className="w-full border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                      </div>
                    </>
                  ) : (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Pilih Jawatankuasa (Jana semua ahli sekaligus)
                      </label>
                      <select
                        value={selectedCommitteeId}
                        onChange={(e) => setSelectedCommitteeId(e.target.value)}
                        className="w-full border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                      >
                        {committees.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} — {c.name} ({c.member_count} ahli)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        No. Rujukan (jika ada)
                      </label>
                      <input
                        type="text"
                        value={referenceNumber}
                        onChange={(e) => setReferenceNumber(e.target.value)}
                        placeholder="Kosongkan jika tiada"
                        className="w-full border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Tarikh Surat (jika ada)
                      </label>
                      <input
                        type="text"
                        value={letterDate}
                        onChange={(e) => setLetterDate(e.target.value)}
                        placeholder="cth: 04 Januari 2027"
                        className="w-full border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Cadangan Tugas Tambahan AI (Diasingkan daripada Manual)
                      </label>
                      <button
                        type="button"
                        onClick={handleSuggestDuties}
                        disabled={suggestingAi}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:underline dark:text-amber-400"
                      >
                        <Sparkles className="h-3 w-3" />
                        {suggestingAi ? 'Menjana...' : 'Jana Cadangan AI'}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={aiDuties}
                      onChange={(e) => setAiDuties(e.target.value)}
                      placeholder="Pilihan: AI hanya mencadangkan tugas sokongan berlabel berasingan daripada tugas rasmi manual."
                      className="w-full border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={generating}
                    className="flex w-full items-center justify-center gap-2 bg-[#0C1F44] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    {generating ? 'Sedang menjana draf...' : 'Jana Draf Surat Lantikan'}
                  </button>
                </form>
              )}

              {/* Letter Queue List */}
              <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Senarai Surat (<span className="font-mono-tabular">{letters.length}</span>)
                  </h3>
                  {isAdmin && letters.length > 0 && (
                    <button
                      onClick={handleBatchZip}
                      className="inline-flex items-center gap-1 bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Eksport ZIP
                    </button>
                  )}
                </div>

                {letters.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    {isAdmin
                      ? 'Belum ada draf surat. Pilih guru atau jawatankuasa di atas untuk menjana.'
                      : 'Tiada surat lantikan draf tambahan tersedia buat masa ini.'}
                  </div>
                ) : (
                  <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {letters.map((l) => (
                      <div
                        key={l.id}
                        className={`flex items-start gap-2.5 px-4 py-3 text-xs ${
                          selectedLetter?.id === l.id
                            ? 'bg-blue-50 dark:bg-blue-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        {isAdmin && (
                          <input
                            type="checkbox"
                            checked={Boolean(selectedBatchIds[l.id])}
                            onChange={(e) =>
                              setSelectedBatchIds((prev) => ({
                                ...prev,
                                [l.id]: e.target.checked,
                              }))
                            }
                            className="mt-1"
                          />
                        )}
                        <button
                          onClick={() => {
                            setSelectedLetter(l);
                            setEditingLetter(false);
                          }}
                          className="flex-1 text-left"
                        >
                          <div className="font-bold text-slate-900 dark:text-white">
                            {l.recipient_name}
                          </div>
                          <div className="mt-0.5 line-clamp-1 text-slate-600 dark:text-slate-300">
                            {l.portfolio_title}
                          </div>
                          <div className="mt-1 font-mono-tabular text-[11px] font-semibold">
                            <span
                              className={
                                l.status === 'DILULUSKAN'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : l.status === 'DITOLAK'
                                  ? 'text-red-700 dark:text-red-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }
                            >
                              {l.status}
                            </span>
                            {' · '}
                            <span className="text-slate-400">MS {l.source_page_printed ?? '-'}</span>
                          </div>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Draft Preview */}
            <div className="lg:col-span-7">
              {selectedLetter ? (
                <div className="space-y-3">
                  <div className="no-print flex flex-wrap items-center justify-between gap-2 border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Status:{' '}
                      <span className="font-mono-tabular font-bold">{selectedLetter.status}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {isAdmin && (
                        <>
                          <button
                            onClick={() => {
                              setEditingLetter((v) => !v);
                              setEditSubject(selectedLetter.subject);
                              setEditBody(selectedLetter.rendered_body);
                              setEditRef(selectedLetter.reference_number || '');
                              setEditDate(selectedLetter.letter_date || '');
                            }}
                            className="inline-flex items-center gap-1 border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            {editingLetter ? 'Batal Sunting' : 'Sunting Surat'}
                          </button>
                          {selectedLetter.status !== 'DILULUSKAN' && (
                            <button
                              onClick={() => handleUpdateLetter('DILULUSKAN')}
                              className="inline-flex items-center gap-1 bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Luluskan Surat
                            </button>
                          )}
                        </>
                      )}
                      <button
                        onClick={() =>
                          downloadAuthenticatedBlob(
                            `/api/letters/${selectedLetter.id}/pdf`,
                            `Surat_${selectedLetter.recipient_name.replace(/[^A-Za-z0-9]+/g, '_')}.pdf`
                          ).catch((e) => setFeedback(e.message))
                        }
                        className="inline-flex items-center gap-1 bg-[#1f5f52] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#184b41]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Muat Turun PDF
                      </button>
                      <button
                        onClick={() =>
                          downloadAuthenticatedBlob(
                            `/api/letters/${selectedLetter.id}/docx`,
                            `Surat_${selectedLetter.recipient_name.replace(/[^A-Za-z0-9]+/g, '_')}.docx`
                          ).catch((e) => setFeedback(e.message))
                        }
                        className="inline-flex items-center gap-1 bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Muat Turun DOCX
                      </button>
                      <button
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1 border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Cetak
                      </button>
                    </div>
                  </div>

                  {editingLetter ? (
                    <div className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1 block text-xs font-semibold">No. Rujukan</label>
                          <input
                            type="text"
                            value={editRef}
                            onChange={(e) => setEditRef(e.target.value)}
                            className="w-full border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold">Tarikh Surat</label>
                          <input
                            type="text"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="w-full border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold">Tajuk Surat</label>
                        <input
                          type="text"
                          value={editSubject}
                          onChange={(e) => setEditSubject(e.target.value)}
                          className="w-full border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold">Kandungan Surat</label>
                        <textarea
                          rows={14}
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                          className="w-full border border-slate-300 px-3 py-2 text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-800"
                        />
                      </div>
                      <button
                        onClick={() => handleUpdateLetter()}
                        className="bg-[#0C1F44] px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                      >
                        Simpan Suntingan Surat
                      </button>
                    </div>
                  ) : (
                    <OfficialLetterDocument
                      letter={{
                        teacherId: selectedLetter.teacher_id,
                        bilManual: 1,
                        teacherName: selectedLetter.recipient_name,
                        jawatanHakiki: selectedLetter.recipient_jawatan,
                        gred: '',
                        rujKami: selectedLetter.reference_number || 'SMKTH. 800-1/9/1(   )',
                        tarikh: selectedLetter.letter_date || '',
                        pengurusan: [selectedLetter.portfolio_title],
                        kurikulum: selectedLetter.rendered_body
                          .split(/\n+/)
                          .filter(Boolean)
                          .slice(0, 3),
                        hem: ['-'],
                        kokurikulum: ['-'],
                      }}
                    />
                  )}
                </div>
              ) : (
                <div className="flex h-96 items-center justify-center border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                  Pilih surat daripada senarai di sebelah kiri atau jana surat baharu.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
