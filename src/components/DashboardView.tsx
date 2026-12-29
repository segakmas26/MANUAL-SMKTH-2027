import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Layers,
  MessageSquareText,
  Users,
} from 'lucide-react';
import type { NavTab } from '../types';
import { ManualRefLink } from './ManualRefLink';

interface DashboardData {
  schoolProfile: {
    namaSekolah: string;
    kodSekolah: string;
    gredSekolah: string;
    kategoriSekolah: string;
    alamat: string;
    ppd: string;
    sidang: string;
    jenisBantuan: string;
    noTelefon: string;
    keluasanSekolah: string;
    emel: string;
    portal: string;
    slogan: string;
    statistikMurid: Array<{ tingkatan: string; bilanganKelas: number; bilanganPelajar: number }>;
    kpiPengurusan: Array<{ bil: number; sasaran: string; pagePdf: number; pagePrinted: number }>;
    kpiKurikulum: Array<{
      bil: number;
      item: string;
      tov: string;
      kpi: string;
      tindakan: string;
      pagePdf: number;
      pagePrinted: number;
    }>;
  };
  counts: {
    teachers: number;
    staff: number;
    committees: number;
    portfolios: number;
    events: number;
    sections: number;
    letters: number;
    lettersApproved: number;
    pendingVerifications: number;
  };
  bidangStats: Array<{ bidang: string; count: number }>;
  committeeStats: Array<{ category: string; count: number }>;
  upcomingEvents: Array<{
    id: string;
    title: string;
    event_type: string;
    unit_category: string;
    start_date: string;
    date_label_verbatim: string;
    source_page_pdf: number;
    source_page_printed: number | null;
  }>;
}

const PASTEL_BAR_COLORS = [
  '#7BBBA4', // soft mint-sage
  '#82B7DA', // soft sky
  '#A5A9DE', // soft periwinkle
  '#EAB494', // soft apricot-peach
  '#81C3BE', // soft aqua
  '#BBA3D6', // soft lavender
];

