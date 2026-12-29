import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Calendar,
  Download,
  Eye,
  EyeOff,
  FileSignature,
  Printer,
  RefreshCw,
  Search,
  Shield,
} from 'lucide-react';
import { apiFetch, downloadAuthenticatedBlob } from '../lib/api';
import type { AuthUser, GeneratedLetter, OfficialLetterData, SchoolEvent, Teacher } from '../types';
import { OfficialLetterDocument } from './OfficialLetterDocument';
import { ManualRefLink } from './ManualRefLink';

interface MyTeacher360ViewProps {
  authUser: AuthUser | null;
  teachers: Teacher[];
  selectedTeacherId: string;
  onSelectTeacherId: (id: string) => void;
  onJumpManualPage: (pagePdf: number, query?: string) => void;
}

interface Teacher360Payload {
  teacher: Teacher;
  portfolios: Array<{
    id: string;
    portfolio_title: string;
    category: string;
    source_page_pdf: number;
    source_page_printed: number | null;
    source_section: string;
    verification_status?: string;
  }>;
  committees: Array<{
    membership_id: string;
    role_title: string;
    code: string;
    committee_name: string;
    category: string;
    source_page_pdf: number;
    source_page_printed: number | null;
    verification_status?: string;
  }>;
  duties: Array<{
    id: string;
    committee_code: string;
    committee_name: string;
    duty_text: string;
    verification_status?: string;
  }>;
  letters: GeneratedLetter[];
  relatedEvents: SchoolEvent[];
  orgHierarchy?: Array<{
    id: string;
    chart_type: string;
    position_title: string;
    holder_name: string | null;
    original_name: string | null;
    verified_name: string | null;
    tier_level: number;
    source_page_pdf: number;
    source_page_printed: number | null;
    source_section: string;
    verification_status: string;
    parent_position_title: string | null;
    parent_holder_name: string | null;
  }>;
}

