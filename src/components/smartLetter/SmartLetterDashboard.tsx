import React from 'react';
import {
  Archive,
  BarChart3,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Layers,
  Printer,
  Settings,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { SmartLetterDashboardStats, SmartLetterWorkflowStatus } from '../../types';

interface SmartLetterDashboardProps {
  dashboard: SmartLetterDashboardStats | null;
  loading: boolean;
  onCreateNew: (presetCategory?: string) => void;
  onOpenArchive: (statusFilter?: string) => void;
  onOpenLetter: (letterId: string) => void;
  onOpenConfig: (configTab: 'templates' | 'header' | 'signatories' | 'recipients' | 'sequences') => void;
  onOpenOfficial2027: () => void;
}

const STATUS_BADGE: Record<SmartLetterWorkflowStatus, string> = {
  DRAFT: 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
  SUBMITTED: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  UNDER_REVIEW: 'border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
  APPROVED: 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  ISSUED: 'border-emerald-400 bg-emerald-100 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-200',
  REJECTED: 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300',
  ARCHIVED: 'border-slate-300 bg-slate-200 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export const SmartLetterDashboard: React.FC<SmartLetterDashboardProps> = ({
  dashboard,
  loading,
  onCreateNew,
  onOpenArchive,
  onOpenLetter,
  onOpenConfig,
  onOpenOfficial2027,
}) => {
  const stats = dashboard?.stats || {
    totalLetters: 0,
    draftCount: 0,
    pendingCount: 0,
    approvedCount: 0,
    issuedCount: 0,
    archivedCount: 0,
    rejectedCount: 0,
    printedLettersCount: 0,
    totalPrints: 0,
    templatesCount: 15,
  };

  return (
    <div className="space-y-5">
      {/* Executive Header Banner */}
      <div className="border border-[#0C1F44] bg-[#0C1F44] p-5 text-white">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
              SMART LETTER GENERATOR 1.0 · SMK TERIANG HILIR 2027
            </div>
            <h2 className="mt-1 text-lg font-extrabold tracking-tight">
              Sistem Pengurusan & Penjanaan Surat Rasmi Sekolah Berasaskan AI
            </h2>
            <p className="mt-1 max-w-3xl text-xs text-slate-300">
              Cipta surat rasmi KPM daripada arahan bahasa Melayu semula jadi dengan pengesahan automatik daripada Buku Manual Pengurusan 2027, mod rujukan tulis tangan lalai, kepala surat logo kiri boleh ubah, serta cetakan & muat turun PDF/DOCX segera.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onCreateNew()}
              className="inline-flex items-center gap-2 bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" />
              Cipta Surat Baharu AI
            </button>
            <button
              type="button"
              onClick={onOpenOfficial2027}
              className="inline-flex items-center gap-2 border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 whitespace-nowrap"
            >
              <FileText className="h-4 w-4 text-amber-400" />
              Surat Lantikan 2027
            </button>
          </div>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: 'Jumlah Surat Dijana',
            value: stats.totalLetters,
            accent: 'text-[#0C1F44] dark:text-white',
            onClick: () => onOpenArchive('SEMUA'),
          },
          {
            label: 'Draf Surat',
            value: stats.draftCount,
            accent: 'text-slate-700 dark:text-slate-200',
            onClick: () => onOpenArchive('DRAFT'),
          },
          {
            label: 'Menunggu Kelulusan',
            value: stats.pendingCount,
            accent: 'text-amber-700 dark:text-amber-400',
            onClick: () => onOpenArchive('PENDING'),
          },
          {
            label: 'Diluluskan & Diterbitkan',
            value: stats.approvedCount + stats.issuedCount,
            accent: 'text-emerald-700 dark:text-emerald-400',
            onClick: () => onOpenArchive('APPROVED'),
          },
          {
            label: 'Arkib Surat',
            value: stats.archivedCount,
            accent: 'text-blue-700 dark:text-blue-400',
            onClick: () => onOpenArchive('ARCHIVED'),
          },
          {
            label: 'Jumlah Cetakan / Templat',
            value: `${stats.totalPrints} / ${stats.templatesCount}`,
            accent: 'text-indigo-700 dark:text-indigo-300',
            onClick: () => onOpenConfig('templates'),
          },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className="border border-slate-200 bg-white p-3.5 text-left transition hover:border-blue-600 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {card.label}
            </div>
            <div className={`mt-1 font-mono-tabular text-2xl font-bold ${card.accent}`}>
              {loading ? '...' : card.value}
            </div>
          </button>
        ))}
      </div>

      {/* 10-Module Quick Access Matrix */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          {
            title: '1. Cipta Surat Baharu',
            desc: 'Penjana AI & pengisian manual berpandu',
            icon: FilePlus2,
            onClick: () => onCreateNew(),
          },
          {
            title: '2. Surat Terkini',
            desc: 'Semak semua surat baharu dikemaskini',
            icon: Clock,
            onClick: () => onOpenArchive('SEMUA'),
          },
          {
            title: '3. Draf Surat',
            desc: `${stats.draftCount} draf sedia disunting & dicetak`,
            icon: Layers,
            onClick: () => onOpenArchive('DRAFT'),
          },
          {
            title: '4. Menunggu Kelulusan',
            desc: `${stats.pendingCount} surat menunggu semakan`,
            icon: CheckCircle2,
            onClick: () => onOpenArchive('PENDING'),
          },
          {
            title: '5. Surat Diluluskan',
            desc: `${stats.approvedCount + stats.issuedCount} surat disahkan pentadbir`,
            icon: Printer,
            onClick: () => onOpenArchive('APPROVED'),
          },
          {
            title: '6. Arkib Surat',
            desc: `${stats.archivedCount} rekod surat rasmi tersimpan`,
            icon: Archive,
            onClick: () => onOpenArchive('ARCHIVED'),
          },
          {
            title: '7. Templat Surat',
            desc: `${stats.templatesCount} templat rasmi 15 kategori`,
            icon: FileSpreadsheet,
            onClick: () => onOpenConfig('templates'),
          },
          {
            title: '8. Tetapan Kepala Surat',
            desc: 'Logo kiri/tengah/dwi, font, jidar & rujukan',
            icon: Settings,
            onClick: () => onOpenConfig('header'),
          },
          {
            title: '9. Pengurusan Penandatangan',
            desc: 'Pengetua, GPK & penandatangan sah',
            icon: UserCheck,
            onClick: () => onOpenConfig('signatories'),
          },
          {
            title: '10. Surat Lantikan 2027',
            desc: 'Format rasmi 4 bidang SMKTH terpelihara',
            icon: BarChart3,
            onClick: onOpenOfficial2027,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              type="button"
              onClick={item.onClick}
              className="flex flex-col justify-between border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#0C1F44] hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70"
            >
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-amber-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Recent Letters & Analytics Split */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Recent Letters */}
        <div className="border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Surat Terkini ({dashboard?.recentLetters.length || 0})
            </h3>
            <button
              type="button"
              onClick={() => onOpenArchive('SEMUA')}
              className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              Lihat Semua Arkib
            </button>
          </div>
          {!dashboard || dashboard.recentLetters.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada surat baharu dicipta dalam Smart Letter Generator 1.0. Klik <strong>Cipta Surat Baharu AI</strong> untuk bermula.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dashboard.recentLetters.map((letter) => (
                <button
                  key={letter.id}
                  type="button"
                  onClick={() => onOpenLetter(letter.id)}
                  className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold text-slate-900 dark:text-white">
                      {letter.subject}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-600 dark:text-slate-300">
                      Kepada: {letter.recipient_display.replace(/\n/g, ' · ')}
                    </div>
                    <div className="mt-1 font-mono-tabular text-[10px] text-slate-500">
                      {letter.category} · {letter.ref_mode === 'AUTO' && letter.reference_number ? letter.reference_number : 'Ruj: Tulis Tangan'} · v{letter.current_version}
                      {letter.printed_count > 0 ? ` · Dicetak ${letter.printed_count}x` : ''}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 border px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${
                      STATUS_BADGE[letter.workflow_status] || STATUS_BADGE.DRAFT
                    }`}
                  >
                    {letter.workflow_status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Analytics & Top Templates */}
        <div className="space-y-4 lg:col-span-5">
          <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:text-slate-300">
              Analitik Kategori Surat
            </div>
            <div className="divide-y divide-slate-100 p-4 text-xs dark:divide-slate-800">
              {!dashboard || dashboard.byCategory.length === 0 ? (
                <p className="text-slate-500">Statistik kategori akan dipaparkan selepas surat pertama dicipta.</p>
              ) : (
                dashboard.byCategory.map((row) => (
                  <div key={row.category} className="flex items-center justify-between py-2">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{row.category}</span>
                    <span className="font-mono-tabular font-bold text-blue-700 dark:text-blue-400">
                      {row.count} surat
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:text-slate-300">
              Templat Rasmi Pantas (Klik untuk Cipta)
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(dashboard?.topTemplates || []).slice(0, 6).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onCreateNew(tpl.category)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate font-semibold text-slate-900 dark:text-white">{tpl.name}</div>
                    <div className="font-mono-tabular text-[10px] text-slate-500">{tpl.category}</div>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] font-bold text-amber-700 dark:text-amber-400">
                    {tpl.usage_count} guna
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
