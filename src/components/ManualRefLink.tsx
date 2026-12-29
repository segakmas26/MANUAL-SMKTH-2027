import React from 'react';
import { BookOpen } from 'lucide-react';

export const MANUAL_PDF_URL = '/assets/aistudio/BUKU_MANUAL_PENGURUSAN_2027_V4.1_735020f2.pdf';
export const MANUAL_TOTAL_PAGES = 281;

export function clampManualPage(pagePdf: number): number {
  if (!Number.isFinite(pagePdf)) return 1;
  return Math.max(1, Math.min(MANUAL_TOTAL_PAGES, Math.floor(pagePdf)));
}

export function getManualPdfHref(pagePdf: number): string {
  return `${MANUAL_PDF_URL}#page=${clampManualPage(pagePdf)}`;
}

interface ManualRefLinkProps {
  pagePdf: number | null | undefined;
  onJumpManualPage?: (pagePdf: number) => void;
  children: React.ReactNode;
  className?: string;
  title?: string;
  showIcon?: boolean;
  onBeforeJump?: () => void;
}

/**
 * Accessible hyperlink for every manual reference.
 * - Left click jumps straight to the in-app Manual 2027 PDF (V4.1) viewer at the exact page.
 * - Middle click / Ctrl-click / right-click opens the exact PDF page in a new tab.
 */
export const ManualRefLink: React.FC<ManualRefLinkProps> = ({
  pagePdf,
  onJumpManualPage,
  children,
  className = '',
  title,
  showIcon = false,
  onBeforeJump,
}) => {
  if (!pagePdf || !Number.isFinite(pagePdf) || pagePdf < 1) {
    return <span className={className}>{children}</span>;
  }

  const safePage = clampManualPage(pagePdf);
  const href = getManualPdfHref(safePage);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation();
    // Allow browser native open-in-new-tab for modifier / middle clicks
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (onJumpManualPage) {
      e.preventDefault();
      onBeforeJump?.();
      onJumpManualPage(safePage);
    }
  };

  return (
    <a
      href={href}
      target={onJumpManualPage ? undefined : '_blank'}
      rel={onJumpManualPage ? undefined : 'noopener noreferrer'}
      onClick={handleClick}
      title={title || `Buka Manual 2027 PDF halaman ${safePage}`}
      className={`inline-flex items-center gap-1 underline decoration-blue-400/80 underline-offset-2 transition hover:decoration-current ${
        className || 'font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300'
      }`}
    >
      {showIcon && <BookOpen className="h-3 w-3 shrink-0" />}
      {children}
    </a>
  );
};

// Matches explicit PDF page references inside prose / formatted citations:
// e.g. "PDF m/s 25", "PDF p.167", "Halaman PDF: 25", "PDF: 25", "PDF 25"
// Also handles ranges like "PDF m/s 25–27" by linking the starting page.
const PDF_REF_PATTERN =
  /((?:Halaman\s+PDF\s*:?\s*|PDF\s+(?:m\/s\.?|ms\.?|p\.?|halaman)?\s*:?\s*)(\d{1,3})(?:\s*[–-]\s*\d{1,3})?)/gi;

export function renderTextWithPdfLinks(
  text: string,
  onJumpManualPage?: (pagePdf: number) => void,
  linkClassName?: string
): React.ReactNode {
  if (!text) return text;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  PDF_REF_PATTERN.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = PDF_REF_PATTERN.exec(text)) !== null) {
    const fullMatch = match[1];
    const pageNum = Number.parseInt(match[2], 10);
    const start = match.index;

    if (pageNum < 1 || pageNum > MANUAL_TOTAL_PAGES) {
      continue;
    }

    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start));
    }

    parts.push(
      <ManualRefLink
        key={`pdf-ref-${start}-${pageNum}`}
        pagePdf={pageNum}
        onJumpManualPage={onJumpManualPage}
        className={
          linkClassName ||
          'font-mono-tabular font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300'
        }
      >
        {fullMatch}
      </ManualRefLink>
    );

    lastIndex = start + fullMatch.length;
  }

  if (lastIndex === 0) return text;
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}
