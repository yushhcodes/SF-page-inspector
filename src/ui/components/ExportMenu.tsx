import { useEffect, useRef, useState } from 'preact/hooks';
import { DownloadIcon } from '@/ui/components/Icons';
import { buildPageAnatomyReport, formatReportAsJson, formatReportAsMarkdown } from '@/lib/export';
import type { PageContext, ScanResult } from '@/types';

interface ExportMenuProps {
  pageContext: PageContext | null;
  scanResult: ScanResult | null;
  disabled: boolean;
}

function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(objectUrl);
}

function buildFilenameBase(pageContext: PageContext | null): string {
  const target = pageContext?.objectApiName ?? pageContext?.pageType ?? 'lightning-page';
  const safeTarget = target.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
  return `sf-page-inspector-${safeTarget}`;
}

export function ExportMenu({ pageContext, scanResult, disabled }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent): void => {
      const target = event.composedPath()[0];
      if (
        containerRef.current !== null &&
        target instanceof Node &&
        !containerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleExport = (format: 'json' | 'markdown'): void => {
    const report = buildPageAnatomyReport({ pageContext, scanResult });
    const base = buildFilenameBase(pageContext);

    if (format === 'json') {
      triggerFileDownload(`${base}.json`, formatReportAsJson(report), 'application/json');
    } else {
      triggerFileDownload(`${base}.md`, formatReportAsMarkdown(report), 'text/markdown');
    }
    setOpen(false);
  };

  return (
    <div class="sfpi-export-wrap" ref={containerRef}>
      <button
        type="button"
        class={`sfpi-icon-btn${open ? ' active' : ''}`}
        disabled={disabled}
        aria-label="Export page report"
        aria-expanded={open}
        aria-haspopup="menu"
        title="Export page report (JSON / Markdown)"
        onClick={() => {
          setOpen((prev) => !prev);
        }}
      >
        <DownloadIcon />
      </button>

      {open && (
        <div class="sfpi-popover" role="menu" aria-label="Export format">
          <button
            type="button"
            class="sfpi-popover-item"
            role="menuitem"
            onClick={() => {
              handleExport('json');
            }}
          >
            <span>Export JSON</span>
            <span class="sfpi-popover-ext">.json</span>
          </button>
          <button
            type="button"
            class="sfpi-popover-item"
            role="menuitem"
            onClick={() => {
              handleExport('markdown');
            }}
          >
            <span>Export Markdown</span>
            <span class="sfpi-popover-ext">.md</span>
          </button>
        </div>
      )}
    </div>
  );
}
