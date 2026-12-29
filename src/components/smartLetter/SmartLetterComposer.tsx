import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FilePlus2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type {
  AuthUser,
  ChatbotToLetterContext,
  SmartLetterExternalRecipient,
  SmartLetterManualSource,
  SmartLetterRecipientGroup,
  SmartLetterRecipientItem,
  SmartLetterRecord,
  SmartLetterSignatory,
  SmartLetterTemplate,
  SmartLetterTone,
  StaffMember,
  Teacher,
} from '../../types';

interface SmartLetterComposerProps {
  authUser: AuthUser | null;
  templates: SmartLetterTemplate[];
  signatories: SmartLetterSignatory[];
  teachers: Teacher[];
  staff: StaffMember[];
  externalRecipients: SmartLetterExternalRecipient[];
  recipientGroups: SmartLetterRecipientGroup[];
  initialCategory?: string;
  chatbotContext?: ChatbotToLetterContext | null;
  onClearChatbotContext?: () => void;
  onOpenAuth: () => void;
  onLetterCreated: (letter: SmartLetterRecord) => void;
}

interface ComposeDraftResponse {
  draft: {
    templateId: string | null;
    templateCode: string;
    category: string;
    title: string;
    subject: string;
    refMode: 'HANDWRITTEN' | 'AUTO';
    referenceNumber: string;
    letterDate: string;
    recipientType: 'DALAMAN' | 'LUAR' | 'IBU_BAPA' | 'KUMPULAN';
    recipients: SmartLetterRecipientItem[];
    recipientDisplay: string;
    recipientAddress: string;
    salutation: string;
    openingText: string;
    paragraphs: string[];
    closingText: string;
    sloganBlock: string;
    signatoryId: string | null;
    signatoryName: string;
    signatoryTitle: string;
    skList: string[];
    attachments: string[];
    manualSources: SmartLetterManualSource[];
    missingRequiredFields: string[];
    validationWarnings: string[];
    aiUsed: boolean;
    toneUsed: SmartLetterTone;
  };
}

const PROMPT_EXAMPLES = [
  'Buat surat panggilan mesyuarat Jawatankuasa Kurikulum pada 15 Mac 2027 pukul 2.00 petang di Bilik Gerakan',
  'Buat surat lantikan kepada Azman bin Zainal sebagai Penyelaras Bengkel Sejarah SPM mulai 01 April 2027',
  'Jana surat makluman kepada ibu bapa penjaga mengenai Kelas Tambahan SPM pada 10 April 2027 pukul 8.00 pagi di Dewan Seri Teriang',
  'Buat surat permohonan kebenaran lawatan sambil belajar kepada PPD Jempol dan Jelebu pada 12 Mei 2027 di Melaka',
  'Buat surat panggilan mesyuarat pengurusan kepada semua GKMP pada 02 Februari 2027 pukul 2.30 petang di Bilik Gerakan',
  'Buat surat penghargaan dan terima kasih kepada Yang Dipertua PIBG atas sumbangan Hari Guru pada 16 Mei 2027 di Dewan Seri Teriang',
];

const TONE_OPTIONS: Array<{ value: SmartLetterTone; label: string }> = [
  { value: 'FORMAL_STANDARD', label: 'Formal Standard KPM' },
  { value: 'RINGKAS_PADAT', label: 'Ringkas & Padat' },
  { value: 'FORMAL_TERPERINCI', label: 'Formal Terperinci' },
  { value: 'DIPLOMATIK_SOPAN', label: 'Diplomatik & Sopan' },
  { value: 'TEGAS_PROFESIONAL', label: 'Tegas & Profesional' },
];

