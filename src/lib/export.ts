import { getCategoryLabel, groupComponents } from '@/lib/dom/categorize';
import type {
  FlexiPageInfo,
  LightningPageType,
  PageContext,
  RecordTypeSummary,
  ScanResult,
} from '@/types';

export interface ExportedComponentEntry {
  displayName: string;
  rawTag: string;
  namespace: string;
  category: string;
  count: number;
  inShadowDom: boolean;
}

export interface PageAnatomyReport {
  exportedAt: string;
  orgHost: string | null;
  pageType: LightningPageType;
  objectApiName: string | null;
  recordId: string | null;
  recordType: RecordTypeSummary | null;
  layoutId: string | null;
  layoutName: string | null;
  flexiPage: FlexiPageInfo;
  totalComponentInstances: number;
  uniqueComponents: number;
  components: ExportedComponentEntry[];
}

function resolveHostFallback(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Builds a metadata-only anatomy report (no session tokens, cookies, or record field values).
 */
export function buildPageAnatomyReport(params: {
  pageContext: PageContext | null;
  scanResult: ScanResult | null;
  exportedAt?: string;
}): PageAnatomyReport {
  const { pageContext, scanResult, exportedAt = new Date().toISOString() } = params;
  const rawComponents = scanResult?.components ?? [];
  const grouped = groupComponents(rawComponents);

  const components: ExportedComponentEntry[] = grouped.map((group) => ({
    displayName: group.displayName,
    rawTag: group.rawTag,
    namespace: group.namespace,
    category: getCategoryLabel(group.category),
    count: group.count,
    inShadowDom: group.inShadowDom,
  }));

  return {
    exportedAt,
    orgHost:
      pageContext?.orgHost ?? (scanResult !== null ? resolveHostFallback(scanResult.url) : null),
    pageType: pageContext?.pageType ?? 'unknown',
    objectApiName: pageContext?.objectApiName ?? null,
    recordId: pageContext?.recordId ?? null,
    recordType: pageContext?.recordType ?? null,
    layoutId: pageContext?.layoutId ?? null,
    layoutName: pageContext?.layoutName ?? null,
    flexiPage: pageContext?.flexiPage ?? {
      status: 'unknown',
      name: null,
      candidates: [],
    },
    totalComponentInstances: rawComponents.length,
    uniqueComponents: grouped.length,
    components,
  };
}

/**
 * Serializes the page anatomy report as formatted JSON.
 */
export function formatReportAsJson(report: PageAnatomyReport): string {
  return JSON.stringify(report, null, 2);
}

/**
 * Formats the page anatomy report as human-readable Markdown.
 */
export function formatReportAsMarkdown(report: PageAnatomyReport): string {
  const flexiPageLine =
    report.flexiPage.status === 'resolved' && report.flexiPage.name !== null
      ? report.flexiPage.name
      : report.flexiPage.status === 'candidates' && report.flexiPage.candidates.length > 0
        ? `Candidates (unconfirmed): ${report.flexiPage.candidates
            .map((c) => `${c.masterLabel} (${c.developerName})`)
            .join(', ')}`
        : (report.flexiPage.note ?? 'Not determined');

  const recordTypeLabel =
    report.recordType !== null
      ? `${report.recordType.name}${report.recordType.developerName !== null ? ` (${report.recordType.developerName})` : ''} [${report.recordType.id}]`
      : '—';

  const layoutLabel =
    report.layoutName !== null
      ? `${report.layoutName}${report.layoutId !== null ? ` [${report.layoutId}]` : ''}`
      : (report.layoutId ?? '—');

  const lines: string[] = [
    '# SF Page Inspector Report',
    '',
    `- **Exported At:** ${report.exportedAt}`,
    `- **Org Host:** ${report.orgHost ?? '—'}`,
    `- **Page Type:** ${report.pageType}`,
    `- **Object API Name:** ${report.objectApiName ?? '—'}`,
    `- **Record ID:** ${report.recordId ?? '—'}`,
    `- **Record Type:** ${recordTypeLabel}`,
    `- **Page Layout:** ${layoutLabel}`,
    `- **Lightning Record Page (FlexiPage):** ${flexiPageLine}`,
    `- **Components:** ${String(report.uniqueComponents)} unique (${String(report.totalComponentInstances)} total instances)`,
    '',
    '## Components',
    '',
    '| Component | Tag | Category | Count | Shadow DOM |',
    '| --- | --- | --- | ---: | --- |',
  ];

  for (const comp of report.components) {
    lines.push(
      `| \`${comp.displayName}\` | \`<${comp.rawTag}>\` | ${comp.category} | ${String(comp.count)} | ${comp.inShadowDom ? 'Yes' : 'No'} |`,
    );
  }

  return `${lines.join('\n')}\n`;
}
