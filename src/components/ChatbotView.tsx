import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileSignature,
  Filter,
  HelpCircle,
  MessageSquarePlus,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  AuthUser,
  ChatMessage,
  ChatbotToLetterContext,
  RagCitation,
  ValidationGateSummary,
} from '../types';
import { ManualRefLink, renderTextWithPdfLinks } from './ManualRefLink';

interface ChatbotViewProps {
  authUser: AuthUser | null;
  onOpenAuth: () => void;
  onJumpManualPage: (pagePdf: number) => void;
  onGenerateLetterFromChat?: (ctx: ChatbotToLetterContext) => void;
}

interface ConversationSummary {
  id: string;
  title: string;
  category_filter?: string | null;
  updated_at: string;
}

interface SourceModalData {
  citation: RagCitation;
  pagePdf: number;
  pagePrinted: number | null;
  sectionTitle: string;
  categoryTitle: string;
  documentName: string;
  verificationStatus: string;
  rawText: string;
}

const SOURCE_CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'SEMUA', label: 'Semua Sumber (Tanpa Had)' },
  { id: 'ORGANISASI', label: '1. Pengurusan Organisasi' },
  { id: 'KURIKULUM', label: '2. Kurikulum' },
  { id: 'KOKURIKULUM', label: '3. Kokurikulum' },
  { id: 'HEM', label: '4. HEM' },
  { id: 'PENDIDIKAN_KHAS', label: '5. Pendidikan Khas' },
  { id: 'TAKWIM', label: '6. Takwim' },
  { id: 'GURU_STAF', label: '7. Guru dan Staf' },
  { id: 'JAWATANKUASA', label: '8. Jawatankuasa' },
];

const PERSONALIZED_PRESETS = [
  'Apakah semua jawatan saya?',
  'Senaraikan portfolio saya.',
  'Apakah tanggungjawab saya?',
  'Dalam jawatankuasa manakah saya terlibat?',
  'Apakah program yang saya kendalikan?',
  'Apakah surat lantikan saya yang tersedia?',
];

const SUGGESTED_QUESTIONS = [
  'Siapakah Guru Perpustakaan dan Media (GPM) SMK Teriang Hilir 2027?',
  'Senaraikan portfolio bagi Azman bin Zainal.',
  'Siapakah Setiausaha Hal Ehwal Murid (HEM)?',
  'Senaraikan tugas rasmi Jawatankuasa Pengurusan Aset Sekolah 2027.',
  'Bilakah Hari Kelepasan Am Deepavali Negeri Sembilan 2027?',
  'Siapakah Penyelaras PPKI dan ahli Jawatankuasa PPKI SMK Teriang Hilir 2027?',
];

function getStatusBadgeClass(status?: string): string {
  if (status === 'Disahkan') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300';
  }
  if (status === 'Perlu pengesahan') {
    return 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300';
  }
  if (status === 'Tidak ditemui') {
    return 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300';
  }
  return 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
}

