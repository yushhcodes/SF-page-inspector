import { buildPageAnatomyReport, formatReportAsJson, formatReportAsMarkdown } from '@/lib/export';
import type { PageContext, ScanResult } from '@/types';

interface ExportButtonProps {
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

export function ExportButton({ pageContext, scanResult, disabled }: ExportButtonProps) {
  const handleExport = (format: 'json' | 'markdown'): void => {
    const report = buildPageAnatomyReport({ pageContext, scanResult });
    const base = buildFilenameBase(pageContext);

    if (format === 'json') {
      triggerFileDownload(`${base}.json`, formatReportAsJson(report), 'application/json');
    } else {
      triggerFileDownload(`${base}.md`, formatReportAsMarkdown(report), 'text/markdown');
    }
  };

  return (
    <div class="export-actions" role="group" aria-label="Export page report">
      <button
        type="button"
        class="btn btn-secondary"
        disabled={disabled}
        onClick={() => {
          handleExport('json');
        }}
        title="Export metadata report as JSON"
      >
        Export JSON
      </button>
      <button
        type="button"
        class="btn btn-secondary"
        disabled={disabled}
        onClick={() => {
          handleExport('markdown');
        }}
        title="Export metadata report as Markdown"
      >
        Export MD
      </button>
    </div>
  );
}
