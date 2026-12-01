import { getLatestApiVersion, type FetchFn } from '@/lib/salesforce/client';
import { isSalesforceHost } from '@/lib/url';
import type { Result } from '@/types';

export interface CookieLike {
  name: string;
  value: string;
  domain: string;
}

export type CookieReader = (details: { url: string; name: string }) => Promise<CookieLike[]>;

export interface SalesforceSession {
  apiHost: string;
  sid: string;
  apiVersion: string;
}

const defaultCookieReader: CookieReader = async (details) => {
  const cookies = await chrome.cookies.getAll(details);
  return cookies.map((cookie) => ({
    name: cookie.name,
    value: cookie.value,
    domain: cookie.domain,
  }));
};

/**
 * Maps a Lightning or Setup Salesforce hostname to its corresponding My Domain API host.
 */
export function resolveApiHost(pageHost: string): Result<string> {
  const host = pageHost.trim().toLowerCase();
  if (!isSalesforceHost(host)) {
    return {
      ok: false,
      error: {
        code: 'HOST_RESOLUTION_FAILED',
        message: 'Current host is not an approved Salesforce domain.',
      },
    };
  }

  if (host.endsWith('.lightning.force.com')) {
    return {
      ok: true,
      data: host.replace(/\.lightning\.force\.com$/, '.my.salesforce.com'),
    };
  }

  if (host.endsWith('.my.salesforce-setup.com')) {
    return {
      ok: true,
      data: host.replace(/\.my\.salesforce-setup\.com$/, '.my.salesforce.com'),
    };
  }

  if (host.endsWith('.salesforce-setup.com')) {
    return {
      ok: true,
      data: host.replace(/\.salesforce-setup\.com$/, '.salesforce.com'),
    };
  }

  if (host.endsWith('.my.salesforce.com') || host.endsWith('.salesforce.com')) {
    return {
      ok: true,
      data: host,
    };
  }

  return {
    ok: false,
    error: {
      code: 'HOST_RESOLUTION_FAILED',
      message: `Unable to derive Salesforce API host from ${host}.`,
    },
  };
}

/**
 * Selects the most specific non-empty `sid` cookie for the target API host.
 * The returned session ID must remain strictly in memory.
 */
export function selectSessionCookie(
  cookies: readonly CookieLike[],
  apiHost: string,
): string | null {
  const normalizedHost = apiHost.toLowerCase();
  const candidates = cookies.filter(
    (cookie) => cookie.name === 'sid' && cookie.value.trim().length > 0,
  );

  if (candidates.length === 0) {
    return null;
  }

  const exactMatch = candidates.find(
    (cookie) => cookie.domain.toLowerCase().replace(/^\./, '') === normalizedHost,
  );
  if (exactMatch !== undefined) {
    return exactMatch.value;
  }

  candidates.sort((a, b) => b.domain.length - a.domain.length);
  return candidates[0]?.value ?? null;
}

/**
 * Resolves the API host, reads the `sid` cookie in memory, and verifies `/services/data/`.
 */
export async function resolveSalesforceSession(params: {
  pageHost: string;
  readCookies?: CookieReader;
  fetchFn?: FetchFn;
}): Promise<Result<SalesforceSession>> {
  const { pageHost, readCookies = defaultCookieReader, fetchFn = fetch } = params;

  const hostResult = resolveApiHost(pageHost);
  if (!hostResult.ok) {
    return hostResult;
  }
  const apiHost = hostResult.data;

  let cookies: CookieLike[];
  try {
    cookies = await readCookies({ url: `https://${apiHost}/`, name: 'sid' });
  } catch {
    return {
      ok: false,
      error: {
        code: 'NO_SESSION',
        message: 'Unable to read Salesforce session cookies for this org.',
      },
    };
  }

  const sid = selectSessionCookie(cookies, apiHost);
  if (sid === null) {
    return {
      ok: false,
      error: {
        code: 'NO_SESSION',
        message: 'Not logged in to this Salesforce org (missing session cookie).',
      },
    };
  }

  const versionResult = await getLatestApiVersion({
    apiHost,
    sid,
    fetchFn,
  });

  if (!versionResult.ok) {
    return versionResult;
  }

  return {
    ok: true,
    data: {
      apiHost,
      sid,
      apiVersion: versionResult.data,
    },
  };
}
