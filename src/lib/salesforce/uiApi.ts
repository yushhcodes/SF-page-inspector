import { salesforceGetJson, type FetchFn } from '@/lib/salesforce/client';
import { isSalesforceId } from '@/lib/url';
import type { RecordTypeSummary, Result } from '@/types';

export interface UiApiRecordContext {
  objectApiName: string;
  recordId: string;
  recordType: RecordTypeSummary;
  layoutId: string | null;
}

const MASTER_RECORD_TYPE_ID = '012000000000000AAA';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function findRecordEntry(
  recordsMap: Record<string, unknown>,
  targetRecordId: string,
): Record<string, unknown> | null {
  const exact = recordsMap[targetRecordId];
  if (isRecord(exact)) {
    return exact;
  }

  const targetPrefix = targetRecordId.slice(0, 15).toLowerCase();
  for (const [key, value] of Object.entries(recordsMap)) {
    if (key.slice(0, 15).toLowerCase() === targetPrefix && isRecord(value)) {
      return value;
    }
  }

  return null;
}

function extractLayoutIdFromNode(node: unknown): string | null {
  if (!isRecord(node)) {
    return null;
  }

  if (typeof node.id === 'string' && node.id.length > 0) {
    return node.id;
  }

  const full = node.Full;
  if (isRecord(full)) {
    const view = full.View;
    if (isRecord(view) && typeof view.id === 'string' && view.id.length > 0) {
      return view.id;
    }
    for (const modeValue of Object.values(full)) {
      if (isRecord(modeValue) && typeof modeValue.id === 'string' && modeValue.id.length > 0) {
        return modeValue.id;
      }
    }
  }

  for (const layoutTypeValue of Object.values(node)) {
    if (isRecord(layoutTypeValue)) {
      const nestedId = extractLayoutIdFromNode(layoutTypeValue);
      if (nestedId !== null) {
        return nestedId;
      }
    }
  }

  return null;
}

function findRecordTypeLayoutNode(
  objectLayouts: Record<string, unknown>,
  recordTypeId: string,
): unknown {
  if (objectLayouts[recordTypeId] !== undefined) {
    return objectLayouts[recordTypeId];
  }

  const targetPrefix = recordTypeId.slice(0, 15).toLowerCase();
  for (const [key, value] of Object.entries(objectLayouts)) {
    if (key.slice(0, 15).toLowerCase() === targetPrefix) {
      return value;
    }
  }

  return undefined;
}

function extractLayoutId(
  layoutsMap: unknown,
  objectApiName: string,
  recordTypeId: string,
): string | null {
  if (!isRecord(layoutsMap)) {
    return null;
  }

  const objectLayouts = layoutsMap[objectApiName];
  if (!isRecord(objectLayouts)) {
    return null;
  }

  const byRecordType = findRecordTypeLayoutNode(objectLayouts, recordTypeId);
  const direct = extractLayoutIdFromNode(byRecordType);
  if (direct !== null) {
    return direct;
  }

  const masterLayout = objectLayouts[MASTER_RECORD_TYPE_ID];
  const fromMaster = extractLayoutIdFromNode(masterLayout);
  if (fromMaster !== null) {
    return fromMaster;
  }

  for (const fallbackNode of Object.values(objectLayouts)) {
    const fallbackId = extractLayoutIdFromNode(fallbackNode);
    if (fallbackId !== null) {
      return fallbackId;
    }
  }

  return null;
}

function extractRecordTypeSummary(
  recordNode: Record<string, unknown>,
  objectInfos: unknown,
  objectApiName: string,
): RecordTypeSummary {
  const inlineInfo = isRecord(recordNode.recordTypeInfo) ? recordNode.recordTypeInfo : null;

  const rawRtId =
    typeof recordNode.recordTypeId === 'string' && recordNode.recordTypeId.length > 0
      ? recordNode.recordTypeId
      : inlineInfo !== null && typeof inlineInfo.recordTypeId === 'string'
        ? inlineInfo.recordTypeId
        : MASTER_RECORD_TYPE_ID;

  let objectRtInfo: Record<string, unknown> | null = null;
  if (isRecord(objectInfos)) {
    const objectInfo = objectInfos[objectApiName];
    if (isRecord(objectInfo) && isRecord(objectInfo.recordTypeInfos)) {
      const candidate = objectInfo.recordTypeInfos[rawRtId];
      if (isRecord(candidate)) {
        objectRtInfo = candidate;
      }
    }
  }

  const nameFromObject =
    objectRtInfo !== null && typeof objectRtInfo.name === 'string' ? objectRtInfo.name : null;
  const nameFromInline =
    inlineInfo !== null && typeof inlineInfo.name === 'string' ? inlineInfo.name : null;

  const devNameFromObject =
    objectRtInfo !== null && typeof objectRtInfo.developerName === 'string'
      ? objectRtInfo.developerName
      : null;
  const devNameFromInline =
    inlineInfo !== null && typeof inlineInfo.developerName === 'string'
      ? inlineInfo.developerName
      : null;

  const isMaster =
    (objectRtInfo !== null && objectRtInfo.master === true) ||
    (inlineInfo !== null && inlineInfo.master === true) ||
    rawRtId === MASTER_RECORD_TYPE_ID;

  return {
    id: rawRtId,
    name: nameFromObject ?? nameFromInline ?? (isMaster ? 'Master' : rawRtId),
    developerName: devNameFromObject ?? devNameFromInline,
    isMaster,
  };
}

/**
 * Parses a Salesforce UI API `/ui-api/record-ui/{recordId}` payload without retaining record field values.
 */
export function parseRecordUiResponse(
  rawJson: unknown,
  targetRecordId: string,
): Result<UiApiRecordContext> {
  if (!isRecord(rawJson) || !isRecord(rawJson.records)) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: 'Unexpected UI API record-ui response shape.',
      },
    };
  }

  const recordNode = findRecordEntry(rawJson.records, targetRecordId);
  if (recordNode === null) {
    return {
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: `Record ${targetRecordId} was not included in UI API response.`,
      },
    };
  }

  const objectApiName = typeof recordNode.apiName === 'string' ? recordNode.apiName : '';
  const recordId = typeof recordNode.id === 'string' ? recordNode.id : targetRecordId;

  if (objectApiName.length === 0) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: 'UI API record entry is missing apiName.',
      },
    };
  }

  const recordType = extractRecordTypeSummary(recordNode, rawJson.objectInfos, objectApiName);
  const layoutId = extractLayoutId(rawJson.layouts, objectApiName, recordType.id);

  return {
    ok: true,
    data: {
      objectApiName,
      recordId,
      recordType,
      layoutId,
    },
  };
}

/**
 * Fetches record type, object API name, and assigned layout ID via Salesforce UI API.
 */
export async function fetchRecordContext(params: {
  apiHost: string;
  sid: string;
  apiVersion: string;
  recordId: string;
  fetchFn?: FetchFn;
}): Promise<Result<UiApiRecordContext>> {
  const { apiHost, sid, apiVersion, recordId, fetchFn = fetch } = params;

  if (!isSalesforceId(recordId)) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: `Invalid Salesforce record ID: ${recordId}`,
      },
    };
  }

  const path = `/services/data/v${apiVersion}/ui-api/record-ui/${encodeURIComponent(recordId)}`;
  const response = await salesforceGetJson({
    apiHost,
    sid,
    path,
    contextLabel: 'UI API record-ui',
    fetchFn,
  });

  if (!response.ok) {
    return response;
  }

  return parseRecordUiResponse(response.data, recordId);
}
