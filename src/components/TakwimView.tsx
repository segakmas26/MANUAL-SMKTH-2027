import React, { useEffect, useState } from 'react';
import { AlertTriangle, CalendarDays, ListFilter, Search } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { SchoolEvent } from '../types';
import { ManualRefLink } from './ManualRefLink';

interface TakwimViewProps {
  onJumpManualPage: (pagePdf: number) => void;
}

const MONTHS = [
  { num: '01', name: 'Januari 2027', days: 31, startOffset: 4 }, // 1 Jan 2027 = Friday (Mon=0..Sun=6 -> 4)
  { num: '02', name: 'Februari 2027', days: 28, startOffset: 0 },
  { num: '03', name: 'Mac 2027', days: 31, startOffset: 0 },
  { num: '04', name: 'April 2027', days: 30, startOffset: 3 },
  { num: '05', name: 'Mei 2027', days: 31, startOffset: 5 },
  { num: '06', name: 'Jun 2027', days: 30, startOffset: 1 },
  { num: '07', name: 'Julai 2027', days: 31, startOffset: 3 },
  { num: '08', name: 'Ogos 2027', days: 31, startOffset: 6 },
  { num: '09', name: 'September 2027', days: 30, startOffset: 2 },
  { num: '10', name: 'Oktober 2027', days: 31, startOffset: 4 },
  { num: '11', name: 'November 2027', days: 30, startOffset: 0 },
  { num: '12', name: 'Disember 2027', days: 31, startOffset: 2 },
];

