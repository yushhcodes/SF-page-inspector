import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearApiVersionCache,
  formatErrorGuidance,
  getLatestApiVersion,
  parseLatestApiVersion,
  salesforceGetJson,
} from '@/lib/salesforce/client';

const VERSIONS_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/services-data-versions.json'), 'utf-8'),
);

describe('parseLatestApiVersion', () => {
  it('picks the highest version from /services/data/ fixture', () => {
    expect(parseLatestApiVersion(VERSIONS_FIXTURE)).toEqual({
      ok: true,
      data: '63.0',
    });
  });

  it('rejects non-array, empty, or below-baseline version responses with API_VERSION_MISMATCH', () => {
    expect(parseLatestApiVersion({}).ok).toBe(false);
    const empty = parseLatestApiVersion([]);
    expect(empty.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.error.code).toBe('API_VERSION_MISMATCH');
    }

    const tooOld = parseLatestApiVersion([{ version: '39.0', url: '/services/data/v39.0' }]);
    expect(tooOld.ok).toBe(false);
    if (!tooOld.ok) {
      expect(tooOld.error.code).toBe('API_VERSION_MISMATCH');
    }
  });

  it('formats user-readable guidance for error codes', () => {
    expect(formatErrorGuidance({ code: 'NO_SESSION', message: 'raw' })).toContain('Not logged in');
    expect(formatErrorGuidance({ code: 'UNAUTHORIZED', status: 401, message: 'raw' })).toContain(
      '401',
    );
    expect(formatErrorGuidance({ code: 'FORBIDDEN', status: 403, message: 'raw' })).toContain(
      '403',
    );
    expect(formatErrorGuidance({ code: 'NOT_FOUND', status: 404, message: 'raw' })).toContain(
      '404',
    );
    expect(formatErrorGuidance({ code: 'NOT_SALESFORCE_TAB', message: 'raw' })).toContain(
      'Salesforce Lightning',
    );
  });
});

describe('salesforceGetJson', () => {
  beforeEach(() => {
    clearApiVersionCache();
  });

  it('issues GET requests only with Bearer sid to approved Salesforce hosts', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(VERSIONS_FIXTURE), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const result = await getLatestApiVersion({
      apiHost: 'myorg.my.salesforce.com',
      sid: 'synthetic-session-token',
      fetchFn: fetchMock,
    });

    expect(result).toEqual({ ok: true, data: '63.0' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://myorg.my.salesforce.com/services/data/');
    expect(init?.method).toBe('GET');
  });

  it('refuses unapproved hosts before sending any network request', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const result = await salesforceGetJson({
      apiHost: 'attacker.example.com',
      sid: 'synthetic-session-token',
      path: '/services/data/',
      fetchFn: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('HOST_RESOLUTION_FAILED');
    }
  });

  it('maps 401, 403, 404, and network errors without leaking sid', async () => {
    const secretSid = 'DO_NOT_LEAK_SID_VALUE';

    for (const [status, expectedCode] of [
      [401, 'UNAUTHORIZED'],
      [403, 'FORBIDDEN'],
      [404, 'NOT_FOUND'],
    ] as const) {
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response('', { status }));
      const result = await salesforceGetJson({
        apiHost: 'myorg.my.salesforce.com',
        sid: secretSid,
        path: '/services/data/v63.0/ui-api/record-ui/001000000000001AAA',
        fetchFn: fetchMock,
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe(expectedCode);
        expect(result.error.status).toBe(status);
        expect(JSON.stringify(result.error)).not.toContain(secretSid);
      }
    }

    const networkFail = vi.fn<typeof fetch>().mockRejectedValue(new Error('ECONNREFUSED'));
    const networkResult = await salesforceGetJson({
      apiHost: 'myorg.my.salesforce.com',
      sid: secretSid,
      path: '/services/data/',
      fetchFn: networkFail,
    });
    expect(networkResult.ok).toBe(false);
    if (!networkResult.ok) {
      expect(networkResult.error.code).toBe('NETWORK_ERROR');
      expect(JSON.stringify(networkResult.error)).not.toContain(secretSid);
    }
  });
});
