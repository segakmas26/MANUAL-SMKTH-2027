import React, { useEffect, useState } from 'react';
import { ArrowUpDown, BookOpen, Briefcase, ExternalLink, Search, UserCheck, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { StaffMember, Teacher } from '../types';
import { ManualRefLink } from './ManualRefLink';

interface DirectoryViewProps {
  onOpenMyTeacher: (teacherId: string) => void;
  onJumpManualPage: (pagePdf: number) => void;
}

interface TeacherDetailResponse {
  teacher: Teacher;
  portfolios: Array<{
    id: string;
    portfolio_title: string;
    category: string;
    unit_name: string;
    source_page_pdf: number;
    source_page_printed: number | null;
    source_section: string;
    verification_status: string;
  }>;
  committees: Array<{
    membership_id: string;
    role_title: string;
    code: string;
    committee_name: string;
    category: string;
    source_page_pdf: number;
    source_page_printed: number | null;
  }>;
  duties: Array<{
    id: string;
    committee_code: string;
    committee_name: string;
    duty_text: string;
  }>;
}

export const DirectoryView: React.FC<DirectoryViewProps> = ({
  onOpenMyTeacher,
  onJumpManualPage,
}) => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [tab, setTab] = useState<'GURU' | 'AKP'>('GURU');
  const [q, setQ] = useState('');
  const [bidang, setBidang] = useState('');
  const [jawatan, setJawatan] = useState('');
  const [panitia, setPanitia] = useState('');
  const [sort, setSort] = useState<'bil' | 'alpha'>('bil');
  const [filterOpts, setFilterOpts] = useState<{
    bidang: Array<{ unit_bidang: string }>;
    jawatan: Array<{ jawatan_hakiki: string }>;
  }>({ bidang: [], jawatan: [] });
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<TeacherDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadDirectory = async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (q.trim()) p.set('q', q.trim());
      if (bidang) p.set('bidang', bidang);
      if (jawatan) p.set('jawatan', jawatan);
      if (panitia.trim()) p.set('panitia', panitia.trim());
      p.set('sort', sort);
      const res = await apiFetch<{
        teachers: Teacher[];
        staff: StaffMember[];
        filters: { bidang: Array<{ unit_bidang: string }>; jawatan: Array<{ jawatan_hakiki: string }> };
      }>(`/api/directory?${p.toString()}`);
      setTeachers(res.teachers);
      setStaff(res.staff);
      setFilterOpts(res.filters);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bidang, jawatan, sort]);

  const openProfile = async (teacherId: string) => {
    setDetailLoading(true);
    try {
      const res = await apiFetch<TeacherDetailResponse>(`/api/directory/teachers/${teacherId}`);
      setDetail(res);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setTab('GURU')}
              className={`px-4 py-2 text-xs font-bold whitespace-nowrap ${
                tab === 'GURU'
                  ? 'bg-[#0C1F44] text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              Senarai Guru (<span className="font-mono-tabular">{teachers.length}</span>)
            </button>
            <button
              onClick={() => setTab('AKP')}
              className={`px-4 py-2 text-xs font-bold whitespace-nowrap ${
                tab === 'AKP'
                  ? 'bg-[#0C1F44] text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              Anggota Kumpulan Pelaksana (<span className="font-mono-tabular">{staff.length}</span>)
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadDirectory();
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama, opsyen, panitia..."
                className="w-full border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            {tab === 'GURU' && (
              <>
                <select
                  value={bidang}
                  onChange={(e) => setBidang(e.target.value)}
                  className="border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Semua Bidang</option>
                  {filterOpts.bidang.map((b) => (
                    <option key={b.unit_bidang} value={b.unit_bidang}>
                      {b.unit_bidang}
                    </option>
                  ))}
                </select>
                <select
                  value={jawatan}
                  onChange={(e) => setJawatan(e.target.value)}
                  className="border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Semua Jawatan</option>
                  {filterOpts.jawatan.map((j) => (
                    <option key={j.jawatan_hakiki} value={j.jawatan_hakiki}>
                      {j.jawatan_hakiki}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={panitia}
                  onChange={(e) => setPanitia(e.target.value)}
                  placeholder="Tapis Panitia..."
                  className="w-32 border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </>
            )}
            <button
              type="button"
              onClick={() => setSort((s) => (s === 'bil' ? 'alpha' : 'bil'))}
              className="inline-flex items-center gap-1 border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              {sort === 'bil' ? 'Susunan Manual' : 'Susunan A–Z'}
            </button>
            <button
              type="submit"
              className="bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              Tapis
            </button>
          </form>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Memuatkan direktori rasmi...</div>
        ) : tab === 'GURU' ? (
          teachers.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Tiada rekod guru sepadan dengan penapis carian.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                  <th className="px-4 py-3 font-semibold">Bil</th>
                  <th className="px-4 py-3 font-semibold">Nama Penuh Guru</th>
                  <th className="px-4 py-3 font-semibold">Jawatan Hakiki & Gred</th>
                  <th className="px-4 py-3 font-semibold">Opsyen & Panitia</th>
                  <th className="px-4 py-3 text-right font-semibold">Portfolio</th>
                  <th className="px-4 py-3 text-right font-semibold">Rujukan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {teachers.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => openProfile(t.id)}
                    className="cursor-pointer transition hover:bg-blue-50/60 dark:hover:bg-slate-800/60"
                  >
                    <td className="px-4 py-3 font-mono-tabular text-slate-500">{t.bil_manual}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">{t.full_name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {t.unit_bidang}
                        {t.verification_status === 'PERLU PENGESAHAN' && (
                          <span className="ml-2 font-semibold text-amber-700 dark:text-amber-400">
                            · PERLU PENGESAHAN
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {t.jawatan_hakiki}
                      </div>
                      <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-500">
                        {t.gred}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800 dark:text-slate-200">{t.opsyen}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {t.panitia_list.join(' · ') || '-'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-blue-700 dark:text-blue-400">
                      {t.portfolio_count ?? 0}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-[11px]">
                      <ManualRefLink
                        pagePdf={t.source_page_pdf}
                        onJumpManualPage={onJumpManualPage}
                        showIcon
                        className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                      >
                        MS {t.source_page_printed ?? '-'} / PDF {t.source_page_pdf}
                      </ManualRefLink>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                <th className="px-4 py-3 font-semibold">Bil</th>
                <th className="px-4 py-3 font-semibold">Nama Penuh Staf</th>
                <th className="px-4 py-3 font-semibold">Jawatan</th>
                <th className="px-4 py-3 font-semibold">Gred & Unit</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Rujukan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {staff.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 font-mono-tabular text-slate-500">{s.bil_manual}</td>
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{s.full_name}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{s.jawatan}</td>
                  <td className="px-4 py-3 font-mono-tabular text-slate-600 dark:text-slate-400">
                    {s.gred} · {s.unit}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-semibold ${
                        s.verification_status === 'PERLU PENGESAHAN'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {s.verification_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-[11px]">
                    <ManualRefLink
                      pagePdf={s.source_page_pdf}
                      onJumpManualPage={onJumpManualPage}
                      showIcon
                      className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                    >
                      MS {s.source_page_printed ?? '-'} / PDF {s.source_page_pdf}
                    </ManualRefLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Individual Profile Drawer Modal */}
      {(detail || detailLoading) && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="h-full w-full max-w-2xl overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            {detailLoading || !detail ? (
              <div className="py-20 text-center text-sm text-slate-500">
                Memuatkan profil lengkap guru...
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-start justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                      Profil Rasmi Guru · Bil. {detail.teacher.bil_manual}
                    </p>
                    <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                      {detail.teacher.full_name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {detail.teacher.jawatan_hakiki} · Gred {detail.teacher.gred} · Opsyen{' '}
                      {detail.teacher.opsyen}
                    </p>
                  </div>
                  <button
                    onClick={() => setDetail(null)}
                    className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      const id = detail.teacher.id;
                      setDetail(null);
                      onOpenMyTeacher(id);
                    }}
                    className="inline-flex items-center gap-1.5 bg-[#0C1F44] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Buka dalam MyTeacher360
                  </button>
                  <ManualRefLink
                    pagePdf={detail.teacher.source_page_pdf}
                    onJumpManualPage={onJumpManualPage}
                    onBeforeJump={() => setDetail(null)}
                    className="inline-flex items-center gap-1.5 border border-slate-300 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-slate-50 dark:border-slate-700 dark:text-blue-400"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Lihat Halaman PDF {detail.teacher.source_page_pdf}
                  </ManualRefLink>
                </div>

                {/* Portfolios */}
                <section>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Briefcase className="h-3.5 w-3.5" />
                    Semua Portfolio & Pelantikan ({detail.portfolios.length})
                  </h4>
                  <div className="divide-y divide-slate-100 border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {detail.portfolios.map((p) => (
                      <div key={p.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {p.portfolio_title}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400">
                            {p.category} · {p.source_section}
                          </div>
                        </div>
                        <ManualRefLink
                          pagePdf={p.source_page_pdf}
                          onJumpManualPage={onJumpManualPage}
                          onBeforeJump={() => setDetail(null)}
                          className="shrink-0 font-mono-tabular text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          MS {p.source_page_printed ?? '-'} / PDF {p.source_page_pdf}
                          <ExternalLink className="h-3 w-3" />
                        </ManualRefLink>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Official Duties */}
                {detail.duties.length > 0 && (
                  <section>
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Tugas Tercatat Dalam Jawatankuasa Berkaitan ({detail.duties.length})
                    </h4>
                    <div className="max-h-64 space-y-2 overflow-y-auto border border-slate-200 p-3.5 text-xs dark:border-slate-800">
                      {detail.duties.map((d) => (
                        <div key={d.id} className="border-b border-slate-100 pb-2 last:border-b-0 dark:border-slate-800">
                          <div className="font-semibold text-blue-800 dark:text-blue-400">
                            {d.committee_code} · {d.committee_name}
                          </div>
                          <p className="mt-0.5 text-slate-700 dark:text-slate-300">{d.duty_text}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