export const TakwimView: React.FC<TakwimViewProps> = ({ onJumpManualPage }) => {
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [viewMode, setViewMode] = useState<'monthly' | 'annual' | 'list'>('monthly');
  const [selectedMonth, setSelectedMonth] = useState('01');
  const [unitFilter, setUnitFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (unitFilter) p.set('unit', unitFilter);
      if (typeFilter) p.set('type', typeFilter);
      if (q.trim()) p.set('q', q.trim());
      const res = await apiFetch<{ events: SchoolEvent[] }>(`/api/events?${p.toString()}`);
      setEvents(res.events);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitFilter, typeFilter]);

  const activeMonth = MONTHS.find((m) => m.num === selectedMonth) || MONTHS[0];
  const monthEvents = events.filter((e) => e.start_date?.startsWith(`2027-${selectedMonth}-`));

  const holidays = events.filter((e) => e.event_type === 'CUTI_AM' || e.event_type === 'CUTI_PERAYAAN');
  const terms = events.filter((e) => e.event_type === 'PENGGAL');
  const exams = events.filter((e) => e.event_type === 'PEPERIKSAAN' || e.event_type === 'KERJA_KURSUS');

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col gap-3 border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex border border-slate-200 dark:border-slate-700">
          <button
            onClick={() => setViewMode('monthly')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              viewMode === 'monthly'
                ? 'bg-[#0C1F44] text-white'
                : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" /> Kalendar Bulanan
          </button>
          <button
            onClick={() => setViewMode('annual')}
            className={`px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              viewMode === 'annual'
                ? 'bg-[#0C1F44] text-white'
                : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200'
            }`}
          >
            Penggal, Cuti & Peperiksaan
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              viewMode === 'list'
                ? 'bg-[#0C1F44] text-white'
                : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200'
            }`}
          >
            <ListFilter className="h-3.5 w-3.5" /> Senarai Lengkap (<span className="font-mono-tabular">{events.length}</span>)
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadEvents();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <div className="relative">
            <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari aktiviti, cuti, guru..."
              className="w-48 border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">Semua Unit</option>
            <option value="UMUM">Umum / Cuti</option>
            <option value="PENTADBIRAN">Pentadbiran</option>
            <option value="KURIKULUM">Kurikulum</option>
            <option value="KOKURIKULUM">Kokurikulum</option>
            <option value="HEM">Hal Ehwal Murid</option>
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">Semua Kategori Acara</option>
            <option value="CUTI_AM">Hari Kelepasan Am NS</option>
            <option value="PENGGAL">Penggal Persekolahan</option>
            <option value="CUTI_PERAYAAN">Cuti Perayaan KPM</option>
            <option value="PEPERIKSAAN">Penilaian & Peperiksaan</option>
            <option value="KERJA_KURSUS">Kerja Kursus Elektif</option>
            <option value="PROGRAM_KURIKULUM">Program Kurikulum</option>
            <option value="PROGRAM_KOKURIKULUM">Program Kokurikulum</option>
            <option value="PROGRAM_HEM">Program HEM</option>
            <option value="TAKWIM_HARIAN">Takwim Harian (MS 243–272)</option>
          </select>
          <button
            type="submit"
            className="bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
          >
            Tapis
          </button>
        </form>
      </div>

      {loading ? (
        <div className="border border-slate-200 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Memuatkan Takwim 2027...
        </div>
      ) : viewMode === 'monthly' ? (
        <div className="space-y-4">
          {/* Month Selector */}
          <div className="flex flex-wrap gap-1 border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
            {MONTHS.map((m) => (
              <button
                key={m.num}
                onClick={() => setSelectedMonth(m.num)}
                className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  selectedMonth === m.num
                    ? 'bg-[#0C1F44] text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {m.name.replace(' 2027', '')}
              </button>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {activeMonth.name} · <span className="font-mono-tabular">{monthEvents.length}</span> Aktiviti Tercatat
              </h3>
              {selectedMonth === '01' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Januari 2027 mengandungi anomali hari/tahun "2025" dalam PDF (PERLU PENGESAHAN)
                </span>
              )}
            </div>
            <div className="grid grid-cols-7 gap-px bg-slate-200 text-center text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {['ISN', 'SEL', 'RAB', 'KHA', 'JUM', 'SAB', 'AHA'].map((d) => (
                <div key={d} className="bg-slate-50 py-2 dark:bg-slate-900">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-px bg-slate-200 dark:bg-slate-800">
              {Array.from({ length: activeMonth.startOffset }).map((_, i) => (
                <div key={`empty-${i}`} className="min-h-[96px] bg-slate-50/60 dark:bg-slate-950/60" />
              ))}
              {Array.from({ length: activeMonth.days }).map((_, idx) => {
                const day = idx + 1;
                const iso = `2027-${selectedMonth}-${String(day).padStart(2, '0')}`;
                const dayEvs = events.filter(
                  (e) =>
                    e.start_date === iso ||
                    (e.start_date && e.end_date && iso >= e.start_date && iso <= e.end_date && e.event_type === 'CUTI_AM')
                );
                return (
                  <div
                    key={day}
                    className="min-h-[96px] bg-white p-1.5 text-left dark:bg-slate-900"
                  >
                    <div className="font-mono-tabular text-xs font-bold text-slate-700 dark:text-slate-300">
                      {day}
                    </div>
                    <div className="mt-1 space-y-1">
                      {dayEvs.slice(0, 3).map((ev) => (
                        <div
                          key={ev.id}
                          title={`${ev.title} (${ev.date_label_verbatim})`}
                          className={`truncate px-1 py-0.5 text-[10px] font-medium ${
                            ev.event_type === 'CUTI_AM' || ev.event_type === 'CUTI_PERAYAAN'
                              ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                              : ev.event_type === 'PEPERIKSAAN'
                              ? 'bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200'
                              : 'bg-blue-50 text-blue-900 dark:bg-blue-950/50 dark:text-blue-200'
                          }`}
                        >
                          {ev.title}
                        </div>
                      ))}
                      {dayEvs.length > 3 && (
                        <div className="font-mono-tabular text-[10px] text-slate-400">
                          +{dayEvs.length - 3} lagi
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : viewMode === 'annual' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Perincian Penggal Persekolahan 2027 · Kumpulan B (
              <ManualRefLink
                pagePdf={terms[0]?.source_page_pdf || 21}
                onJumpManualPage={onJumpManualPage}
                className="font-mono-tabular text-blue-700 hover:text-blue-900 dark:text-blue-400"
              >
                MS {terms[0]?.source_page_printed ?? 18} · PDF {terms[0]?.source_page_pdf || 21}
              </ManualRefLink>
              )
            </h3>
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {terms.map((t) => (
                <div key={t.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{t.title}</div>
                    <div className="font-mono-tabular text-slate-500">{t.date_label_verbatim}</div>
                    {t.notes && <div className="text-[11px] text-amber-700 dark:text-amber-400">{t.notes}</div>}
                  </div>
                  <div className="shrink-0 text-right font-mono-tabular text-[11px]">
                    <div className="text-slate-500">{t.verification_status}</div>
                    <ManualRefLink
                      pagePdf={t.source_page_pdf}
                      onJumpManualPage={onJumpManualPage}
                      className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                    >
                      MS {t.source_page_printed ?? '-'} / PDF {t.source_page_pdf}
                    </ManualRefLink>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Hari Kelepasan Am Negeri Sembilan & Cuti Perayaan KPM (
              <ManualRefLink
                pagePdf={holidays[0]?.source_page_pdf || 20}
                onJumpManualPage={onJumpManualPage}
                className="font-mono-tabular text-blue-700 hover:text-blue-900 dark:text-blue-400"
              >
                PDF {holidays[0]?.source_page_pdf || 20}
              </ManualRefLink>
              )
            </h3>
            <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
              {holidays.map((h) => (
                <div key={h.id} className="flex items-start justify-between gap-3 py-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{h.title}</div>
                    <div className="font-mono-tabular text-slate-500">{h.date_label_verbatim}</div>
                  </div>
                  <ManualRefLink
                    pagePdf={h.source_page_pdf}
                    onJumpManualPage={onJumpManualPage}
                    className="shrink-0 font-mono-tabular text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                  >
                    MS {h.source_page_printed ?? '-'} / PDF {h.source_page_pdf}
                  </ManualRefLink>
                </div>
              ))}
            </div>
          </section>

          <section className="border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Jadual Penilaian, Peperiksaan & Kerja Kursus Elektif 2027 (
              <ManualRefLink
                pagePdf={exams[0]?.source_page_pdf || 100}
                onJumpManualPage={onJumpManualPage}
                className="font-mono-tabular text-blue-700 hover:text-blue-900 dark:text-blue-400"
              >
                MS {exams[0]?.source_page_printed ?? 94} · PDF {exams[0]?.source_page_pdf || 100}
              </ManualRefLink>
              )
            </h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {exams.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-start justify-between gap-3 border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{ex.title}</div>
                    <div className="mt-0.5 font-mono-tabular text-blue-700 dark:text-blue-400">
                      {ex.date_label_verbatim}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Tindakan: {ex.coordinator || '-'}
                    </div>
                  </div>
                  <ManualRefLink
                    pagePdf={ex.source_page_pdf}
                    onJumpManualPage={onJumpManualPage}
                    showIcon
                    className="shrink-0 font-mono-tabular text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                  >
                    MS {ex.source_page_printed ?? '-'} / PDF {ex.source_page_pdf}
                  </ManualRefLink>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                <th className="px-4 py-3 font-semibold">Tarikh Tercatat</th>
                <th className="px-4 py-3 font-semibold">Aktiviti / Peristiwa</th>
                <th className="px-4 py-3 font-semibold">Unit</th>
                <th className="px-4 py-3 font-semibold">Penyelaras / SU</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Rujukan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {ev.date_label_verbatim}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                    {ev.title}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                    {ev.unit_category}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                    {[ev.coordinator, ev.secretary].filter(Boolean).join(' · ') || '-'}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`font-semibold ${
                        ev.verification_status === 'PERLU PENGESAHAN'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {ev.verification_status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <ManualRefLink
                      pagePdf={ev.source_page_pdf}
                      onJumpManualPage={onJumpManualPage}
                      showIcon
                      className="font-mono-tabular text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                    >
                      MS {ev.source_page_printed ?? '-'} / PDF {ev.source_page_pdf}
                    </ManualRefLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
