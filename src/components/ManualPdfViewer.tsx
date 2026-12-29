import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Maximize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface ManualPdfViewerProps {
  pdfUrl: string;
  initialPage?: number;
  jumpNonce?: number;
  totalPagesHint?: number;
  onPageChange?: (page: number) => void;
}

const QUICK_BOOKMARKS: Array<{ label: string; page: number }> = [
  { label: 'Kulit Hadapan (m/s 1)', page: 1 },
  { label: 'Isi Kandungan & Kata Aluan (m/s 4)', page: 4 },
  { label: 'Cuti Am & Kalendar Akademik (m/s 20)', page: 20 },
  { label: 'Senarai 51 Guru Rasmi (m/s 25)', page: 25 },
  { label: 'Senarai 11 Staf AKP (m/s 27)', page: 27 },
  { label: 'Carta Organisasi Induk (m/s 29)', page: 29 },
  { label: 'Carta Organisasi Kurikulum (m/s 30)', page: 30 },
  { label: 'Pengurusan Organisasi Standard 2.0 (m/s 35)', page: 35 },
  { label: 'Pengurusan Kurikulum Standard 3.1 (m/s 74)', page: 74 },
  { label: 'Pengurusan Kokurikulum Standard 3.2 (m/s 137)', page: 137 },
  { label: 'Pengurusan Hal Ehwal Murid Standard 3.3 (m/s 202)', page: 202 },
  { label: 'Program Pendidikan Khas Integrasi PPKI (m/s 244)', page: 244 },
  { label: 'Takwim Persekolahan 2027 (m/s 252)', page: 252 },
  { label: 'Lampiran E (m/s 279)', page: 279 },
];

