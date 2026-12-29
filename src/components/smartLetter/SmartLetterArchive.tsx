import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import { apiFetch, downloadAuthenticatedBlob } from '../../lib/api';
import type { AuthUser, SmartLetterRecord, SmartLetterWorkflowStatus } from '../../types';

interface SmartLetterArchiveProps {
  authUser: AuthUser | null;
  letters: SmartLetterRecord[];
  initialStatusFilter?: string;
  onRefresh: () => Promise<void>;
  onOpenEditor: (letterId: string) => void;
  onOpenAuth: () => void;
}

const STATUS_TABS: Array<{ id: string; label: string }> = [
  { id: 'SEMUA', label: 'Semua Surat' },
  { id: 'DRAFT', label: 'Draf' },
  { id: 'PENDING', label: 'Menunggu Kelulusan' },
  { id: 'APPROVED', label: 'Diluluskan' },
  { id: 'ISSUED', label: 'Diterbitkan' },
  { id: 'ARCHIVED', label: 'Arkib' },
  { id: 'REJECTED', label: 'Ditolak' },
];

const STATUS_STYLE: Record<SmartLetterWorkflowStatus, string> = {
  DRAFT: 'text-slate-700 bg-slate-100 border-slate-300 dark:text-slate-200 dark:bg-slate-800 dark:border-slate-700',
  SUBMITTED: 'text-amber-800 bg-amber-50 border-amber-300 dark:text-amber-300 dark:bg-amber-950/40 dark:border-amber-800',
  UNDER_REVIEW: 'text-blue-800 bg-blue-50 border-blue-300 dark:text-blue-300 dark:bg-blue-950/40 dark:border-blue-800',
  APPROVED: 'text-emerald-800 bg-emerald-50 border-emerald-300 dark:text-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-800',
  ISSUED: 'text-emerald-950 bg-emerald-100 border-emerald-400 dark:text-emerald-200 dark:bg-emerald-900/50 dark:border-emerald-700',
  REJECTED: 'text-red-800 bg-red-50 border-red-300 dark:text-red-300 dark:bg-red-950/40 dark:border-red-800',
  ARCHIVED: 'text-slate-600 bg-slate-200 border-slate-300 dark:text-slate-300 dark:bg-slate-800 dark:border-slate-700',
};

