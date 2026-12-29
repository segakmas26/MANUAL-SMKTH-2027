import React, { useEffect, useState } from 'react';
import { BookOpen, Search, UserCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { CommitteeSummary } from '../types';
import { ManualRefLink } from './ManualRefLink';

interface CommitteesViewProps {
  onOpenMyTeacher: (teacherId: string) => void;
  onJumpManualPage: (pagePdf: number) => void;
}

interface CommitteeDetail {
  committee: CommitteeSummary;
  members: Array<{
    id: string;
    teacher_id: string | null;
    staff_id: string | null;
    member_name_verbatim: string;
    role_title: string;
    notes: string | null;
    verification_status: string;
    teacher_name: string | null;
    teacher_gred: string | null;
    jawatan_hakiki: string | null;
  }>;
  duties: Array<{
    id: string;
    duty_text: string;
    duty_order: number;
  }>;
}

export const CommitteesView: React.FC<CommitteesViewProps> = ({
  onOpenMyTeacher,
  onJumpManualPage,
}) => {
  const [committees, setCommittees] = useState<CommitteeSummary[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [detail, setDetail] = useState<CommitteeDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const loadList = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category) params.set('category', category);
      if (q.trim()) params.set('q', q.trim());
      const res = await apiFetch<{
        committees: CommitteeSummary[];
        categories: Array<{ category: string }>;
      }>(`/api/committees?${params.toString()}`);
      setCommittees(res.committees);
      setCategories(res.categories.map((c) => c.category));
      if (res.committees.length > 0 && !selectedId) {
        setSelectedId(res.committees[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  useEffect(() => {
    if (!selectedId) return;
    apiFetch<CommitteeDetail>(`/api/committees/${selectedId}`).then(setDetail);
  }, [selectedId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadList();
          }}
          className="flex flex-1 gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari kod atau nama jawatankuasa (cth: 3.1.4, Aset, Disiplin, PPKI)..."
              className="w-full border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="bg-[#0C1F44] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
          >
            Cari
          </button>
        </form>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="">Semua Standard / Bidang</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Committee List */}
        <div className="max-h-[70vh] overflow-y-auto border border-slate-200 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800">
            Senarai Jawatankuasa (<span className="font-mono-tabular">{committees.length}</span>)
          </div>
          {loading ? (
            <div className="p-6 text-xs text-slate-500">Memuatkan jawatankuasa...</div>
          ) : committees.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">Tiada jawatankuasa ditemui.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {committees.map((c) => {
                const active = selectedId === c.id;
                return (
                  <div
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(c.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(c.id);
                      }
                    }}
                    className={`block w-full cursor-pointer px-4 py-3 text-left text-xs transition ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/50'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-bold text-blue-700 dark:text-blue-400">
                        {c.code}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-400">
                        {c.member_count} ahli ·{' '}
                        <ManualRefLink
                          pagePdf={c.source_page_pdf}
                          onJumpManualPage={onJumpManualPage}
                          className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          MS {c.source_page_printed ?? '-'} / PDF {c.source_page_pdf}
                        </ManualRefLink>
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {c.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {c.category}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Committee Details */}
        <div className="min-h-[70vh] border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          {detail ? (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-start dark:border-slate-800">
                <div>
                  <p className="font-mono-tabular text-xs font-bold text-blue-700 dark:text-blue-400">
                    {detail.committee.code} · {detail.committee.category}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                    {detail.committee.name}
                  </h2>
                  <p className="mt-1 font-mono-tabular text-xs text-slate-500">
                    <ManualRefLink
                      pagePdf={detail.committee.source_page_pdf}
                      onJumpManualPage={onJumpManualPage}
                      showIcon
                      className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                    >
                      Halaman Bercetak: {detail.committee.source_page_printed ?? '-'} · Halaman PDF:{' '}
                      {detail.committee.source_page_pdf}
                    </ManualRefLink>
                  </p>
                </div>
                <ManualRefLink
                  pagePdf={detail.committee.source_page_pdf}
                  onJumpManualPage={onJumpManualPage}
                  className="inline-flex shrink-0 items-center gap-1.5 border border-slate-300 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-slate-50 dark:border-slate-700 dark:text-blue-400 whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Buka MS Manual
                </ManualRefLink>
              </div>

              {/* Members */}
              <div>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Senarai Ahli Jawatankuasa ({detail.members.length})
                </h3>
                <div className="divide-y divide-slate-100 border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {detail.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {m.teacher_name || m.member_name_verbatim}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {m.role_title}
                          {m.teacher_gred ? ` · ${m.teacher_gred}` : ''}
                          {m.verification_status === 'PERLU PENGESAHAN' && (
                            <span className="ml-2 font-semibold text-amber-700 dark:text-amber-400">
                              · PERLU PENGESAHAN
                            </span>
                          )}
                        </div>
                        {m.notes && (
                          <div className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                            {m.notes}
                          </div>
                        )}
                      </div>
                      {m.teacher_id && (
                        <button
                          onClick={() => onOpenMyTeacher(m.teacher_id!)}
                          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400 whitespace-nowrap"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          MyTeacher360
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Duties */}
              <div>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Senarai Tugas Rasmi Manual ({detail.duties.length})
                </h3>
                {detail.duties.length === 0 ? (
                  <p className="border border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800">
                    Senarai tugas terperinci merujuk kepada ketetapan bahagian induk dalam halaman manual berkenaan.
                  </p>
                ) : (
                  <div className="space-y-2 border border-slate-200 p-4 text-xs dark:border-slate-800">
                    {detail.duties.map((d) => (
                      <p key={d.id} className="leading-relaxed text-slate-700 dark:text-slate-200">
                        {d.duty_text}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-20 text-center text-xs text-slate-500">
              Pilih jawatankuasa untuk melihat ahli dan senarai tugas rasmi.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