export const ManualPdfViewer: React.FC<ManualPdfViewerProps> = ({
  pdfUrl,
  initialPage = 1,
  jumpNonce = 0,
  totalPagesHint = 281,
  onPageChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);

  const [numPages, setNumPages] = useState<number>(totalPagesHint);
  const [currentPage, setCurrentPage] = useState<number>(Math.max(1, initialPage));
  const [pageInput, setPageInput] = useState<string>(String(Math.max(1, initialPage)));
  const [fitWidth, setFitWidth] = useState<boolean>(true);
  const [manualScale, setManualScale] = useState<number>(1.25);
  const [computedScalePct, setComputedScalePct] = useState<number>(100);
  const [docLoading, setDocLoading] = useState<boolean>(true);
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [pageRendering, setPageRendering] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  // Sync external initialPage / jumpNonce changes
  useEffect(() => {
    const safePage = Math.max(1, Math.min(numPages || totalPagesHint, Math.floor(initialPage || 1)));
    setCurrentPage(safePage);
    setPageInput(String(safePage));
  }, [initialPage, jumpNonce, numPages, totalPagesHint]);

  // Load PDF document once per URL / retry
  useEffect(() => {
    let cancelled = false;
    setDocLoading(true);
    setErrorMsg(null);
    setLoadProgress(0);

    const loadingTask = pdfjsLib.getDocument({
      url: pdfUrl,
      rangeChunkSize: 65536 * 4,
    });

    loadingTask.onProgress = (progress: { loaded: number; total: number }) => {
      if (cancelled) return;
      if (progress.total > 0) {
        setLoadProgress(Math.min(100, Math.round((progress.loaded / progress.total) * 100)));
      }
    };

    loadingTask.promise
      .then((doc) => {
        if (cancelled) {
          void doc.destroy();
          return;
        }
        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setCurrentPage((prev) => {
          const clamped = Math.max(1, Math.min(doc.numPages, prev));
          setPageInput(String(clamped));
          return clamped;
        });
        setDocLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setDocLoading(false);
        setErrorMsg(
          err instanceof Error
            ? `Gagal memuatkan paparan PDF dalam talian: ${err.message}`
            : 'Gagal memuatkan dokumen PDF Manual 2027.'
        );
      });

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
      void loadingTask.destroy().catch(() => {});
      if (pdfDocRef.current) {
        void pdfDocRef.current.destroy().catch(() => {});
        pdfDocRef.current = null;
      }
    };
  }, [pdfUrl, reloadNonce]);

  const renderCurrentPage = useCallback(async () => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!doc || !canvas || docLoading) return;

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore
      }
      renderTaskRef.current = null;
    }

    setPageRendering(true);
    try {
      const page = await doc.getPage(currentPage);
      const baseViewport = page.getViewport({ scale: 1 });
      const availableWidth = Math.max(320, (container?.clientWidth || 860) - 48);
      const targetScale = fitWidth
        ? Math.max(0.5, Math.min(2.2, availableWidth / baseViewport.width))
        : manualScale;

      setComputedScalePct(Math.round(targetScale * 100));

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const renderViewport = page.getViewport({ scale: targetScale * dpr });
      const cssViewport = page.getViewport({ scale: targetScale });

      canvas.width = Math.floor(renderViewport.width);
      canvas.height = Math.floor(renderViewport.height);
      canvas.style.width = `${Math.floor(cssViewport.width)}px`;
      canvas.style.height = `${Math.floor(cssViewport.height)}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setPageRendering(false);
        return;
      }

      const task = page.render({
        canvas,
        canvasContext: ctx,
        viewport: renderViewport,
      });
      renderTaskRef.current = task;
      await task.promise;
      if (renderTaskRef.current === task) {
        renderTaskRef.current = null;
      }
      setPageRendering(false);
      onPageChange?.(currentPage);
      if (container) {
        container.scrollTo({ top: 0 });
      }
    } catch (err: unknown) {
      const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: string }).name) : '';
      if (name === 'RenderingCancelledException') {
        return;
      }
      setPageRendering(false);
      setErrorMsg('Ralat memaparkan muka surat PDF. Sila cuba muat semula paparan.');
    }
  }, [currentPage, docLoading, fitWidth, manualScale, onPageChange]);

  useEffect(() => {
    void renderCurrentPage();
  }, [renderCurrentPage]);

  // Re-render on window resize when fitWidth is enabled
  useEffect(() => {
    if (!fitWidth) return;
    let timer: number | null = null;
    const onResize = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void renderCurrentPage();
      }, 150);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (timer) window.clearTimeout(timer);
    };
  }, [fitWidth, renderCurrentPage]);

  const goToPage = useCallback(
    (target: number) => {
      const clamped = Math.max(1, Math.min(numPages, Math.floor(target || 1)));
      setCurrentPage(clamped);
      setPageInput(String(clamped));
    },
    [numPages]
  );

  // Keyboard arrow navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPage(currentPage - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToPage(currentPage + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPage, goToPage]);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    if (!Number.isNaN(parsed)) {
      goToPage(parsed);
    }
  };

  const handleZoomOut = () => {
    const base = fitWidth ? computedScalePct / 100 : manualScale;
    setFitWidth(false);
    setManualScale(Math.max(0.5, Math.round((base - 0.15) * 100) / 100));
  };

  const handleZoomIn = () => {
    const base = fitWidth ? computedScalePct / 100 : manualScale;
    setFitWidth(false);
    setManualScale(Math.min(2.5, Math.round((base + 0.15) * 100) / 100));
  };

  return (
    <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Manual 2027 PDF (V4.1)
          </span>
          <span className="text-slate-300 dark:text-slate-600">|</span>

          {/* Page Navigation */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1 || docLoading}
              className="border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              title="Halaman Sebelum"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <form onSubmit={handleJumpSubmit} className="flex items-center gap-1">
              <label htmlFor="manual-pdf-page-input" className="text-xs text-slate-600 dark:text-slate-300">
                M/S
              </label>
              <input
                id="manual-pdf-page-input"
                type="number"
                min={1}
                max={numPages}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                className="w-16 border border-slate-300 bg-white px-2 py-1 text-center font-mono-tabular text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <span className="font-mono-tabular text-xs text-slate-500">/ {numPages}</span>
              <button
                type="submit"
                disabled={docLoading}
                className="bg-[#0C1F44] px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                Pergi
              </button>
            </form>
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= numPages || docLoading}
              className="border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              title="Halaman Seterusnya"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Quick Jump */}
          <select
            aria-label="Lompat Pantas Bahagian Manual"
            value=""
            onChange={(e) => {
              const p = Number.parseInt(e.target.value, 10);
              if (!Number.isNaN(p)) goToPage(p);
            }}
            className="border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">Lompat Pantas Bab...</option>
            {QUICK_BOOKMARKS.map((bm) => (
              <option key={bm.page} value={bm.page}>
                {bm.label}
              </option>
            ))}
          </select>

          {/* Zoom Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={docLoading}
              className="border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              title="Kecilkan Paparan"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-12 text-center font-mono-tabular text-xs text-slate-700 dark:text-slate-200">
              {computedScalePct}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={docLoading}
              className="border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              title="Besarkan Paparan"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setFitWidth(true)}
              disabled={docLoading}
              className={`inline-flex items-center gap-1 border px-2 py-1 text-xs font-medium ${
                fitWidth
                  ? 'border-[#0C1F44] bg-[#0C1F44] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
              title="Muat Lebar Skrin"
            >
              <Maximize2 className="h-3 w-3" />
              Muat Lebar
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`${pdfUrl}#page=${currentPage}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Buka Tab Penuh
          </a>
          <a
            href={pdfUrl}
            download="BUKU_MANUAL_PENGURUSAN_2027_V4.1.pdf"
            className="inline-flex items-center gap-1.5 bg-[#0C1F44] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Download className="h-3.5 w-3.5" />
            Muat Turun PDF
          </a>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        ref={containerRef}
        className="relative flex min-h-[72vh] max-h-[78vh] w-full flex-col items-center overflow-auto bg-slate-200 p-4 dark:bg-slate-950"
      >
        {errorMsg ? (
          <div className="my-auto flex max-w-md flex-col items-center gap-3 border border-rose-200 bg-white p-6 text-center dark:border-rose-900 dark:bg-slate-900">
            <AlertCircle className="h-8 w-8 text-rose-600" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{errorMsg}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 bg-[#0C1F44] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Cuba Muat Semula
              </button>
              <a
                href={pdfUrl}
                download="BUKU_MANUAL_PENGURUSAN_2027_V4.1.pdf"
                className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Muat Turun PDF
              </a>
            </div>
          </div>
        ) : docLoading ? (
          <div className="my-auto flex flex-col items-center gap-3 bg-white px-8 py-6 text-center shadow-sm dark:bg-slate-900">
            <Loader2 className="h-7 w-7 animate-spin text-[#0C1F44] dark:text-blue-400" />
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Memuatkan Buku Manual Pengurusan 2027 V4.1...
            </div>
            <div className="w-56 overflow-hidden bg-slate-200 dark:bg-slate-800">
              <div
                className="h-1.5 bg-[#0C1F44] transition-all duration-150 dark:bg-blue-500"
                style={{ width: `${Math.max(8, loadProgress)}%` }}
              />
            </div>
            <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {loadProgress > 0 ? `${loadProgress}% dimuatkan` : 'Menghubungkan dokumen PDF (281 halaman)...'}
            </p>
          </div>
        ) : (
          <div className="relative inline-block bg-white shadow-md">
            {pageRendering && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60 dark:bg-slate-900/60">
                <Loader2 className="h-6 w-6 animate-spin text-[#0C1F44] dark:text-blue-400" />
              </div>
            )}
            <canvas ref={canvasRef} className="block max-w-none bg-white" />
          </div>
        )}
      </div>

      {/* Bottom Bar */}
      {!docLoading && !errorMsg && (
        <div className="no-print flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
          <span>
            Paparan Halaman PDF <strong className="font-mono-tabular">{currentPage}</strong> daripada{' '}
            <strong className="font-mono-tabular">{numPages}</strong> (Gunakan kekunci ← / → untuk tukar halaman)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Sebelum
            </button>
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= numPages}
              className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Seterusnya
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
