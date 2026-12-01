import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearApiVersionCache } from '@/lib/salesforce/client';
import {
  resolveApiHost,
  resolveSalesforceSession,
  selectSessionCookie,
} from '@/lib/salesforce/session';

const VERSIONS_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/services-data-versions.json'), 'utf-8'),
);

describe('resolveApiHost', () => {
  it('maps lightning, sandbox, develop, and setup hosts to my.salesforce.com', () => {
    expect(resolveApiHost('myorg.lightning.force.com')).toEqual({
      ok: true,
      data: 'myorg.my.salesforce.com',
    });
    expect(resolveApiHost('myorg--qa.sandbox.lightning.force.com')).toEqual({
      ok: true,
      data: 'myorg--qa.sandbox.my.salesforce.com',
    });
    expect(resolveApiHost('myorg.develop.lightning.force.com')).toEqual({
      ok: true,
      data: 'myorg.develop.my.salesforce.com',
    });
    expect(resolveApiHost('myorg.my.salesforce-setup.com')).toEqual({
      ok: true,
      data: 'myorg.my.salesforce.com',
    });
    expect(resolveApiHost('myorg.my.salesforce.com')).toEqual({
      ok: true,
      data: 'myorg.my.salesforce.com',
    });
  });

  it('rejects non-Salesforce hosts', () => {
    const result = resolveApiHost('example.com');
    expect(result.ok).toBe(false);
  });
});

describe('selectSessionCookie', () => {
  it('prefers exact domain sid cookie over parent wildcard cookie', () => {
    const sid = selectSessionCookie(
      [
        { name: 'sid', value: 'parent-sid', domain: '.salesforce.com' },
        { name: 'sid', value: 'exact-sid', domain: 'myorg.my.salesforce.com' },
      ],
      'myorg.my.salesforce.com',
    );
    expect(sid).toBe('exact-sid');
  });

  it('returns null when no non-empty sid cookie exists', () => {
    expect(selectSessionCookie([], 'myorg.my.salesforce.com')).toBeNull();
    expect(
      selectSessionCookie(
        [{ name: 'sid', value: '   ', domain: 'myorg.my.salesforce.com' }],
        'myorg.my.salesforce.com',
      ),
    ).toBeNull();
  });
});

describe('resolveSalesforceSession', () => {
  beforeEach(() => {
    clearApiVersionCache();
  });

  it('resolves host, reads sid cookie in memory, and verifies /services/data/', async () => {
    const readCookies = vi
      .fn()
      .mockResolvedValue([
        { name: 'sid', value: 'synthetic-sid-value', domain: 'myorg.my.salesforce.com' },
      ]);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify(VERSIONS_FIXTURE), { status: 200 }));

    const result = await resolveSalesforceSession({
      pageHost: 'myorg.lightning.force.com',
      readCookies,
      fetchFn: fetchMock,
    });

    expect(result).toEqual({
      ok: true,
      data: {
        apiHost: 'myorg.my.salesforce.com',
        sid: 'synthetic-sid-value',
        apiVersion: '63.0',
      },
    });
    expect(readCookies).toHaveBeenCalledWith({
      url: 'https://myorg.my.salesforce.com/',
      name: 'sid',
    });
  });

  it('returns NO_SESSION when user is not logged in', async () => {
    const readCookies = vi.fn().mockResolvedValue([]);
    const fetchMock = vi.fn<typeof fetch>();

    const result = await resolveSalesforceSession({
      pageHost: 'myorg.lightning.force.com',
      readCookies,
      fetchFn: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NO_SESSION');
    }
  });
});