export const MyTeacher360View: React.FC<MyTeacher360ViewProps> = ({
  authUser,
  teachers,
  selectedTeacherId,
  onSelectTeacherId,
  onJumpManualPage,
}) => {
  const [data, setData] = useState<Teacher360Payload | null>(null);
  const [officialLetter, setOfficialLetter] = useState<OfficialLetterData | null>(null);
  const [showOfficialPreview, setShowOfficialPreview] = useState(true);
  const [showRefs, setShowRefs] = useState(false);
  const [syncingAi, setSyncingAi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const [downloadError, setDownloadError] = useState('');

  const activeId = selectedTeacherId || authUser?.teacherId || teachers[0]?.id || '';

  useEffect(() => {
    if (!activeId) return;
    let mounted = true;
    setLoading(true);
    setDownloadError('');
    Promise.all([
      apiFetch<Teacher360Payload>(`/api/directory/teachers/${activeId}`),
      apiFetch<{ letter: OfficialLetterData }>(`/api/letters/official/${activeId}`),
    ])
      .then(([profileRes, officialRes]) => {
        if (mounted) {
          setData(profileRes);
          setOfficialLetter(officialRes.letter);
        }
      })
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [activeId]);

  const handleSyncOfficialAi = async () => {
    if (!activeId) return;
    setSyncingAi(true);
    setDownloadError('');
    try {
      const res = await apiFetch<{ letter: OfficialLetterData }>(
        `/api/letters/official/${activeId}/ai-sync`,
        {
          method: 'POST',
          body: JSON.stringify({}),
        }
      );
      setOfficialLetter(res.letter);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Gagal menyelaraskan jawatan AI.');
    } finally {
      setSyncingAi(false);
    }
  };

  const handleDownloadOfficial = async () => {
    if (!officialLetter) return;
    setDownloadError('');
    const safeName = officialLetter.teacherName.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    try {
      await downloadAuthenticatedBlob(
        `/api/letters/official/${officialLetter.teacherId}/docx`,
        `Surat_Lantikan_${safeName}_2027.docx`
      );
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Gagal memuat turun fail DOCX.');
    }
  };

  const handleDownloadOfficialPdf = async () => {
    if (!officialLetter) return;
    setDownloadError('');
    const safeName = officialLetter.teacherName.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    try {
      await downloadAuthenticatedBlob(
        `/api/letters/official/${officialLetter.teacherId}/pdf`,
        `Surat_Lantikan_${safeName}_2027.pdf`
      );
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Gagal memuat turun fail PDF.');
    }
  };

  const handlePrintOfficial = () => {
    if (!showOfficialPreview) {
      setShowOfficialPreview(true);
      setTimeout(() => window.print(), 100);
    } else {
      window.print();
    }
  };

  return (
    <div className="space-y-5">
      {/* Selector & Welcome Header */}
      <div className="no-print border border-slate-200 bg-[#0C1F44] p-6 text-white dark:border-slate-800">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400">
              <Shield className="h-3.5 w-3.5" />
              MyTeacher360 · Rekod Rasmi Baca-Sahaja
            </div>
            <h2 className="mt-1.5 text-xl font-bold sm:text-2xl">
              SELAMAT DATANG, {data?.teacher.full_name || 'GURU SMK TERIANG HILIR'}
            </h2>
            {data && (
              <div className="mt-1 space-y-1 text-xs text-slate-300">
                <p>
                  {data.teacher.jawatan_hakiki} · Gred {data.teacher.gred} · Opsyen {data.teacher.opsyen} ·{' '}
                  {data.teacher.unit_bidang}
                </p>
                <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-[11px]">
                  <span>
                    Nama Asal Manual: <strong className="text-white">{data.teacher.original_name || data.teacher.full_name}</strong>
                  </span>
                  <span>
                    Status Pengesahan:{' '}
                    <strong
                      className={
                        data.teacher.verification_status === 'Disahkan'
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }
                    >
                      {data.teacher.verification_status}
                    </strong>
                  </span>
                  {data.teacher.verified_name && (
                    <span>
                      Nama Disahkan: <strong className="text-emerald-300">{data.teacher.verified_name}</strong>
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5 sm:min-w-[300px]">
            <label className="text-[11px] font-semibold text-slate-300">
              Tukar Paparan Profil Guru:
            </label>
            <select
              value={activeId}
              onChange={(e) => onSelectTeacherId(e.target.value)}
              className="border border-white/20 bg-slate-900 px-3 py-2 text-xs font-medium text-white"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.bil_manual}. {t.full_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Quick Personal Manual Search */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (manualQuery.trim()) onJumpManualPage(1, manualQuery.trim());
        }}
        className="no-print flex gap-2 border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative flex-1">
          <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={manualQuery}
            onChange={(e) => setManualQuery(e.target.value)}
            placeholder="Cari dasar, garis panduan atau ketetapan dalam Manual Digital..."
            className="w-full border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <button
          type="submit"
          className="bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
        >
          Cari dalam Manual
        </button>
      </form>

      {downloadError && (
        <div className="no-print border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {downloadError}
        </div>
      )}

      {loading || !data ? (
        <div className="border border-slate-200 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Memuatkan dashboard peribadi guru...
        </div>
      ) : (
        <div className="space-y-5">
          {/* Official 2027 Appointment Letter Card (Always accessible for every teacher) */}
          {officialLetter && (
            <section className="space-y-3">
              <div className="no-print flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <FileSignature className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    Surat Lantikan Tugas Rasmi Bagi Tahun 2027
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {officialLetter.aiVerified
                      ? 'Format rasmi SMKTH · Disahkan AI 100% daripada Buku Manual Pengurusan 2027'
                      : 'Format rasmi SMK Teriang Hilir · Sumber Kanonik Buku Manual Pengurusan 2027'}
                    {officialLetter.sourceReferences && officialLetter.sourceReferences.length > 0
                      ? ` · ${officialLetter.sourceReferences.length} rujukan halaman`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSyncOfficialAi}
                    disabled={syncingAi}
                    className="inline-flex items-center gap-1.5 border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncingAi ? 'animate-spin' : ''}`} />
                    {syncingAi ? 'Menyelaras AI...' : 'Selaras AI daripada Manual'}
                  </button>
                  {officialLetter.sourceReferences && officialLetter.sourceReferences.length > 0 && (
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
                    onClick={() => setShowOfficialPreview((v) => !v)}
                    className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {showOfficialPreview ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Sembunyikan Pratonton
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Papar Surat
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadOfficialPdf}
                    disabled={syncingAi}
                    className="inline-flex items-center gap-1.5 bg-[#1f5f52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#184b41] disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Muat Turun PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadOfficial}
                    disabled={syncingAi}
                    className="inline-flex items-center gap-1.5 bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Muat Turun DOCX
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintOfficial}
                    disabled={syncingAi}
                    className="inline-flex items-center gap-1.5 bg-[#0C1F44] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Cetak Surat
                  </button>
                </div>
              </div>

              {showRefs && officialLetter.sourceReferences && officialLetter.sourceReferences.length > 0 && (
                <div className="no-print border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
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
                        <ManualRefLink
                          pagePdf={ref.pagePdf}
                          onJumpManualPage={onJumpManualPage}
                          showIcon
                          className="shrink-0 font-mono-tabular text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          PDF m/s {ref.pagePdf}
                          {ref.pagePrinted ? ` · Bercetak m/s ${ref.pagePrinted}` : ''}
                        </ManualRefLink>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {showOfficialPreview && <OfficialLetterDocument letter={officialLetter} />}
            </section>
          )}

          <div className="no-print grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Smart Teacher Portfolio Hierarchy & Committees (Module 5) */}
            <section className="space-y-5 lg:col-span-7">
              <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Briefcase className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                    Hierarki Smart Portfolio Guru ({data.portfolios.length} Portfolio · {data.committees.length} Jawatankuasa)
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-slate-500">
                    Disahkan: {data.portfolios.filter((p) => p.verification_status === 'Disahkan').length} · Belum Disemak:{' '}
                    {data.portfolios.filter((p) => p.verification_status !== 'Disahkan').length}
                  </span>
                </div>

                {/* Hierarchical Tree Summary */}
                <div className="mb-4 border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/40">
                  <div className="font-bold text-slate-900 dark:text-white">
                    {data.teacher.original_name || data.teacher.full_name}
                  </div>
                  <div className="mt-1.5 space-y-1 border-l-2 border-blue-700 pl-3 text-slate-700 dark:text-slate-300">
                    <div>
                      <span className="font-semibold">Jawatan Hakiki:</span> {data.teacher.jawatan_hakiki} ({data.teacher.gred})
                    </div>
                    <div>
                      <span className="font-semibold">Bidang:</span> {data.teacher.unit_bidang}
                    </div>
                    <div>
                      <span className="font-semibold">Panitia:</span>{' '}
                      {data.teacher.panitia_list.length > 0 ? data.teacher.panitia_list.join(', ') : 'Tiada panitia khusus'}
                    </div>
                    {data.orgHierarchy && data.orgHierarchy.length > 0 && (
                      <div>
                        <span className="font-semibold">Hierarki Carta Organisasi:</span>{' '}
                        {data.orgHierarchy.map((o, i) => (
                          <React.Fragment key={o.id}>
                            {i > 0 && ' | '}
                            {`${o.chart_type}: ${o.position_title}${
                              o.parent_position_title ? ` (Melapor kepada ${o.parent_position_title})` : ''
                            }`}{' '}
                            <ManualRefLink
                              pagePdf={o.source_page_pdf}
                              onJumpManualPage={onJumpManualPage}
                              className="font-mono-tabular text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                            >
                              [PDF {o.source_page_pdf}]
                            </ManualRefLink>
                          </React.Fragment>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {data.portfolios.map((p) => {
                    const isVerified = !p.verification_status || p.verification_status === 'Disahkan';
                    return (
                      <div key={p.id} className="flex items-start justify-between gap-3 py-2.5">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900 dark:text-white">
                            <span>{p.portfolio_title}</span>
                            <span
                              className={`font-mono-tabular text-[10px] font-bold ${
                                isVerified
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              [{p.verification_status || 'Disahkan'}]
                            </span>
                          </div>
                          <div className="text-slate-500 dark:text-slate-400">
                            {p.category} · {p.source_section}
                          </div>
                        </div>
                        <ManualRefLink
                          pagePdf={p.source_page_pdf}
                          onJumpManualPage={onJumpManualPage}
                          showIcon
                          className="shrink-0 font-mono-tabular text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          MS {p.source_page_printed ?? '-'} (PDF {p.source_page_pdf})
                        </ManualRefLink>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                  Senarai Tugas Rasmi Tercatat ({data.duties.length})
                </h3>
                {data.duties.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Tiada senarai tugas bernombor tambahan direkodkan di bawah jawatankuasa ini.
                  </p>
                ) : (
                  <div className="max-h-80 space-y-2.5 overflow-y-auto text-xs">
                    {data.duties.map((d) => (
                      <div
                        key={d.id}
                        className="border-b border-slate-100 pb-2 last:border-b-0 dark:border-slate-800"
                      >
                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          {d.committee_code}
                        </span>{' '}
                        · <span className="text-slate-700 dark:text-slate-300">{d.duty_text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Additional Approved Draft Letters & Takwim */}
            <section className="space-y-5 lg:col-span-5">
              <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <FileSignature className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Surat Lantikan Tambahan Diluluskan ({data.letters.length})
                </h3>
                {data.letters.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Tiada surat lantikan tambahan khas jawatankuasa dijana buat masa ini. Gunakan Surat Lantikan Tugas Rasmi 2027 di atas untuk muat turun dan cetakan rasmi.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                    {data.letters.map((l) => (
                      <div key={l.id} className="flex items-start justify-between gap-3 py-2.5">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {l.portfolio_title}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-slate-500">
                            {l.status} · {l.letter_date || 'Tarikh rasmi belum diisi'}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            onClick={() =>
                              downloadAuthenticatedBlob(
                                `/api/letters/${l.id}/pdf`,
                                `Surat_${data.teacher.full_name.replace(/[^A-Za-z0-9]+/g, '_')}.pdf`
                              )
                            }
                            className="inline-flex shrink-0 items-center gap-1 bg-[#1f5f52] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#184b41]"
                          >
                            <Download className="h-3 w-3" />
                            PDF
                          </button>
                          <button
                            onClick={() =>
                              downloadAuthenticatedBlob(
                                `/api/letters/${l.id}/docx`,
                                `Surat_${data.teacher.full_name.replace(/[^A-Za-z0-9]+/g, '_')}.docx`
                              )
                            }
                            className="inline-flex shrink-0 items-center gap-1 bg-[#0C1F44] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-800"
                          >
                            <Download className="h-3 w-3" />
                            DOCX
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Calendar className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                  Program Takwim Berkaitan ({data.relatedEvents.length})
                </h3>
                {data.relatedEvents.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Tiada program tahunan dinamakan khusus atas nama guru ini dalam jadual program.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                    {data.relatedEvents.map((ev) => (
                      <div key={ev.id} className="flex items-start justify-between gap-3 py-2">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{ev.title}</div>
                          <div className="font-mono-tabular text-[11px] text-slate-500">
                            {ev.date_label_verbatim} · {ev.unit_category}
                          </div>
                        </div>
                        <ManualRefLink
                          pagePdf={ev.source_page_pdf}
                          onJumpManualPage={onJumpManualPage}
                          showIcon
                          className="shrink-0 font-mono-tabular text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          MS {ev.source_page_printed ?? '-'} / PDF {ev.source_page_pdf}
                        </ManualRefLink>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
