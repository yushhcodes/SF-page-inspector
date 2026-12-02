import { describe, expect, it } from 'vitest';
import { buildPageAnatomyReport, formatReportAsJson, formatReportAsMarkdown } from '@/lib/export';
import type { PageContext, ScanResult } from '@/types';

describe('export formatters', () => {
  const pageContext: PageContext = {
    tabUrl:
      'https://myorg.lightning.force.com/lightning/r/Account/001000000000001AAA/view?secret=1',
    orgHost: 'myorg.lightning.force.com',
    apiHost: 'myorg.my.salesforce.com',
    apiVersion: '63.0',
    pageType: 'record',
    objectApiName: 'Account',
    recordId: '001000000000001AAA',
    recordType: {
      id: '012000000000001AAA',
      name: 'Enterprise Account',
      developerName: 'Enterprise_Account',
      isMaster: false,
    },
    layoutId: '00h000000000001AAA',
    layoutName: 'Account-Enterprise Account Layout',
    flexiPage: {
      status: 'candidates',
      name: null,
      candidates: [
        {
          id: '0M0000000000001AAA',
          developerName: 'Account_Record_Page',
          masterLabel: 'Account Record Page',
        },
      ],
    },
  };

  const scanResult: ScanResult = {
    url: pageContext.tabUrl,
    scannedAt: 1_700_000_000_000,
    truncated: false,
    components: [
      {
        id: 'comp-0',
        rawTag: 'c-account-banner',
        namespace: 'c',
        name: 'accountBanner',
        displayName: 'accountBanner',
        category: 'custom_lwc',
        kind: 'lwc',
        depth: 2,
        inShadowDom: true,
      },
      {
        id: 'comp-1',
        rawTag: 'c-account-banner',
        namespace: 'c',
        name: 'accountBanner',
        displayName: 'accountBanner',
        category: 'custom_lwc',
        kind: 'lwc',
        depth: 3,
        inShadowDom: true,
      },
    ],
  };

  it('builds a metadata-only JSON report without tabUrl query params or session data', () => {
    const report = buildPageAnatomyReport({
      pageContext,
      scanResult,
      exportedAt: '2026-12-02T00:00:00.000Z',
    });

    const json = formatReportAsJson(report);
    expect(json).toContain('Account-Enterprise Account Layout');
    expect(json).toContain('"count": 2');
    expect(json).not.toContain('secret=1');
    expect(json).not.toContain('sid');
  });

  it('formats Markdown table with page metadata and grouped components', () => {
    const report = buildPageAnatomyReport({
      pageContext,
      scanResult,
      exportedAt: '2026-12-02T00:00:00.000Z',
    });

    const md = formatReportAsMarkdown(report);
    expect(md).toContain('# SF Page Inspector Report');
    expect(md).toContain('**Object API Name:** Account');
    expect(md).toContain('**Page Layout:** Account-Enterprise Account Layout');
    expect(md).toContain('Candidates (unconfirmed): Account Record Page (Account_Record_Page)');
    expect(md).toContain('| `accountBanner` | `<c-account-banner>` | Custom LWC | 2 | Yes |');
  });
});
