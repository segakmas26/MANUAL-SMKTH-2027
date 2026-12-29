import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, FileText, Printer, Search } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { ManualCategory, ManualSection } from '../types';
import { ManualPdfViewer } from './ManualPdfViewer';
import { MANUAL_PDF_URL, MANUAL_TOTAL_PAGES, ManualRefLink } from './ManualRefLink';

interface ManualDigitalViewProps {
  initialPagePdf?: number | null;
  initialQuery?: string;
  openPdfDirect?: boolean;
  jumpNonce?: number;
}

export const ManualDigitalView: React.FC<ManualDigitalViewProps> = ({
  initialPagePdf,
  initialQuery = '',
  openPdfDirect = false,
  jumpNonce = 0,
}) => {
  const [viewMode, setViewMode] = useState<'sections' | 'pdf'>(
    openPdfDirect && initialPagePdf ? 'pdf' : 'sections'
  );
  const [pdfPage, setPdfPage] = useState<number>(initialPagePdf && initialPagePdf > 0 ? initialPagePdf : 1);
  const [categories, setCategories] = useState<ManualCategory[]>([]);
  const [sections, setSections] = useState<ManualSection[]>([]);
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({ A: true, B: true });
  const [selectedSection, setSelectedSection] = useState<ManualSection | null>(null);
  const [search, setSearch] = useState(initialQuery);
  const [activeCategory, setActiveCategory] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchManual = async (cat: string, q: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (cat) params.set('category', cat);
      if (q.trim()) params.set('q', q.trim());
      const res = await apiFetch<{ categories: ManualCategory[]; sections: ManualSection[] }>(
        `/api/manual/sections?${params.toString()}`
      );
      setCategories(res.categories);
      setSections(res.sections);

      if (initialPagePdf) {
        const match = res.sections.find((s) => s.page_pdf_start === initialPagePdf);
        if (match) {
          setSelectedSection(match);
          setExpandedCats((prev) => ({ ...prev, [match.category_code]: true }));
          setPdfPage(initialPagePdf);
          return;
        }
      }
      if (res.sections.length > 0 && !selectedSection) {
        setSelectedSection(res.sections[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (openPdfDirect && initialPagePdf && initialPagePdf > 0) {
      const clamped = Math.max(1, Math.min(MANUAL_TOTAL_PAGES, Math.floor(initialPagePdf)));
      setPdfPage(clamped);
      setViewMode('pdf');
    } else if (!openPdfDirect && initialQuery) {
      setSearch(initialQuery);
      setViewMode('sections');
    }
  }, [openPdfDirect, initialPagePdf, initialQuery, jumpNonce]);

  useEffect(() => {
    fetchManual(activeCategory, search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, initialPagePdf]);

  const grouped = categories.map((c) => ({
    ...c,
    items: sections.filter((s) => s.category_code === c.category_code),
  }));

  const toggleCat = (code: string) => {
    setExpandedCats((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  const openPdfAtPage = (page: number) => {
    const clamped = Math.max(1, Math.min(MANUAL_TOTAL_PAGES, Math.floor(page || 1)));
    setPdfPage(clamped);
    setViewMode('pdf');
  };

  return (
    <div className="space-y-4">
      {/* Sub-Menu Navigasi 2. Manual Digital */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('sections')}
            className={`inline-flex items-center gap-2 border px-3.5 py-2 text-xs font-semibold transition ${
              viewMode === 'sections'
                ? 'border-[#0C1F44] bg-[#0C1F44] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Paparan Bahagian A–J
          </button>
          <button
            type="button"
            onClick={() => {
              const target = selectedSection?.page_pdf_start || pdfPage || 1;
              openPdfAtPage(target);
            }}
            className={`inline-flex items-center gap-2 border px-3.5 py-2 text-xs font-semibold transition ${
              viewMode === 'pdf'
                ? 'border-[#0C1F44] bg-[#0C1F44] text-white'
                : 'border-blue-700 bg-blue-50 text-blue-900 hover:bg-blue-100 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-200'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Manual 2027 PDF
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Sumber Rasmi: <span className="font-semibold text-slate-700 dark:text-slate-200">BUKU MANUAL PENGURUSAN 2027 V4.1.pdf</span> ·{' '}
          <span className="font-mono-tabular">{MANUAL_TOTAL_PAGES}</span> halaman
        </div>
      </div>

      {viewMode === 'pdf' ? (
        <ManualPdfViewer
          pdfUrl={MANUAL_PDF_URL}
          initialPage={pdfPage}
          jumpNonce={jumpNonce}
          totalPagesHint={MANUAL_TOTAL_PAGES}
          onPageChange={setPdfPage}
        />
      ) : (
        <>
          {/* Toolbar */}
          <div className="no-print flex flex-col gap-3 border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchManual(activeCategory, search);
              }}
              className="flex flex-1 gap-2"
            >
              <div className="relative flex-1">
                <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari teks verbatim merentas semua 281 halaman manual..."
                  className="w-full border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="bg-[#0C1F44] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
              >
                Cari Manual
              </button>
            </form>

            <div className="flex items-center gap-2">
              <select
                value={activeCategory}
                onChange={(e) => setActiveCategory(e.target.value)}
                className="border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="">Semua Kategori (A–J)</option>
                {categories.map((c) => (
                  <option key={c.category_code} value={c.category_code}>
                    {c.category_title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Bahagian
              </button>
            </div>
          </div>

          {/* Split View */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Category Tree */}
            <aside className="no-print max-h-[70vh] overflow-y-auto border border-slate-200 bg-white lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Struktur Manual (Kategori A–J) · <span className="font-mono-tabular">{sections.length}</span> Paparan
                </h3>
              </div>
              {loading ? (
                <div className="p-4 text-xs text-slate-500">Memuatkan struktur manual...</div>
              ) : grouped.every((g) => g.items.length === 0) ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Tiada bahagian manual sepadan dengan carian anda.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {grouped
                    .filter((g) => g.items.length > 0)
                    .map((grp) => {
                      const isOpen = Boolean(expandedCats[grp.category_code] || search.trim());
                      return (
                        <div key={grp.category_code}>
                          <button
                            type="button"
                            onClick={() => toggleCat(grp.category_code)}
                            className="flex w-full items-center justify-between bg-slate-50/70 px-4 py-2.5 text-left text-xs font-bold text-slate-800 hover:bg-slate-100 dark:bg-slate-800/40 dark:text-slate-100 dark:hover:bg-slate-800"
                          >
                            <span className="flex items-center gap-2">
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 text-blue-700" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                              )}
                              {grp.category_title}
                            </span>
                            <span className="font-mono-tabular text-[11px] font-normal text-slate-500">
                              {grp.items.length}
                            </span>
                          </button>
                          {isOpen && (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                              {grp.items.map((sec) => {
                                const active = selectedSection?.id === sec.id;
                                return (
                                  <button
                                    key={sec.id}
                                    type="button"
                                    onClick={() => setSelectedSection(sec)}
                                    className={`block w-full px-5 py-2 text-left text-xs transition ${
                                      active
                                        ? 'bg-blue-50 font-semibold text-blue-900 dark:bg-blue-950/50 dark:text-blue-300'
                                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/40'
                                    }`}
                                  >
                                    <div className="line-clamp-1">{sec.section_title}</div>
                                    <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-400">
                                      <ManualRefLink
                                        pagePdf={sec.page_pdf_start}
                                        onJumpManualPage={openPdfAtPage}
                                        className="font-mono-tabular text-blue-700 hover:text-blue-900 dark:text-blue-400"
                                      >
                                        MS Bercetak {sec.page_printed_start ?? '-'} · PDF m/s {sec.page_pdf_start}
                                      </ManualRefLink>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </aside>

            {/* Verbatim Content Reader */}
            <article className="print-sheet min-h-[70vh] border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
              {selectedSection ? (
                <div>
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                        {selectedSection.category_title}
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                        {selectedSection.section_title}
                      </h2>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <ManualRefLink
                          pagePdf={selectedSection.page_pdf_start}
                          onJumpManualPage={openPdfAtPage}
                          className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          Halaman Bercetak: {selectedSection.page_printed_start ?? '-'}
                        </ManualRefLink>
                        <span>·</span>
                        <ManualRefLink
                          pagePdf={selectedSection.page_pdf_start}
                          onJumpManualPage={openPdfAtPage}
                          className="font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          Halaman PDF: {selectedSection.page_pdf_start}
                        </ManualRefLink>
                        <span>·</span>
                        <span>Status: {selectedSection.verification_status}</span>
                        <span>·</span>
                        <ManualRefLink
                          pagePdf={selectedSection.page_pdf_start}
                          onJumpManualPage={openPdfAtPage}
                          className="font-medium text-blue-700 hover:text-blue-900 dark:text-blue-400"
                        >
                          Sumber: BUKU MANUAL PENGURUSAN 2027 V4.1.pdf
                        </ManualRefLink>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openPdfAtPage(selectedSection.page_pdf_start)}
                      className="no-print inline-flex items-center gap-1.5 border border-blue-700 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-200"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Buka Halaman Ini di Manual 2027 PDF
                    </button>
                  </div>

                  <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                    {selectedSection.content_verbatim}
                  </pre>
                </div>
              ) : (
                <div className="flex h-64 flex-col items-center justify-center text-center text-slate-500">
                  <BookOpen className="mb-2 h-8 w-8 text-slate-300" />
                  <p className="text-sm font-medium">
                    Pilih bahagian daripada senarai di sebelah kiri untuk membaca kandungan asal manual.
                  </p>
                </div>
              )}
            </article>
          </div>
        </>
      )}
    </div>
  );
};

