import { isSalesforceHost } from '@/lib/url';
import type { AppError, Result } from '@/types';

export type FetchFn = typeof fetch;

interface VersionEntry {
  version: string;
}

const VERSION_PATTERN = /^\d+\.\d+$/;
const MIN_SUPPORTED_API_VERSION = 41.0;
const versionCache = new Map<string, string>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isVersionEntry(value: unknown): value is VersionEntry {
  return (
    isRecord(value) && typeof value.version === 'string' && VERSION_PATTERN.test(value.version)
  );
}

export function mapHttpStatusToError(status: number, contextLabel: string): AppError {
  switch (status) {
    case 401:
      return {
        code: 'UNAUTHORIZED',
        status,
        message: 'Salesforce session expired or unauthorized. Refresh the Lightning tab and retry.',
      };
    case 403:
      return {
        code: 'FORBIDDEN',
        status,
        message: `Insufficient Salesforce permissions while accessing ${contextLabel}.`,
      };
    case 404:
      return {
        code: 'NOT_FOUND',
        status,
        message: `Requested Salesforce resource was not found (${contextLabel}).`,
      };
    default:
      return {
        code: 'UNEXPECTED_ERROR',
        status,
        message: `Salesforce API returned HTTP ${String(status)} for ${contextLabel}.`,
      };
  }
}

/**
 * Issues a strictly read-only GET request to a verified Salesforce host.
 */
export async function salesforceGetJson(params: {
  apiHost: string;
  sid?: string;
  path: string;
  contextLabel?: string;
  fetchFn?: FetchFn;
}): Promise<Result<unknown>> {
  const { apiHost, sid, path, contextLabel = path, fetchFn = fetch } = params;

  if (!isSalesforceHost(apiHost)) {
    return {
      ok: false,
      error: {
        code: 'HOST_RESOLUTION_FAILED',
        message: 'Refused to send Salesforce request to an unapproved host.',
      },
    };
  }

  if (!path.startsWith('/')) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: 'Salesforce API path must start with "/".',
      },
    };
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (sid !== undefined && sid.length > 0) {
    headers.Authorization = `Bearer ${sid}`;
  }

  let response: Response;
  try {
    response = await fetchFn(`https://${apiHost}${path}`, {
      method: 'GET',
      headers,
    });
  } catch {
    return {
      ok: false,
      error: {
        code: 'NETWORK_ERROR',
        message: `Network error reaching Salesforce host (${apiHost}).`,
      },
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: mapHttpStatusToError(response.status, contextLabel),
    };
  }

  try {
    const json: unknown = await response.json();
    return { ok: true, data: json };
  } catch {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: `Invalid JSON returned from Salesforce (${contextLabel}).`,
      },
    };
  }
}

/**
 * Selects the highest semantic Salesforce API version from `/services/data/`.
 */
export function parseLatestApiVersion(rawJson: unknown): Result<string> {
  if (!Array.isArray(rawJson)) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: 'Unexpected response format from /services/data/.',
      },
    };
  }

  const versions = rawJson.filter(isVersionEntry).map((entry) => entry.version);
  if (versions.length === 0) {
    return {
      ok: false,
      error: {
        code: 'API_VERSION_MISMATCH',
        message: 'No supported Salesforce API versions were returned by /services/data/.',
      },
    };
  }

  versions.sort((a, b) => Number.parseFloat(b) - Number.parseFloat(a));
  const latest = versions[0];
  if (latest === undefined || Number.parseFloat(latest) < MIN_SUPPORTED_API_VERSION) {
    return {
      ok: false,
      error: {
        code: 'API_VERSION_MISMATCH',
        message: `Salesforce org API version (${latest ?? 'unknown'}) is below the required v${MIN_SUPPORTED_API_VERSION.toFixed(1)} baseline for UI API and Tooling API.`,
      },
    };
  }

  return { ok: true, data: latest };
}

/**
 * Discovers (and caches in memory per apiHost) the latest Salesforce REST API version.
 */
export async function getLatestApiVersion(params: {
  apiHost: string;
  sid?: string;
  fetchFn?: FetchFn;
  bypassCache?: boolean;
}): Promise<Result<string>> {
  const { apiHost, sid, fetchFn = fetch, bypassCache = false } = params;

  if (!bypassCache) {
    const cached = versionCache.get(apiHost);
    if (cached !== undefined) {
      return { ok: true, data: cached };
    }
  }

  const response = await salesforceGetJson({
    apiHost,
    ...(sid !== undefined ? { sid } : {}),
    path: '/services/data/',
    contextLabel: '/services/data/',
    fetchFn,
  });

  if (!response.ok) {
    return response;
  }

  const parsed = parseLatestApiVersion(response.data);
  if (parsed.ok) {
    versionCache.set(apiHost, parsed.data);
  }
  return parsed;
}

export function clearApiVersionCache(): void {
  versionCache.clear();
}

/**
 * Returns user-actionable guidance for Salesforce and extension error states.
 */
export function formatErrorGuidance(error: AppError): string {
  switch (error.code) {
    case 'NO_SESSION':
      return 'Not logged in to Salesforce in this browser profile. Sign in to your org and click Rescan.';
    case 'UNAUTHORIZED':
      return 'Your Salesforce session expired (401). Refresh the Lightning tab and click Rescan.';
    case 'FORBIDDEN':
      return 'Insufficient Salesforce permissions (403). Your profile may lack API Enabled or View Setup and Configuration.';
    case 'NOT_FOUND':
      return 'Requested Salesforce record or metadata was not found (404).';
    case 'API_VERSION_MISMATCH':
      return error.message;
    case 'NETWORK_ERROR':
      return 'Network error reaching Salesforce. Check your connection or org My Domain availability.';
    case 'NOT_SALESFORCE_TAB':
      return 'Open a Salesforce Lightning page (*.lightning.force.com or *.my.salesforce.com) to inspect its anatomy.';
    default:
      return error.message;
  }
}