export const ChatbotView: React.FC<ChatbotViewProps> = ({
  authUser,
  onOpenAuth,
  onJumpManualPage,
  onGenerateLetterFromChat,
}) => {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('SEMUA');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // [LIHAT SUMBER] Modal state
  const [sourceModal, setSourceModal] = useState<SourceModalData | null>(null);
  const [sourceLoading, setSourceLoading] = useState(false);

  // Feedback bar state
  const [commentTargetMsgId, setCommentTargetMsgId] = useState<string | null>(null);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSavingId, setFeedbackSavingId] = useState<string | null>(null);

  const loadConversations = async () => {
    try {
      const res = await apiFetch<{ conversations: ConversationSummary[] }>('/api/chat/conversations');
      setConversations(res.conversations);
    } catch {
      setConversations([]);
    }
  };

  useEffect(() => {
    setActiveConvId('');
    setMessages([]);
    void loadConversations();
  }, [authUser?.id]);

  const openConversation = async (id: string) => {
    setActiveConvId(id);
    const res = await apiFetch<{ messages: ChatMessage[] }>(`/api/chat/conversations/${id}/messages`);
    setMessages(res.messages);
  };

  const startNewChat = () => {
    setActiveConvId('');
    setMessages([]);
    setInput('');
    setCommentTargetMsgId(null);
    setFeedbackComment('');
  };

  const askQuestion = async (text: string) => {
    const q = text.trim();
    if (!q || sending) return;
    setSending(true);
    setInput('');

    const tempUserMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: q,
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await apiFetch<{
        conversationId: string;
        messageId: string;
        answerText: string;
        citations: RagCitation[];
        formattedCitations?: string[];
        tahapKepastian: string;
        statusMaklumat: string;
        queryType: string;
        answerType?: string;
        confidenceScore?: number;
        hasConflict?: boolean;
        validationGate?: ValidationGateSummary;
        resolvedSubject: string | null;
        followUpQuestions: string[];
      }>('/api/chat/ask', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId || undefined,
          question: q,
          categoryFilter,
        }),
      });

      setActiveConvId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: res.messageId,
          role: 'assistant',
          content: res.answerText,
          citations: res.citations,
          formattedCitations: res.formattedCitations,
          certainty_level: res.tahapKepastian,
          statusMaklumat: res.statusMaklumat,
          queryType: res.queryType,
          answerType: res.answerType,
          confidenceScore: res.confidenceScore,
          hasConflict: res.hasConflict,
          validationGate: res.validationGate,
          resolvedSubject: res.resolvedSubject,
          followUpQuestions: res.followUpQuestions,
        },
      ]);
      void loadConversations();
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `Ralat semasa memproses pertanyaan: ${err instanceof Error ? err.message : String(err)}`,
          statusMaklumat: 'Maklumat separa',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleOpenSourcePreview = async (citation: RagCitation) => {
    setSourceLoading(true);
    try {
      const pageData = await apiFetch<{
        pagePdf: number;
        pagePrinted: number | null;
        sectionTitle: string;
        categoryTitle: string;
        documentName: string;
        verificationStatus: string;
        rawText: string;
      }>(`/api/manual/page/${citation.pagePdf}`);
      setSourceModal({
        citation,
        ...pageData,
      });
    } catch {
      setSourceModal({
        citation,
        pagePdf: citation.pagePdf,
        pagePrinted: citation.pagePrinted,
        sectionTitle: citation.section,
        categoryTitle: 'Buku Manual Pengurusan SMKTH 2027',
        documentName: 'MANUAL PENGURUSAN SMKTH 2027.pdf',
        verificationStatus: 'Disahkan',
        rawText: citation.excerpt,
      });
    } finally {
      setSourceLoading(false);
    }
  };

  const handleSubmitFeedback = async (
    msgIndex: number,
    msg: ChatMessage,
    rating: 'MEMBANTU' | 'TIDAK_TEPAT' | 'TIDAK_LENGKAP',
    comment?: string
  ) => {
    setFeedbackSavingId(msg.id);
    const prevUserQuestion =
      [...messages.slice(0, msgIndex)].reverse().find((m) => m.role === 'user')?.content || '-';
    try {
      await apiFetch('/api/chat/feedback', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId || undefined,
          messageId: msg.id,
          question: prevUserQuestion,
          answerExcerpt: msg.content.slice(0, 380),
          rating,
          comment: comment || undefined,
        }),
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, feedbackSubmitted: rating } : m))
      );
      setCommentTargetMsgId(null);
      setFeedbackComment('');
    } finally {
      setFeedbackSavingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left Sidebar: New Chat, 8 Source Categories & Chat History */}
      <aside className="flex max-h-[78vh] flex-col border border-slate-200 bg-white lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 p-3 dark:border-slate-800">
          <button
            onClick={startNewChat}
            className="flex w-full items-center justify-center gap-2 bg-[#0C1F44] px-3 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            <MessageSquarePlus className="h-4 w-4" />
            Perbualan Baharu
          </button>
        </div>

        {/* Source Category Filter (8 Categories) */}
        <div className="border-b border-slate-200 p-3 dark:border-slate-800">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Filter className="h-3.5 w-3.5 text-blue-700" />
            Penapis Kategori Sumber
          </div>
          <div className="space-y-1">
            {SOURCE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategoryFilter(cat.id)}
                className={`block w-full px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                  categoryFilter === cat.id
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Chat History */}
        <div className="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Sejarah Perbualan {authUser ? `(${authUser.fullName.split(' ')[0]})` : '(Tetamu)'}
          </div>
          {conversations.length === 0 ? (
            <div className="p-4 text-xs text-slate-500">Belum ada sejarah perbualan.</div>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                onClick={() => void openConversation(c.id)}
                className={`block w-full px-3 py-2.5 text-left text-xs transition ${
                  activeConvId === c.id
                    ? 'bg-blue-50 font-semibold text-blue-900 dark:bg-blue-950/50 dark:text-blue-300'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="line-clamp-2">{c.title}</div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Viewport */}
      <section className="flex h-[78vh] flex-col border border-slate-200 bg-white lg:col-span-9 dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Sparkles className="h-4 w-4 text-amber-500" />
                TANYA MANUAL AI — Pembantu Pengetahuan Sekolah (RAG Sifar Halusinasi)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Kategori aktif:{' '}
                <strong className="text-[#0C1F44] dark:text-blue-300">
                  {SOURCE_CATEGORIES.find((c) => c.id === categoryFilter)?.label}
                </strong>{' '}
                · Rujukan tepat Halaman Bercetak & Halaman PDF kanonik 2027.
              </p>
            </div>
            {authUser?.teacherId && (
              <span className="inline-flex items-center gap-1.5 border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                <UserCheck className="h-3.5 w-3.5" />
                Mod Peribadi Aktif: {authUser.fullName}
              </span>
            )}
          </div>

          {/* Personalized Teacher Query Quick Bar */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Pertanyaan Saya:
            </span>
            {PERSONALIZED_PRESETS.map((pq) => (
              <button
                key={pq}
                onClick={() => void askQuestion(pq)}
                disabled={sending}
                className="border border-blue-200 bg-blue-50/70 px-2 py-1 text-[11px] font-semibold text-[#0C1F44] hover:border-blue-600 hover:bg-blue-100 disabled:opacity-50 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200"
              >
                {pq}
              </button>
            ))}
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="space-y-5 py-4">
              <div className="border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                <p className="font-bold text-slate-900 dark:text-white">
                  Enjin Pengetahuan Rasmi SMK Teriang Hilir 2027 (Sifar Halusinasi)
                </p>
                <p className="mt-1">
                  Jawapan hanya dijana daripada rekod manual yang disahkan (guru, jawatankuasa, portfolio, senarai tugas, takwim & seksyen manual). Konflik sumber akan ditanda amaran{' '}
                  <strong className="text-amber-700 dark:text-amber-400">PERLU PENGESAHAN</strong> tanpa membuat pilihan automatik.
                </p>
              </div>
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Cadangan Soalan Pantas
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {SUGGESTED_QUESTIONS.map((sq) => (
                    <button
                      key={sq}
                      onClick={() => void askQuestion(sq)}
                      className="border border-slate-200 bg-white p-3 text-left text-xs font-medium text-slate-800 transition hover:border-blue-600 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
                    >
                      {sq}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-3xl border p-4 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'border-[#0C1F44] bg-[#0C1F44] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100'
                  }`}
                >
                  {/* Bubble Header */}
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                        {m.role === 'user' ? 'Soalan Anda' : 'Jawapan Manual Rasmi'}
                      </span>
                      {m.role === 'assistant' && m.statusMaklumat && (
                        <span
                          className={`border px-1.5 py-0.5 text-[10px] font-bold ${getStatusBadgeClass(
                            m.statusMaklumat
                          )}`}
                        >
                          {m.statusMaklumat}
                        </span>
                      )}
                      {m.role === 'assistant' && m.resolvedSubject && (
                        <span className="border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-800 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300">
                          Konteks: {m.resolvedSubject}
                        </span>
                      )}
                    </div>

                    {m.role === 'assistant' && (
                      <div className="flex flex-wrap items-center gap-2">
                        {onGenerateLetterFromChat &&
                          !m.id.startsWith('err-') &&
                          m.statusMaklumat !== 'Tidak ditemui' && (
                            <button
                              type="button"
                              onClick={() => {
                                const prevQuestion =
                                  [...messages.slice(0, idx)].reverse().find((x) => x.role === 'user')
                                    ?.content || '';
                                onGenerateLetterFromChat({
                                  question: prevQuestion,
                                  answerText: m.content,
                                  citations: m.citations || [],
                                });
                              }}
                              className="inline-flex items-center gap-1 border border-amber-400 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-[#0C1F44] hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                            >
                              <FileSignature className="h-3 w-3 text-amber-600" />
                              Jana Surat Daripada Jawapan Ini
                            </button>
                          )}
                        <button
                          onClick={() => void copyText(m.id, m.content)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-blue-700 dark:text-slate-300"
                        >
                          {copiedId === m.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" /> Disalin
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Salin Jawapan
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Main Body */}
                  <pre className="font-sans whitespace-pre-wrap">
                    {m.role === 'assistant'
                      ? renderTextWithPdfLinks(m.content, onJumpManualPage)
                      : m.content}
                  </pre>

                  {/* Citations + [LIHAT SUMBER] */}
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-3 border-t border-slate-200 pt-2.5 dark:border-slate-700">
                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Sumber & Rujukan Halaman Manual
                      </p>
                      <div className="space-y-1.5">
                        {m.citations.map((c, cIdx) => (
                          <div
                            key={cIdx}
                            className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                          >
                            <div className="min-w-0 flex-1">
                              <div>
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {c.section}
                                </span>
                                <ManualRefLink
                                  pagePdf={c.pagePdf}
                                  onJumpManualPage={onJumpManualPage}
                                  className="ml-2 font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                                >
                                  Halaman PDF: {c.pagePdf} · Halaman bercetak: {c.pagePrinted ?? '-'}
                                </ManualRefLink>
                              </div>
                              {c.formattedCitation && (
                                <div className="mt-0.5 truncate font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
                                  <ManualRefLink
                                    pagePdf={c.pagePdf}
                                    onJumpManualPage={onJumpManualPage}
                                    className="font-mono-tabular text-blue-700 hover:text-blue-900 dark:text-blue-400"
                                  >
                                    {c.formattedCitation}
                                  </ManualRefLink>
                                </div>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                onClick={() => void handleOpenSourcePreview(c)}
                                disabled={sourceLoading}
                                className="inline-flex items-center gap-1 border border-[#0C1F44] bg-[#0C1F44] px-2 py-1 text-[10px] font-bold text-white hover:bg-blue-800"
                              >
                                <Eye className="h-3 w-3" />
                                LIHAT SUMBER
                              </button>
                              <ManualRefLink
                                pagePdf={c.pagePdf}
                                onJumpManualPage={onJumpManualPage}
                                className="inline-flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-blue-700 hover:border-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-blue-400"
                              >
                                <BookOpen className="h-3 w-3" />
                                Manual PDF m/s {c.pagePdf}
                              </ManualRefLink>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3-Button Feedback Bar (Assistant Only) */}
                  {m.role === 'assistant' && !m.id.startsWith('err-') && (
                    <div className="mt-3 border-t border-slate-200 pt-2.5 dark:border-slate-700">
                      {m.feedbackSubmitted ? (
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Terima kasih! Maklum balas ({m.feedbackSubmitted}) telah direkodkan untuk semakan pentadbir.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Semakan Ketepatan:
                            </span>
                            <button
                              disabled={feedbackSavingId === m.id}
                              onClick={() => void handleSubmitFeedback(idx, m, 'MEMBANTU')}
                              className="inline-flex items-center gap-1 border border-emerald-300 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                            >
                              <ThumbsUp className="h-3 w-3" />
                              Jawapan membantu
                            </button>
                            <button
                              disabled={feedbackSavingId === m.id}
                              onClick={() => {
                                setCommentTargetMsgId(commentTargetMsgId === m.id ? null : m.id);
                                setFeedbackComment('');
                              }}
                              className="inline-flex items-center gap-1 border border-red-300 bg-white px-2 py-1 text-[11px] font-semibold text-red-800 hover:bg-red-50 dark:border-red-800 dark:bg-slate-900 dark:text-red-300"
                            >
                              <ThumbsDown className="h-3 w-3" />
                              Jawapan tidak tepat
                            </button>
                            <button
                              disabled={feedbackSavingId === m.id}
                              onClick={() => void handleSubmitFeedback(idx, m, 'TIDAK_LENGKAP')}
                              className="inline-flex items-center gap-1 border border-amber-300 bg-white px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-50 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-300"
                            >
                              <HelpCircle className="h-3 w-3" />
                              Maklumat tidak lengkap
                            </button>
                          </div>

                          {commentTargetMsgId === m.id && (
                            <div className="flex flex-wrap gap-2 border border-red-200 bg-red-50/50 p-2 dark:border-red-900/50 dark:bg-red-950/20">
                              <input
                                type="text"
                                value={feedbackComment}
                                onChange={(e) => setFeedbackComment(e.target.value)}
                                placeholder="Nyatakan bahagian yang tidak tepat atau halaman sebenar..."
                                className="flex-1 min-w-[200px] border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                              />
                              <button
                                disabled={feedbackSavingId === m.id}
                                onClick={() =>
                                  void handleSubmitFeedback(idx, m, 'TIDAK_TEPAT', feedbackComment)
                                }
                                className="bg-red-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-red-800"
                              >
                                Hantar Laporan
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Follow-up Suggestions */}
                  {m.followUpQuestions && m.followUpQuestions.length > 0 && (
                    <div className="mt-3 border-t border-slate-200 pt-2.5 dark:border-slate-700">
                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Soalan Susulan Dicadangkan
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {m.followUpQuestions.map((fq) => (
                          <button
                            key={fq}
                            onClick={() => void askQuestion(fq)}
                            className="border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700 hover:border-blue-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                          >
                            {fq}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {sending && (
            <div className="flex items-center gap-2 border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              <AlertTriangle className="h-4 w-4 animate-pulse text-amber-600" />
              Sedang melaksanakan carian hibrid dalam rekod rasmi & 281 halaman Buku Manual Pengurusan 2027...
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askQuestion(input);
          }}
          className="flex gap-2 border-t border-slate-200 p-3.5 dark:border-slate-800"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tanya soalan tentang manual, guru, jawatankuasa, portfolio, tugas, atau takwim..."
            className="flex-1 border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 bg-[#0C1F44] px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="h-4 w-4" />
            Hantar
          </button>
        </form>
      </section>

      {/* [LIHAT SUMBER] Modal */}
      {sourceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <BookOpen className="h-4 w-4 text-blue-700" />
                  Sumber Rasmi Manual — {sourceModal.sectionTitle}
                </h4>
                <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-500">
                  {sourceModal.documentName} ·{' '}
                  <ManualRefLink
                    pagePdf={sourceModal.pagePdf}
                    onJumpManualPage={onJumpManualPage}
                    onBeforeJump={() => setSourceModal(null)}
                    className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                  >
                    Halaman PDF: {sourceModal.pagePdf} · Halaman Bercetak: {sourceModal.pagePrinted ?? '-'}
                  </ManualRefLink>{' '}
                  · Status: {sourceModal.verificationStatus}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <ManualRefLink
                  pagePdf={sourceModal.pagePdf}
                  onJumpManualPage={onJumpManualPage}
                  onBeforeJump={() => setSourceModal(null)}
                  className="inline-flex items-center gap-1 bg-[#1D4ED8] px-3 py-1.5 text-[11px] font-bold text-white no-underline hover:bg-blue-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Buka Manual PDF
                </ManualRefLink>
                <button
                  onClick={() => setSourceModal(null)}
                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  aria-label="Tutup sumber"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 text-xs">
              <div className="mb-3 border border-blue-200 bg-blue-50/50 p-3 dark:border-blue-900/50 dark:bg-blue-950/20">
                <div className="text-[11px] font-bold uppercase text-blue-800 dark:text-blue-300">
                  Petikan Dipadankan
                </div>
                <p className="mt-1 text-slate-800 dark:text-slate-200">{sourceModal.citation.excerpt}</p>
              </div>
              <div className="text-[11px] font-bold uppercase text-slate-500">
                Teks Penuh Halaman Manual (
                <ManualRefLink
                  pagePdf={sourceModal.pagePdf}
                  onJumpManualPage={onJumpManualPage}
                  onBeforeJump={() => setSourceModal(null)}
                  className="font-mono-tabular font-bold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                >
                  PDF m/s {sourceModal.pagePdf}
                </ManualRefLink>
                )
              </div>
              <pre className="mt-2 whitespace-pre-wrap font-mono-tabular leading-relaxed text-slate-800 dark:text-slate-200">
                {sourceModal.rawText}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
