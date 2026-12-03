import { salesforceGetJson, type FetchFn } from '@/lib/salesforce/client';
import { isSalesforceId } from '@/lib/url';
import type { FlexiPageCandidate, Result } from '@/types';

export interface ToolingLayout {
  id: string;
  name: string;
  fullName: string | null;
}

const OBJECT_API_NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]*$/;
const ENTITY_ID_PATTERN = /^[a-zA-Z0-9_]+$/;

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
  const fullName =
    typeof first.FullName === 'string' && first.FullName.length > 0 ? first.FullName : null;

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
    data: { id, name, fullName },
  };
}

/**
 * Resolves a Page Layout's human-readable name (and FullName when accessible) via Tooling API.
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

  const runQuery = async (fields: string) => {
    const soql = `SELECT ${fields} FROM Layout WHERE Id='${layoutId}'`;
    const path = `/services/data/v${apiVersion}/tooling/query?q=${encodeURIComponent(soql)}`;
    return salesforceGetJson({
      apiHost,
      sid,
      path,
      contextLabel: 'Tooling API Layout',
      fetchFn,
    });
  };

  let response = await runQuery('Id,Name,FullName');
  if (!response.ok && (response.error.status === 400 || response.error.status === 403)) {
    response = await runQuery('Id,Name');
  }

  if (!response.ok) {
    return response;
  }

  return parseToolingLayoutResponse(response.data);
}

/**
 * Parses a Tooling API EntityDefinition response to extract DurableId.
 */
export function parseEntityDefinitionIdResponse(rawJson: unknown): Result<string> {
  if (!isRecord(rawJson) || !Array.isArray(rawJson.records)) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: 'Unexpected Tooling API EntityDefinition response format.',
      },
    };
  }

  const first: unknown = rawJson.records[0];
  if (!isRecord(first) || typeof first.DurableId !== 'string' || first.DurableId.length === 0) {
    return {
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: 'EntityDefinition DurableId not found.',
      },
    };
  }

  return { ok: true, data: first.DurableId };
}

/**
 * Parses a Tooling API FlexiPage query response into candidate records.
 */
export function parseFlexiPageCandidatesResponse(rawJson: unknown): Result<FlexiPageCandidate[]> {
  if (!isRecord(rawJson) || !Array.isArray(rawJson.records)) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: 'Unexpected Tooling API FlexiPage query response format.',
      },
    };
  }

  const candidates: FlexiPageCandidate[] = [];
  for (const item of rawJson.records as unknown[]) {
    if (!isRecord(item)) {
      continue;
    }
    const id = typeof item.Id === 'string' ? item.Id : '';
    const developerName = typeof item.DeveloperName === 'string' ? item.DeveloperName : '';
    const masterLabel = typeof item.MasterLabel === 'string' ? item.MasterLabel : developerName;

    if (id.length > 0 && developerName.length > 0) {
      candidates.push({
        id,
        developerName,
        masterLabel,
      });
    }
  }

  return { ok: true, data: candidates };
}

export interface FlexiPageCandidatesWithEntity {
  candidates: FlexiPageCandidate[];
  entityDefinitionId: string | null;
}

/**
 * Resolves the EntityDefinition DurableId for a custom or namespaced object.
 */
export async function fetchEntityDefinitionId(params: {
  apiHost: string;
  sid: string;
  apiVersion: string;
  objectApiName: string;
  fetchFn?: FetchFn;
}): Promise<string | null> {
  const { apiHost, sid, apiVersion, objectApiName, fetchFn = fetch } = params;
  const entitySoql = `SELECT DurableId FROM EntityDefinition WHERE QualifiedApiName='${objectApiName}'`;
  const entityPath = `/services/data/v${apiVersion}/tooling/query?q=${encodeURIComponent(entitySoql)}`;
  const entityResponse = await salesforceGetJson({
    apiHost,
    sid,
    path: entityPath,
    contextLabel: 'Tooling API EntityDefinition',
    fetchFn,
  });

  if (!entityResponse.ok) {
    return null;
  }

  const parsedEntity = parseEntityDefinitionIdResponse(entityResponse.data);
  if (parsedEntity.ok && ENTITY_ID_PATTERN.test(parsedEntity.data)) {
    return parsedEntity.data;
  }
  return null;
}

/**
 * Queries RecordPage FlexiPage candidates for an object alongside its resolved EntityDefinition DurableId.
 */
export async function fetchFlexiPageCandidatesWithEntity(params: {
  apiHost: string;
  sid: string;
  apiVersion: string;
  objectApiName: string;
  fetchFn?: FetchFn;
}): Promise<Result<FlexiPageCandidatesWithEntity>> {
  const { apiHost, sid, apiVersion, objectApiName, fetchFn = fetch } = params;

  if (!OBJECT_API_NAME_PATTERN.test(objectApiName)) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: `Invalid Salesforce object API name: ${objectApiName}`,
      },
    };
  }

  let resolvedDurableId: string | null = null;
  let queryEntityId = objectApiName;

  if (objectApiName.includes('__')) {
    resolvedDurableId = await fetchEntityDefinitionId({
      apiHost,
      sid,
      apiVersion,
      objectApiName,
      fetchFn,
    });
    if (resolvedDurableId !== null) {
      queryEntityId = resolvedDurableId;
    }
  }

  const flexiSoql = `SELECT Id,DeveloperName,MasterLabel FROM FlexiPage WHERE Type='RecordPage' AND EntityDefinitionId='${queryEntityId}' ORDER BY MasterLabel`;
  const flexiPath = `/services/data/v${apiVersion}/tooling/query?q=${encodeURIComponent(flexiSoql)}`;

  const flexiResponse = await salesforceGetJson({
    apiHost,
    sid,
    path: flexiPath,
    contextLabel: 'Tooling API FlexiPage',
    fetchFn,
  });

  if (!flexiResponse.ok) {
    return flexiResponse;
  }

  const parsed = parseFlexiPageCandidatesResponse(flexiResponse.data);
  if (!parsed.ok) {
    return parsed;
  }

  return {
    ok: true,
    data: {
      candidates: parsed.data,
      entityDefinitionId: resolvedDurableId,
    },
  };
}

/**
 * Queries RecordPage FlexiPage candidates for an object via the Salesforce Tooling API.
 * Results are always candidates because FlexiPage alone does not indicate active App/Profile/RecordType assignment.
 */
export async function fetchFlexiPageCandidates(params: {
  apiHost: string;
  sid: string;
  apiVersion: string;
  objectApiName: string;
  fetchFn?: FetchFn;
}): Promise<Result<FlexiPageCandidate[]>> {
  const result = await fetchFlexiPageCandidatesWithEntity(params);
  if (!result.ok) {
    return result;
  }
  return { ok: true, data: result.data.candidates };
}
