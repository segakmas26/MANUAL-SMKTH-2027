import React, { useEffect, useState } from 'react';
import { BookOpen, Printer, UserCheck, ZoomIn, ZoomOut } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { OrgPosition } from '../types';
import { ManualRefLink } from './ManualRefLink';

interface OrgChartViewProps {
  onOpenMyTeacher: (teacherId: string) => void;
  onJumpManualPage: (pagePdf: number) => void;
}

const CHART_TABS = [
  { code: 'INDUK', label: 'Carta Induk' },
  { code: 'KURIKULUM', label: 'Kurikulum' },
  { code: 'HEM', label: 'Hal Ehwal Murid' },
  { code: 'KOKURIKULUM', label: 'Kokurikulum' },
  { code: 'PPKI', label: 'PPKI' },
  { code: 'PSS', label: 'PSS & NILAM' },
];

export const OrgChartView: React.FC<OrgChartViewProps> = ({
  onOpenMyTeacher,
  onJumpManualPage,
}) => {
  const [chartType, setChartType] = useState('INDUK');
  const [positions, setPositions] = useState<OrgPosition[]>([]);
  const [selected, setSelected] = useState<OrgPosition | null>(null);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ chartType: string; positions: OrgPosition[] }>(`/api/org-chart?chart=${chartType}`)
      .then((res) => {
        if (!active) return;
        setPositions(res.positions);
        setSelected(res.positions[0] || null);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [chartType]);

  const tiers = Array.from(new Set(positions.map((p) => p.tier_level))).sort((a, b) => a - b);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {CHART_TABS.map((t) => (
            <button
              key={t.code}
              onClick={() => setChartType(t.code)}
              className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                chartType === t.code
                  ? 'bg-[#0C1F44] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))}
            className="border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            title="Kecilkan"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(1.25, +(z + 0.1).toFixed(2)))}
            className="border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            title="Besarkan"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak Carta
          </button>
        </div>
      </div>

      {/* Canvas + Inspector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="print-sheet overflow-auto border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-500">Memuatkan carta organisasi...</div>
          ) : (
            <div
              className="origin-top-left space-y-6 transition-transform"
              style={{ transform: `scale(${zoom})`, width: `${100 / zoom}%` }}
            >
              <div className="border-b border-slate-200 pb-3 text-center dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-600 dark:text-amber-400">
                  SMK Teriang Hilir · Sesi 2027
                </p>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {positions[0]?.source_section || `Carta Organisasi ${chartType}`}
                </h2>
              </div>

              {tiers.map((tier) => {
                const nodes = positions.filter((p) => p.tier_level === tier);
                return (
                  <div key={tier} className="space-y-2">
                    <div className="text-center font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Peringkat {tier}
                    </div>
                    <div className="flex flex-wrap justify-center gap-3">
                      {nodes.map((node) => {
                        const isSelected = selected?.id === node.id;
                        const parent = node.parent_id
                          ? positions.find((p) => p.id === node.parent_id)
                          : null;
                        return (
                          <button
                            key={node.id}
                            onClick={() => setSelected(node)}
                            className={`min-w-[200px] max-w-[260px] border p-3 text-left transition ${
                              tier === 1
                                ? 'border-[#0C1F44] bg-[#0C1F44] text-white'
                                : isSelected
                                ? 'border-blue-600 bg-blue-50 text-slate-900 dark:border-blue-400 dark:bg-blue-950/60 dark:text-white'
                                : 'border-slate-200 bg-slate-50/70 text-slate-900 hover:border-blue-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white'
                            }`}
                          >
                            <div
                              className={`text-[10px] font-bold uppercase tracking-wider ${
                                tier === 1 ? 'text-amber-400' : 'text-blue-700 dark:text-blue-400'
                              }`}
                            >
                              {node.position_title}
                            </div>
                            <div className="mt-1 text-xs font-bold leading-snug">
                              {node.holder_name || 'Belum Ditetapkan'}
                            </div>
                            {parent && (
                              <div
                                className={`mt-1.5 text-[10px] ${
                                  tier === 1 ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                Lapor kepada: {parent.position_title}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Node Detail Panel */}
        <aside className="no-print border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="border-b border-slate-200 pb-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Butiran Jawatan Dipilih
          </h3>
          {selected ? (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                  {selected.position_title}
                </p>
                <h4 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {selected.holder_name || 'Tiada pemegang jawatan dinamakan'}
                </h4>
                {(selected.teacher_gred || selected.teacher_opsyen) && (
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Gred {selected.teacher_gred || '-'} · Opsyen {selected.teacher_opsyen || '-'}
                  </p>
                )}
              </div>

              <div className="border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                <div className="font-semibold text-slate-700 dark:text-slate-200">Rujukan Sumber</div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{selected.source_section}</p>
                <p className="mt-1 font-mono-tabular text-slate-500">
                  <ManualRefLink
                    pagePdf={selected.source_page_pdf}
                    onJumpManualPage={onJumpManualPage}
                    showIcon
                    className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                  >
                    MS Bercetak {selected.source_page_printed ?? '-'} · PDF m/s {selected.source_page_pdf}
                  </ManualRefLink>
                </p>
              </div>

              <div className="flex flex-col gap-2">
                {selected.teacher_id && (
                  <button
                    onClick={() => onOpenMyTeacher(selected.teacher_id!)}
                    className="inline-flex items-center justify-center gap-2 bg-[#0C1F44] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <UserCheck className="h-4 w-4" />
                    Lihat Portfolio dalam MyTeacher360
                  </button>
                )}
                <ManualRefLink
                  pagePdf={selected.source_page_pdf}
                  onJumpManualPage={onJumpManualPage}
                  className="inline-flex w-full items-center justify-center gap-2 border border-slate-300 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-slate-50 dark:border-slate-700 dark:text-blue-400"
                >
                  <BookOpen className="h-4 w-4" />
                  Buka Halaman Manual (PDF m/s {selected.source_page_pdf})
                </ManualRefLink>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-500">Klik mana-mana kotak jawatan pada carta untuk melihat butiran.</p>
          )}
        </aside>
      </div>
    </div>
  );
};