export const SmartLetterComposer: React.FC<SmartLetterComposerProps> = ({
  authUser,
  templates,
  signatories,
  teachers,
  staff,
  externalRecipients,
  recipientGroups,
  initialCategory,
  chatbotContext,
  onClearChatbotContext,
  onOpenAuth,
  onLetterCreated,
}) => {
  const [prompt, setPrompt] = useState('');
  const [selectedTemplateCode, setSelectedTemplateCode] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'AUTO');
  const [tone, setTone] = useState<SmartLetterTone>('FORMAL_STANDARD');
  const [composing, setComposing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Editable composed state before saving
  const [draft, setDraft] = useState<ComposeDraftResponse['draft'] | null>(null);
  const [recipientPickMode, setRecipientPickMode] = useState<'AUTO' | 'GURU' | 'STAF' | 'LUAR' | 'KUMPULAN'>('AUTO');

  useEffect(() => {
    if (initialCategory) {
      setSelectedCategory(initialCategory);
      const match = templates.find((t) => t.category === initialCategory);
      if (match) setSelectedTemplateCode(match.code);
    }
  }, [initialCategory, templates]);

  useEffect(() => {
    if (chatbotContext) {
      setPrompt(
        `Jana surat rasmi berdasarkan maklumat Buku Manual berikut:\nSoalan: ${chatbotContext.question}\nFakta: ${chatbotContext.answerText.slice(0, 450)}`
      );
    }
  }, [chatbotContext]);

  const handleAiCompose = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!prompt.trim()) {
      setError('Sila masukkan arahan atau tujuan surat terlebih dahulu.');
      return;
    }
    setComposing(true);
    setError('');
    try {
      const contextText = chatbotContext
        ? `${chatbotContext.answerText}\nSitasi: ${chatbotContext.citations
            .map((c) => `${c.section} (PDF m/s ${c.pagePdf})`)
            .join('; ')}`
        : undefined;

      const res = await apiFetch<ComposeDraftResponse>('/api/smart-letters/ai/compose', {
        method: 'POST',
        body: JSON.stringify({
          prompt: prompt.trim(),
          templateCode: selectedTemplateCode || undefined,
          category: selectedCategory,
          contextText,
          preferredTone: tone,
        }),
      });
      setDraft(res.draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menjana draf surat AI.');
    } finally {
      setComposing(false);
    }
  };

  const handleStartBlankFromTemplate = () => {
    const tpl =
      templates.find((t) => t.code === selectedTemplateCode) ||
      templates.find((t) => t.category === selectedCategory) ||
      templates[0];
    const defaultSig = signatories.find((s) => s.is_default_principal === 1) || signatories[0];

    setDraft({
      templateId: tpl?.id || null,
      templateCode: tpl?.code || 'CUSTOM_SMART',
      category: tpl?.category || (selectedCategory !== 'AUTO' ? selectedCategory : 'MAKLUMAN'),
      title: tpl?.name || 'Surat Rasmi Baharu',
      subject: tpl?.subject_template || 'URUSAN RASMI SMK TERIANG HILIR 2027',
      refMode: 'HANDWRITTEN',
      referenceNumber: '',
      letterDate: new Date().toLocaleDateString('ms-MY', { day: '2-digit', month: 'long', year: 'numeric' }),
      recipientType: 'DALAMAN',
      recipients: [],
      recipientDisplay: 'Guru / Pegawai Berkenaan\nSMK Teriang Hilir',
      recipientAddress: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
      salutation: 'Tuan / Puan,',
      openingText: 'Dengan segala hormatnya perkara di atas adalah dirujuk.',
      paragraphs: tpl?.body_template
        ? tpl.body_template.split(/\n{2,}/).slice(1, -1).filter(Boolean)
        : ['2. Adalah dimaklumkan bahawa perkara tersebut akan dilaksanakan mengikut ketetapan rasmi sekolah.'],
      closingText: 'Sekian, terima kasih.',
      sloganBlock: '“BERKHIDMAT UNTUK NEGARA”',
      signatoryId: defaultSig?.id || null,
      signatoryName: defaultSig?.full_name || tpl?.signatory_name || 'NORLEILA BINTI ISMAIL',
      signatoryTitle: defaultSig?.jawatan_rasmi || tpl?.signatory_title || 'Pengetua, SMK Teriang Hilir',
      skList: ['1. Fail Pengurusan Sekolah SMK Teriang Hilir'],
      attachments: [],
      manualSources: [],
      missingRequiredFields: [],
      validationWarnings: [],
      aiUsed: false,
      toneUsed: tone,
    });
  };

  const handlePickTeacherRecipient = (teacherId: string) => {
    const t = teachers.find((x) => x.id === teacherId);
    if (!t || !draft) return;
    setDraft({
      ...draft,
      recipientType: 'DALAMAN',
      recipientDisplay: `${t.full_name}\n${t.jawatan_hakiki} (${t.gred})\nSMK Teriang Hilir`,
      recipientAddress: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
      recipients: [
        {
          id: t.id,
          recipientType: 'DALAMAN',
          name: t.full_name,
          jawatan: t.jawatan_hakiki,
          organization: 'SMK Teriang Hilir',
          address: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
          verified: true,
          sourcePagePdf: t.source_page_pdf,
          sourcePagePrinted: t.source_page_printed,
        },
      ],
    });
  };

  const handlePickStaffRecipient = (staffId: string) => {
    const s = staff.find((x) => x.id === staffId);
    if (!s || !draft) return;
    setDraft({
      ...draft,
      recipientType: 'DALAMAN',
      recipientDisplay: `${s.full_name}\n${s.jawatan} (${s.gred})\nSMK Teriang Hilir`,
      recipientAddress: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
      recipients: [
        {
          id: s.id,
          recipientType: 'DALAMAN',
          name: s.full_name,
          jawatan: s.jawatan,
          organization: 'SMK Teriang Hilir',
          address: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
          verified: true,
          sourcePagePdf: s.source_page_pdf,
          sourcePagePrinted: s.source_page_printed,
        },
      ],
    });
  };

  const handlePickExternalRecipient = (extId: string) => {
    const ext = externalRecipients.find((x) => x.id === extId);
    if (!ext || !draft) return;
    setDraft({
      ...draft,
      recipientType: 'LUAR',
      recipientDisplay: `${ext.title_or_jawatan || ext.full_name}\n${ext.organization}`,
      recipientAddress: ext.address || '',
      salutation: 'Tuan,',
      recipients: [
        {
          id: ext.id,
          recipientType: 'LUAR',
          name: ext.full_name,
          jawatan: ext.title_or_jawatan || '',
          organization: ext.organization,
          address: ext.address || '',
          verified: ext.verification_status === 'Disahkan',
        },
      ],
    });
  };

  const handlePickGroupRecipient = (groupCode: string) => {
    const g = recipientGroups.find((x) => x.code === groupCode);
    if (!g || !draft) return;
    setDraft({
      ...draft,
      recipientType: 'KUMPULAN',
      recipientDisplay: g.members.length
        ? `${g.label}\n${g.members.map((m, i) => `${i + 1}. ${m.full_name} (${m.jawatan_hakiki})`).join('\n')}`
        : g.label,
      recipientAddress: g.address,
      recipients: g.members.map((m) => ({
        id: m.id,
        recipientType: 'DALAMAN',
        name: m.full_name,
        jawatan: m.jawatan_hakiki,
        organization: 'SMK Teriang Hilir',
        address: g.address,
        verified: true,
        sourcePagePdf: m.source_page_pdf,
        sourcePagePrinted: m.source_page_printed,
      })),
    });
  };

  const handleSaveAndOpenEditor = async () => {
    if (!draft) return;
    if (!authUser) {
      onOpenAuth();
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch<{ letter: SmartLetterRecord }>('/api/smart-letters', {
        method: 'POST',
        body: JSON.stringify({
          templateId: draft.templateId,
          templateCode: draft.templateCode,
          category: draft.category,
          title: draft.title || draft.subject,
          subject: draft.subject,
          refMode: draft.refMode,
          referenceNumber: draft.refMode === 'AUTO' ? draft.referenceNumber : null,
          letterDate: draft.letterDate,
          recipientType: draft.recipientType,
          recipients: draft.recipients,
          recipientDisplay: draft.recipientDisplay,
          recipientAddress: draft.recipientAddress,
          salutation: draft.salutation,
          openingText: draft.openingText,
          paragraphs: draft.paragraphs,
          closingText: draft.closingText,
          sloganBlock: draft.sloganBlock,
          signatoryId: draft.signatoryId,
          signatoryName: draft.signatoryName,
          signatoryTitle: draft.signatoryTitle,
          skList: draft.skList,
          attachments: draft.attachments,
          manualSources: draft.manualSources,
          aiPrompt: prompt,
          toneUsed: draft.toneUsed,
          validationWarnings: draft.validationWarnings,
          layoutConfig: {
            headerMode: 'LEFT',
            textAlignment: 'JUSTIFY',
          },
        }),
      });
      onLetterCreated(res.letter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan draf surat.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {chatbotContext && (
        <div className="flex items-start justify-between gap-3 border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <div>
            <div className="font-bold">Konteks Jawapan TANYA MANUAL AI Dimuatkan</div>
            <p className="mt-0.5 line-clamp-2 text-[11px]">
              Soalan asal: "{chatbotContext.question}" ({chatbotContext.citations.length} sitasi halaman manual)
            </p>
          </div>
          {onClearChatbotContext && (
            <button
              type="button"
              onClick={onClearChatbotContext}
              className="p-1 text-amber-800 hover:text-amber-950 dark:text-amber-300"
              aria-label="Kosongkan konteks chatbot"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left AI Prompt & Template Configuration */}
        <form
          onSubmit={handleAiCompose}
          className="space-y-4 border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Penjana Surat Pintar AI (Berpandukan Manual 2027)
            </h3>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Nyatakan tujuan surat, nama penerima atau jawatankuasa, tarikh, masa dan tempat. Sistem akan memadankan fakta sah daripada Buku Manual 2027 tanpa mengarang maklumat palsu.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Arahan Surat Bahasa Melayu
            </label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Contoh: Buat surat panggilan mesyuarat JK Kurikulum pada 15 Mac 2027 pukul 2.00 petang di Bilik Gerakan..."
              className="w-full border border-slate-300 bg-slate-50 p-3 text-xs text-slate-900 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {/* Quick Prompt Presets */}
          <div>
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Contoh Arahan Pantas
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PROMPT_EXAMPLES.map((ex, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPrompt(ex)}
                  className="border border-slate-200 bg-slate-50 px-2 py-1 text-left text-[10px] font-medium text-slate-700 hover:border-blue-600 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {ex.slice(0, 48)}...
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kategori / Templat Rasmi
              </label>
              <select
                value={selectedTemplateCode}
                onChange={(e) => {
                  const code = e.target.value;
                  setSelectedTemplateCode(code);
                  const found = templates.find((t) => t.code === code);
                  if (found) setSelectedCategory(found.category);
                }}
                className="w-full border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Kesan Automatik daripada Arahan</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.code}>
                    [{t.category}] {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nada Bahasa Rasmi
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as SmartLetterTone)}
                className="w-full border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {TONE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={composing}
              className="flex flex-1 items-center justify-center gap-2 bg-[#0C1F44] px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-60 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 text-amber-400" />
              {composing ? 'Menjana Draf AI...' : 'Jana Draf Pintar AI'}
            </button>
            <button
              type="button"
              onClick={handleStartBlankFromTemplate}
              className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Guna Templat Terus
            </button>
          </div>
        </form>

        {/* Right Draft Verification, Recipient & Signatory Panel */}
        <div className="border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          {!draft ? (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center text-xs text-slate-500">
              <FilePlus2 className="mb-3 h-10 w-10 text-slate-300 dark:text-slate-700" />
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                Tiada draf aktif buat masa ini
              </p>
              <p className="mt-1 max-w-md">
                Masukkan arahan surat di sebelah kiri dan klik <strong>Jana Draf Pintar AI</strong>, atau klik <strong>Guna Templat Terus</strong> untuk menyemak penerima, sumber manual dan terus ke Editor A4.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div>
                  <span className="font-mono-tabular text-[11px] font-bold uppercase text-blue-700 dark:text-blue-400">
                    {draft.category} · MOD RUJUKAN: {draft.refMode === 'HANDWRITTEN' ? 'TULIS TANGAN' : 'AUTO'}
                  </span>
                  <h4 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    Semakan Sebelum Editor A4 & Cetakan
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveAndOpenEditor()}
                  disabled={saving}
                  className="inline-flex items-center gap-2 bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {saving ? 'Menyimpan...' : 'Simpan & Buka Editor A4 / Cetak Terus'}
                </button>
              </div>

              {/* Zero-Hallucination Missing Fields & Warnings */}
              {(draft.missingRequiredFields.length > 0 || draft.validationWarnings.length > 0) && (
                <div className="space-y-2 border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    Semakan Kelengkapan & Pengesahan Sifar Halusinasi
                  </div>
                  {draft.missingRequiredFields.length > 0 && (
                    <div className="text-[11px]">
                      <strong>Maklumat belum dinyatakan:</strong> {draft.missingRequiredFields.join(', ')}. Sistem meletakkan penanda{' '}
                      <code className="font-mono-tabular">[NYATAKAN ...]</code> tanpa mengarang tarikh atau tempat palsu.
                    </div>
                  )}
                  {draft.validationWarnings.map((w, i) => (
                    <div key={i} className="text-[11px]">
                      • {w}
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Recipient Picker */}
              <div className="space-y-2 border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Users className="h-3.5 w-3.5 text-blue-700" />
                    Pilih / Tukar Penerima Sah
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(['GURU', 'STAF', 'LUAR', 'KUMPULAN'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRecipientPickMode(m)}
                        className={`px-2 py-1 text-[10px] font-bold ${
                          recipientPickMode === m
                            ? 'bg-[#0C1F44] text-white'
                            : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {recipientPickMode === 'GURU' && (
                  <select
                    onChange={(e) => e.target.value && handlePickTeacherRecipient(e.target.value)}
                    defaultValue=""
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">-- Pilih Guru daripada 51 Guru Manual 2027 --</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.bil_manual}. {t.full_name} ({t.jawatan_hakiki})
                      </option>
                    ))}
                  </select>
                )}
                {recipientPickMode === 'STAF' && (
                  <select
                    onChange={(e) => e.target.value && handlePickStaffRecipient(e.target.value)}
                    defaultValue=""
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">-- Pilih Staf AKP / PPM Manual 2027 --</option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.bil_manual}. {s.full_name} ({s.jawatan})
                      </option>
                    ))}
                  </select>
                )}
                {recipientPickMode === 'LUAR' && (
                  <select
                    onChange={(e) => e.target.value && handlePickExternalRecipient(e.target.value)}
                    defaultValue=""
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">-- Pilih Agensi / Penerima Luar --</option>
                    {externalRecipients.map((ext) => (
                      <option key={ext.id} value={ext.id}>
                        {ext.full_name} — {ext.organization} [{ext.verification_status}]
                      </option>
                    ))}
                  </select>
                )}
                {recipientPickMode === 'KUMPULAN' && (
                  <select
                    onChange={(e) => e.target.value && handlePickGroupRecipient(e.target.value)}
                    defaultValue=""
                    className="w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">-- Kembangkan Kumpulan Penerima Rasmi --</option>
                    {recipientGroups.map((g) => (
                      <option key={g.code} value={g.code}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold">Paparan Penerima</label>
                    <textarea
                      rows={3}
                      value={draft.recipientDisplay}
                      onChange={(e) => setDraft({ ...draft, recipientDisplay: e.target.value })}
                      className="w-full border border-slate-300 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold">Penandatangan Rasmi</label>
                    <select
                      value={draft.signatoryId || ''}
                      onChange={(e) => {
                        const s = signatories.find((x) => x.id === e.target.value);
                        if (s) {
                          setDraft({
                            ...draft,
                            signatoryId: s.id,
                            signatoryName: s.full_name,
                            signatoryTitle: s.jawatan_rasmi,
                          });
                        }
                      }}
                      className="w-full border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      {signatories.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.full_name} — {s.jawatan_rasmi}
                        </option>
                      ))}
                    </select>
                    <div className="mt-1.5 text-[10px] text-slate-500">
                      Ruang tandatangan akan dibiarkan kosong (nama & jawatan sahaja) untuk tandatangan fizikal rasmi.
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Subject & Body Preview */}
              <div className="space-y-2 text-xs">
                <div>
                  <label className="mb-1 block font-semibold">Tajuk Surat</label>
                  <input
                    type="text"
                    value={draft.subject}
                    onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 font-bold dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Isi Kandungan Surat (Pratonton Pantas)</label>
                  <textarea
                    rows={6}
                    value={draft.paragraphs.join('\n\n')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        paragraphs: e.target.value.split(/\n{2,}/),
                      })
                    }
                    className="w-full border border-slate-300 bg-white p-3 leading-relaxed dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* Manual Sources Citations */}
              {draft.manualSources.length > 0 && (
                <div className="border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/40">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                    <BookOpen className="h-3.5 w-3.5 text-blue-700" />
                    Sumber Manual Disahkan ({draft.manualSources.length})
                  </div>
                  <div className="space-y-1">
                    {draft.manualSources.map((src, i) => (
                      <div key={i} className="text-[11px] text-slate-700 dark:text-slate-300">
                        <span className="font-bold">{src.section}</span>{' '}
                        <span className="font-mono-tabular text-slate-500">
                          [PDF m/s {src.pagePdf}, Bercetak {src.pagePrinted ?? '-'}]
                        </span>
                        : {src.excerpt}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