export const SmartLetterArchive: React.FC<SmartLetterArchiveProps> = ({
  authUser,
  letters,
  initialStatusFilter = 'SEMUA',
  onRefresh,
  onOpenEditor,
  onOpenAuth,
}) => {
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [categoryFilter, setCategoryFilter] = useState('SEMUA');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const categories = useMemo(
    () => Array.from(new Set(letters.map((l) => l.category))).sort(),
    [letters]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return letters.filter((l) => {
      if (statusFilter === 'PENDING') {
        if (!['SUBMITTED', 'UNDER_REVIEW'].includes(l.workflow_status)) return false;
      } else if (statusFilter !== 'SEMUA' && l.workflow_status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'SEMUA' && l.category !== categoryFilter) return false;
      if (q) {
        const hay = `${l.title} ${l.subject} ${l.recipient_display} ${l.reference_number || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [letters, statusFilter, categoryFilter, search]);

  const handleDuplicate = async (id: string) => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    setBusyId(id);
    try {
      const res = await apiFetch<{ letter: SmartLetterRecord }>(`/api/smart-letters/${id}/duplicate`, {
        method: 'POST',
      });
      setFeedback('Surat berjaya diduplikasi sebagai draf baharu.');
      await onRefresh();
      onOpenEditor(res.letter.id);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menduplikasi surat.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    setBusyId(id);
    try {
      await apiFetch(`/api/smart-letters/${id}`, { method: 'DELETE' });
      setFeedback('Rekod draf surat dipadamkan.');
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memadam surat.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = async (letter: SmartLetterRecord, fmt: 'pdf' | 'docx') => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    setBusyId(letter.id);
    try {
      const safeTitle = letter.title.replace(/[^A-Za-z0-9]+/g, '_').slice(0, 40) || 'Surat_Rasmi';
      await downloadAuthenticatedBlob(
        `/api/smart-letters/${letter.id}/export/${fmt}`,
        `${safeTitle}.${fmt}`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : `Gagal memuat turun ${fmt.toUpperCase()}.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div className="border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-200">
          {feedback}
        </div>
      )}

      {/* Filter Bar */}
      <div className="space-y-3 border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusFilter(t.id)}
              className={`border px-3 py-1.5 text-xs font-bold ${
                statusFilter === t.id
                  ? 'border-[#0C1F44] bg-[#0C1F44] text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari tajuk surat, penerima, atau nombor rujukan..."
              className="w-full border border-slate-300 bg-slate-50 py-1.5 pr-3 pl-8 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="SEMUA">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table List */}
      <div className="overflow-x-auto border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              <th className="px-4 py-3 font-semibold">TAJUK & KATEGORI</th>
              <th className="px-4 py-3 font-semibold">PENERIMA</th>
              <th className="px-4 py-3 font-semibold">NO. RUJUKAN & TARIKH</th>
              <th className="px-4 py-3 font-semibold">STATUS</th>
              <th className="px-4 py-3 font-semibold">TINDAKAN SEGERA (TERUS CETAK)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  Tiada surat sepadan dengan penapis semasa.
                </td>
              </tr>
            ) : (
              filtered.map((letter) => (
                <tr key={letter.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-3 max-w-sm">
                    <div className="font-bold text-slate-900 dark:text-white">{letter.subject}</div>
                    <div className="mt-0.5 font-mono-tabular text-[10px] text-slate-500">
                      {letter.category} · v{letter.current_version} · Oleh {letter.created_by_name || 'Sistem'}
                    </div>
                  </td>
                  <td className="px-4 py-3 max-w-xs text-[11px] text-slate-700 dark:text-slate-300">
                    <div className="line-clamp-2">{letter.recipient_display}</div>
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    <div>
                      {letter.ref_mode === 'AUTO' && letter.reference_number
                        ? letter.reference_number
                        : 'Tulis Tangan (........)'}
                    </div>
                    <div className="text-[10px] text-slate-400">{letter.letter_date || '-'}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-block border px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${
                        STATUS_STYLE[letter.workflow_status] || STATUS_STYLE.DRAFT
                      }`}
                    >
                      {letter.workflow_status}
                    </span>
                    {letter.printed_count > 0 && (
                      <div className="mt-1 font-mono-tabular text-[10px] text-slate-500">
                        Dicetak {letter.printed_count}x
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenEditor(letter.id)}
                        className="inline-flex items-center gap-1 bg-[#0C1F44] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-900"
                      >
                        <Edit3 className="h-3 w-3" />
                        Buka / Cetak
                      </button>
                      <button
                        type="button"
                        disabled={busyId === letter.id}
                        onClick={() => void handleExport(letter, 'pdf')}
                        className="inline-flex items-center gap-1 border border-red-300 bg-white px-2 py-1 text-[11px] font-semibold text-red-800 hover:bg-red-50 dark:border-red-800 dark:bg-slate-900 dark:text-red-300"
                      >
                        <Printer className="h-3 w-3" />
                        PDF
                      </button>
                      <button
                        type="button"
                        disabled={busyId === letter.id}
                        onClick={() => void handleExport(letter, 'docx')}
                        className="inline-flex items-center gap-1 border border-blue-300 bg-white px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300"
                      >
                        <Download className="h-3 w-3" />
                        DOCX
                      </button>
                      <button
                        type="button"
                        disabled={busyId === letter.id}
                        onClick={() => void handleDuplicate(letter.id)}
                        className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      {letter.workflow_status === 'DRAFT' && (
                        <button
                          type="button"
                          disabled={busyId === letter.id}
                          onClick={() => void handleDelete(letter.id)}
                          className="inline-flex items-center gap-1 border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-900 dark:text-red-400"
                          title="Padam Draf"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
