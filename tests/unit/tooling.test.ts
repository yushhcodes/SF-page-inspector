import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fetchLayoutName, parseToolingLayoutResponse } from '@/lib/salesforce/tooling';

const LAYOUT_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/tooling-layout.json'), 'utf-8'),
);

describe('parseToolingLayoutResponse', () => {
  it('parses Id and Name from sanitized Tooling API Layout fixture', () => {
    expect(parseToolingLayoutResponse(LAYOUT_FIXTURE)).toEqual({
      ok: true,
      data: {
        id: '00h000000000001AAA',
        name: 'Account-Enterprise Account Layout',
      },
    });
  });

  it('returns NOT_FOUND when Tooling API returns zero layout records', () => {
    const result = parseToolingLayoutResponse({ size: 0, done: true, records: [] });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NOT_FOUND');
    }
  });

  it('rejects malformed Tooling API payloads', () => {
    expect(parseToolingLayoutResponse({}).ok).toBe(false);
    expect(parseToolingLayoutResponse({ records: [{ Id: '00h000000000001AAA' }] }).ok).toBe(false);
  });
});

describe('fetchLayoutName', () => {
  it('queries Tooling API Layout with GET and validates layoutId', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify(LAYOUT_FIXTURE), { status: 200 }));

    const result = await fetchLayoutName({
      apiHost: 'myorg.my.salesforce.com',
      sid: 'synthetic-sid',
      apiVersion: '63.0',
      layoutId: '00h000000000001AAA',
      fetchFn: fetchMock,
    });

    expect(result).toEqual({
      ok: true,
      data: {
        id: '00h000000000001AAA',
        name: 'Account-Enterprise Account Layout',
      },
    });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toContain('/services/data/v63.0/tooling/query?q=');
    expect(url).toContain('00h000000000001AAA');
    expect(init?.method).toBe('GET');
  });

  it('rejects invalid Salesforce Layout IDs before issuing any request', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const result = await fetchLayoutName({
      apiHost: 'myorg.my.salesforce.com',
      sid: 'synthetic-sid',
      apiVersion: '63.0',
      layoutId: "invalid' OR '1'='1",
      fetchFn: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
  });
});
