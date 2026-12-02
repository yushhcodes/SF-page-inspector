import { salesforceGetJson, type FetchFn } from '@/lib/salesforce/client';
import { isSalesforceId } from '@/lib/url';
import type { Result } from '@/types';

export interface ToolingLayout {
  id: string;
  name: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parses a Salesforce Tooling API Layout query response into `{ id, name }`.
 */
export function parseToolingLayoutResponse(rawJson: unknown): Result<ToolingLayout> {
  if (!isRecord(rawJson) || !Array.isArray(rawJson.records)) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: 'Unexpected Tooling API Layout query response format.',
      },
    };
  }

  const first: unknown = rawJson.records[0];
  if (!isRecord(first)) {
    return {
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: 'No matching Page Layout record was returned by Tooling API.',
      },
    };
  }

  const id = typeof first.Id === 'string' ? first.Id : '';
  const name = typeof first.Name === 'string' ? first.Name : '';

  if (id.length === 0 || name.length === 0) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: 'Tooling API Layout record is missing Id or Name.',
      },
    };
  }

  return {
    ok: true,
    data: { id, name },
  };
}

/**
 * Resolves a Page Layout's human-readable name via the Salesforce Tooling API.
 */
export async function fetchLayoutName(params: {
  apiHost: string;
  sid: string;
  apiVersion: string;
  layoutId: string;
  fetchFn?: FetchFn;
}): Promise<Result<ToolingLayout>> {
  const { apiHost, sid, apiVersion, layoutId, fetchFn = fetch } = params;

  if (!isSalesforceId(layoutId)) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: `Invalid Salesforce Layout ID: ${layoutId}`,
      },
    };
  }

  const soql = `SELECT Id,Name FROM Layout WHERE Id='${layoutId}'`;
  const path = `/services/data/v${apiVersion}/tooling/query?q=${encodeURIComponent(soql)}`;

  const response = await salesforceGetJson({
    apiHost,
    sid,
    path,
    contextLabel: 'Tooling API Layout',
    fetchFn,
  });

  if (!response.ok) {
    return response;
  }

  return parseToolingLayoutResponse(response.data);
}