const AnimatedNumber: React.FC<{ value: number }> = ({ value }) => {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const dur = 420;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      setDisplay(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="font-mono-tabular">{display}</span>;
};

interface DashboardViewProps {
  data: DashboardData | null;
  loading: boolean;
  onNavigate: (tab: NavTab) => void;
  onJumpManualPage: (pagePdf: number) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  loading,
  onNavigate,
  onJumpManualPage,
}) => {
  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-44 animate-pulse rounded-2xl border border-[#E1EAE5] bg-white dark:border-slate-800 dark:bg-[#131C21]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-[#E1EAE5] bg-white dark:border-slate-800 dark:bg-[#131C21]"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-[#E1EAE5] bg-white dark:border-slate-800 dark:bg-[#131C21]" />
      </div>
    );
  }

  const { schoolProfile, counts, bidangStats, committeeStats, upcomingEvents } = data;
  const maxBidang = Math.max(...bidangStats.map((b) => b.count), 1);
  const totalStudents = schoolProfile.statistikMurid.reduce((s, m) => s + m.bilanganPelajar, 0);
  const totalClasses = schoolProfile.statistikMurid.reduce((s, m) => s + m.bilanganKelas, 0);
  const kpiRefPdf = schoolProfile.kpiKurikulum[0]?.pagePdf || 79;
  const kpiRefPrinted = schoolProfile.kpiKurikulum[0]?.pagePrinted || 73;

  return (
    <div className="space-y-6">
      {/* Minimalist Fresh Pastel Welcome Hero */}
      <section className="rounded-2xl border border-[#D8E7DF] bg-gradient-to-br from-[#EAF5F0] via-[#F2F7FA] to-[#F3EFF8] p-7 sm:p-9 dark:border-slate-800 dark:from-[#152421] dark:via-[#152028] dark:to-[#1C1A28]">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="text-balance text-2xl font-bold tracking-tight text-slate-900 uppercase sm:text-3xl dark:text-white">
              BUKU MANUAL PENGURUSAN DIGITAL SMK TERIANG HILIR 2027
            </h2>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              onClick={() => onNavigate('chatbot')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1F5F52] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#184B41] whitespace-nowrap"
            >
              <MessageSquareText className="h-4 w-4" />
              Tanya Manual AI
            </button>
            <button
              onClick={() => onNavigate('manual')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#C6DBD1] bg-white/90 px-5 py-2.5 text-xs font-semibold text-[#1B5441] transition hover:bg-white whitespace-nowrap dark:border-slate-700 dark:bg-slate-800/80 dark:text-emerald-200 dark:hover:bg-slate-800"
            >
              <BookOpen className="h-4 w-4" />
              Buka Manual PDF
            </button>
          </div>
        </div>
      </section>

      {/* Clean 4-Column Pastel KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('directory')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigate('directory');
            }
          }}
          className="group cursor-pointer rounded-2xl border border-[#E1EAE5] bg-white p-5 text-left transition hover:border-[#B6D9C9] dark:border-slate-800 dark:bg-[#131C21] dark:hover:border-emerald-800"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Guru & Staf AKP</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E7F4EE] text-[#1F5F52] dark:bg-emerald-950/60 dark:text-emerald-300">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              <AnimatedNumber value={counts.teachers} />
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              guru · <span className="font-mono-tabular">{counts.staff}</span> AKP
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-400 dark:text-slate-500">
            <ManualRefLink
              pagePdf={25}
              onJumpManualPage={onJumpManualPage}
              className="font-medium text-[#25638B] hover:text-[#17415D] dark:text-sky-300"
            >
              MS 19–21 · PDF 25–27
            </ManualRefLink>
          </p>
        </div>

        <button
          onClick={() => onNavigate('committees')}
          className="group rounded-2xl border border-[#E1EAE5] bg-white p-5 text-left transition hover:border-[#C7CDE9] dark:border-slate-800 dark:bg-[#131C21] dark:hover:border-indigo-800"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Jawatankuasa</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECEEF9] text-[#434F8C] dark:bg-indigo-950/60 dark:text-indigo-300">
              <Layers className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              <AnimatedNumber value={counts.committees} />
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              JK · <span className="font-mono-tabular">{counts.portfolios}</span> portfolio
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            Standard 2.0, 3.1, 3.2, 3.3 & PPKI
          </p>
        </button>

        <button
          onClick={() => onNavigate('manual')}
          className="group rounded-2xl border border-[#E1EAE5] bg-white p-5 text-left transition hover:border-[#B9D5EC] dark:border-slate-800 dark:bg-[#131C21] dark:hover:border-sky-800"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Halaman Manual</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F2FA] text-[#225C8A] dark:bg-sky-950/60 dark:text-sky-300">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              <AnimatedNumber value={counts.sections} />
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              PDF · <span className="font-mono-tabular">{counts.events}</span> takwim
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            Versi rasmi V4.1 diindeks penuh
          </p>
        </button>

        <button
          onClick={() => onNavigate('admin')}
          className="group rounded-2xl border border-[#E1EAE5] bg-white p-5 text-left transition hover:border-[#EDCEBC] dark:border-slate-800 dark:bg-[#131C21] dark:hover:border-amber-800"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Semakan Pentadbir</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCEEE6] text-[#9A4E27] dark:bg-amber-950/60 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-[#9A4E27] dark:text-amber-300">
              <AnimatedNumber value={counts.pendingVerifications} />
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">perlu disahkan</span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            Nota perbezaan cetakan asal
          </p>
        </button>
      </section>

      {/* Primary Data Row: Teacher Distribution + School Profile */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#E1EAE5] bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#131C21]">
          <div className="mb-5 flex items-start justify-between gap-4 border-b border-[#EEF3F0] pb-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Taburan Guru Mengikut Bidang
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Berdasarkan 51 rekod rasmi ·{' '}
                <ManualRefLink
                  pagePdf={25}
                  onJumpManualPage={onJumpManualPage}
                  className="font-medium text-[#25638B] hover:text-[#17415D] dark:text-sky-300"
                >
                  MS 19–20 · PDF 25–26
                </ManualRefLink>
              </p>
            </div>
            <button
              onClick={() => onNavigate('directory')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F5F52] hover:underline whitespace-nowrap shrink-0 dark:text-emerald-300"
            >
              Direktori <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-3.5">
            {bidangStats.map((b, idx) => {
              const pct = Math.round((b.count / maxBidang) * 100);
              const color = PASTEL_BAR_COLORS[idx % PASTEL_BAR_COLORS.length];
              return (
                <div key={b.bidang} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">{b.bidang}</span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      {b.count} guru
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F3] dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Hairline-divided Committee Summary (no nested card boxes) */}
          <div className="mt-7 border-t border-[#EEF3F0] pt-5 dark:border-slate-800">
            <h4 className="mb-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Ringkasan Jawatankuasa Mengikut Standard
            </h4>
            <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
              {committeeStats.map((c) => (
                <div
                  key={c.category}
                  className="flex items-center justify-between border-b border-[#F1F5F3] py-2 text-xs last:border-b-0 dark:border-slate-800/80"
                >
                  <span className="truncate pr-3 text-slate-700 dark:text-slate-300">{c.category}</span>
                  <span className="font-mono-tabular font-semibold text-[#1F5F52] dark:text-emerald-300">
                    {c.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Minimalist School Profile & Enrolment */}
        <section className="rounded-2xl border border-[#E1EAE5] bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#131C21]">
          <div className="mb-5 border-b border-[#EEF3F0] pb-4 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Profil Sekolah & Enrolmen
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {schoolProfile.alamat} ·{' '}
              <ManualRefLink
                pagePdf={24}
                onJumpManualPage={onJumpManualPage}
                className="font-mono-tabular font-medium text-[#25638B] hover:text-[#17415D] dark:text-sky-300"
              >
                MS 18 · PDF 24
              </ManualRefLink>
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div>
              <dt className="text-slate-400 dark:text-slate-500">Kod / Gred</dt>
              <dd className="mt-0.5 font-mono-tabular font-semibold text-slate-800 dark:text-slate-100">
                {schoolProfile.kodSekolah} · Gred {schoolProfile.gredSekolah}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 dark:text-slate-500">Kategori / Keluasan</dt>
              <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
                {schoolProfile.kategoriSekolah} · {schoolProfile.keluasanSekolah}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 dark:text-slate-500">No. Telefon</dt>
              <dd className="mt-0.5 font-mono-tabular font-semibold text-slate-800 dark:text-slate-100">
                {schoolProfile.noTelefon}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 dark:text-slate-500">E-mel Rasmi</dt>
              <dd className="mt-0.5 truncate font-semibold text-slate-800 dark:text-slate-100">
                {schoolProfile.emel}
              </dd>
            </div>
          </dl>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7EFEA] text-slate-400 dark:border-slate-800 dark:text-slate-500">
                  <th className="py-2 font-medium">Tingkatan</th>
                  <th className="py-2 text-right font-medium">Kelas</th>
                  <th className="py-2 text-right font-medium">Pelajar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F6F4] dark:divide-slate-800/80">
                {schoolProfile.statistikMurid.map((m) => (
                  <tr key={m.tingkatan}>
                    <td className="py-2 text-slate-700 dark:text-slate-300">{m.tingkatan}</td>
                    <td className="py-2 text-right font-mono-tabular text-slate-600 dark:text-slate-400">
                      {m.bilanganKelas}
                    </td>
                    <td className="py-2 text-right font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                      {m.bilanganPelajar}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#EEF6F2] font-semibold text-[#174A38] dark:bg-emerald-950/40 dark:text-emerald-200">
                  <td className="rounded-l-lg py-2.5 pl-2.5">Jumlah</td>
                  <td className="py-2.5 text-right font-mono-tabular">{totalClasses}</td>
                  <td className="rounded-r-lg py-2.5 pr-2.5 text-right font-mono-tabular">
                    {totalStudents}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Secondary Row: KPI Kurikulum & Takwim Utama */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#E1EAE5] bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-[#131C21]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">KPI Kurikulum 2027</h3>
            <ManualRefLink
              pagePdf={kpiRefPdf}
              onJumpManualPage={onJumpManualPage}
              showIcon
              className="font-mono-tabular text-[11px] font-medium text-[#25638B] hover:text-[#17415D] whitespace-nowrap dark:text-sky-300"
            >
              MS {kpiRefPrinted} · PDF {kpiRefPdf}
            </ManualRefLink>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7EFEA] text-slate-400 dark:border-slate-800 dark:text-slate-500">
                  <th className="py-2 font-medium">Komponen</th>
                  <th className="py-2 text-right font-medium">TOV</th>
                  <th className="py-2 text-right font-medium">KPI 2027</th>
                  <th className="py-2 text-right font-medium">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F6F4] dark:divide-slate-800/80">
                {schoolProfile.kpiKurikulum.map((k) => (
                  <tr key={k.bil}>
                    <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-200">{k.item}</td>
                    <td className="py-2.5 text-right font-mono-tabular text-slate-500 dark:text-slate-400">
                      {k.tov}
                    </td>
                    <td className="py-2.5 text-right font-mono-tabular font-semibold text-[#1F5F52] dark:text-emerald-300">
                      {k.kpi}
                    </td>
                    <td className="py-2.5 text-right text-slate-500 dark:text-slate-400">
                      {k.tindakan}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E1EAE5] bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-[#131C21]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Takwim Utama & Cuti 2027
            </h3>
            <button
              onClick={() => onNavigate('takwim')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F5F52] hover:underline whitespace-nowrap shrink-0 dark:text-emerald-300"
            >
              <Calendar className="h-3.5 w-3.5" /> Buka Takwim
            </button>
          </div>
          <div className="divide-y divide-[#F2F6F4] dark:divide-slate-800/80">
            {upcomingEvents.map((ev) => (
              <div key={ev.id} className="flex items-start justify-between gap-4 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-200">{ev.title}</p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    {ev.unit_category} · {ev.date_label_verbatim}
                  </p>
                </div>
                <ManualRefLink
                  pagePdf={ev.source_page_pdf}
                  onJumpManualPage={onJumpManualPage}
                  showIcon
                  className="shrink-0 font-mono-tabular text-[11px] font-medium text-[#25638B] hover:text-[#17415D] dark:text-sky-300"
                >
                  MS {ev.source_page_printed ?? '-'} / PDF {ev.source_page_pdf}
                </ManualRefLink>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
