import type {
  AppError,
  AppErrorCode,
  ComponentCategory,
  ComponentKind,
  FlexiPageCandidate,
  FlexiPageInfo,
  LightningPageType,
  PageContext,
  RecordTypeSummary,
  Result,
  ScanResult,
  ScannedComponent,
} from '@/types';

export type ExtensionMessage =
  | { type: 'GET_COMPONENTS' }
  | { type: 'COMPONENTS_UPDATED'; payload: ScanResult }
  | { type: 'HIGHLIGHT'; payload: { componentId: string; scrollIntoView?: boolean } }
  | { type: 'CLEAR_HIGHLIGHT' }
  | { type: 'GET_PAGE_CONTEXT'; payload: { tabUrl: string } }
  | { type: 'CLEAR_CACHE' }
  | { type: 'TOGGLE_OVERLAY' }
  | { type: 'PAGE_URL_CHANGED'; payload: { url: string } }
  | { type: 'SET_INSPECT_MODE'; payload: { enabled: boolean } }
  | {
      type: 'COMPONENT_IDENTIFIED';
      payload: { component: ScannedComponent | null; inspectCancelled?: boolean };
    };

export type GetComponentsResponse = Result<ScanResult>;
export type AckResponse = Result<{ ok: true }>;
export type GetPageContextResponse = Result<PageContext>;

const VALID_CATEGORIES = new Set<ComponentCategory>([
  'custom_lwc',
  'managed_package',
  'base_lwc',
  'platform',
  'aura',
  'other',
]);

const VALID_KINDS = new Set<ComponentKind>(['lwc', 'aura', 'custom_element']);

const VALID_PAGE_TYPES = new Set<LightningPageType>([
  'record',
  'list',
  'object_home',
  'home',
  'app_page',
  'setup',
  'app_builder',
  'unknown',
]);

const VALID_ERROR_CODES = new Set<AppErrorCode>([
  'NOT_SALESFORCE_TAB',
  'CONTENT_UNAVAILABLE',
  'INVALID_MESSAGE',
  'NO_SESSION',
  'HOST_RESOLUTION_FAILED',
  'API_VERSION_MISMATCH',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'NETWORK_ERROR',
  'UNEXPECTED_ERROR',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringOrNull(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isScannedComponent(value: unknown): value is ScannedComponent {
  if (!isRecord(value)) {
    return false;
  }

  if (
    typeof value.id !== 'string' ||
    typeof value.rawTag !== 'string' ||
    typeof value.namespace !== 'string' ||
    typeof value.name !== 'string' ||
    typeof value.displayName !== 'string' ||
    typeof value.depth !== 'number' ||
    typeof value.inShadowDom !== 'boolean'
  ) {
    return false;
  }

  if (
    typeof value.category !== 'string' ||
    !VALID_CATEGORIES.has(value.category as ComponentCategory)
  ) {
    return false;
  }

  if (typeof value.kind !== 'string' || !VALID_KINDS.has(value.kind as ComponentKind)) {
    return false;
  }

  if (value.auraClass !== undefined && typeof value.auraClass !== 'string') {
    return false;
  }

  if (value.auraRenderedBy !== undefined && typeof value.auraRenderedBy !== 'string') {
    return false;
  }

  return true;
}

export function isScanResult(value: unknown): value is ScanResult {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.url === 'string' &&
    typeof value.scannedAt === 'number' &&
    typeof value.truncated === 'boolean' &&
    Array.isArray(value.components) &&
    value.components.every(isScannedComponent)
  );
}

function isRecordTypeSummary(value: unknown): value is RecordTypeSummary {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isStringOrNull(value.developerName) &&
    typeof value.isMaster === 'boolean'
  );
}

function isFlexiPageCandidate(value: unknown): value is FlexiPageCandidate {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.id === 'string' &&
    typeof value.developerName === 'string' &&
    typeof value.masterLabel === 'string'
  );
}

function isFlexiPageInfo(value: unknown): value is FlexiPageInfo {
  if (!isRecord(value)) {
    return false;
  }
  return (
    (value.status === 'unknown' || value.status === 'resolved' || value.status === 'candidates') &&
    isStringOrNull(value.name) &&
    Array.isArray(value.candidates) &&
    value.candidates.every(isFlexiPageCandidate) &&
    (value.note === undefined || typeof value.note === 'string')
  );
}

export function isPageContext(value: unknown): value is PageContext {
  if (!isRecord(value)) {
    return false;
  }

  if (
    typeof value.tabUrl !== 'string' ||
    typeof value.orgHost !== 'string' ||
    !isStringOrNull(value.apiHost) ||
    !isStringOrNull(value.apiVersion) ||
    typeof value.pageType !== 'string' ||
    !VALID_PAGE_TYPES.has(value.pageType as LightningPageType) ||
    !isStringOrNull(value.objectApiName) ||
    !isStringOrNull(value.recordId) ||
    !isStringOrNull(value.layoutId) ||
    !isStringOrNull(value.layoutName)
  ) {
    return false;
  }

  if (value.layoutFullName !== undefined && !isStringOrNull(value.layoutFullName)) {
    return false;
  }

  if (value.entityDefinitionId !== undefined && !isStringOrNull(value.entityDefinitionId)) {
    return false;
  }

  if (value.recordType !== null && !isRecordTypeSummary(value.recordType)) {
    return false;
  }

  if (!isFlexiPageInfo(value.flexiPage)) {
    return false;
  }

  if (value.contextError !== undefined && !isAppError(value.contextError)) {
    return false;
  }

  return true;
}

export function isAckData(value: unknown): value is { ok: true } {
  return isRecord(value) && value.ok === true;
}

export function isAppError(value: unknown): value is AppError {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.code === 'string' &&
    VALID_ERROR_CODES.has(value.code as AppErrorCode) &&
    typeof value.message === 'string' &&
    (value.status === undefined || typeof value.status === 'number')
  );
}

/**
 * Runtime validator and narrower for incoming cross-context messages.
 */
export function parseExtensionMessage(input: unknown): Result<ExtensionMessage> {
  if (!isRecord(input) || typeof input.type !== 'string') {
    return {
      ok: false,
      error: {
        code: 'INVALID_MESSAGE',
        message: 'Message must be an object with a string type.',
      },
    };
  }

  switch (input.type) {
    case 'GET_COMPONENTS':
      return { ok: true, data: { type: 'GET_COMPONENTS' } };

    case 'CLEAR_HIGHLIGHT':
      return { ok: true, data: { type: 'CLEAR_HIGHLIGHT' } };

    case 'CLEAR_CACHE':
      return { ok: true, data: { type: 'CLEAR_CACHE' } };

    case 'TOGGLE_OVERLAY':
      return { ok: true, data: { type: 'TOGGLE_OVERLAY' } };

    case 'PAGE_URL_CHANGED': {
      if (!isRecord(input.payload) || typeof input.payload.url !== 'string') {
        return {
          ok: false,
          error: {
            code: 'INVALID_MESSAGE',
            message: 'PAGE_URL_CHANGED payload must include a string url.',
          },
        };
      }
      return {
        ok: true,
        data: { type: 'PAGE_URL_CHANGED', payload: { url: input.payload.url } },
      };
    }

    case 'SET_INSPECT_MODE': {
      if (!isRecord(input.payload) || typeof input.payload.enabled !== 'boolean') {
        return {
          ok: false,
          error: {
            code: 'INVALID_MESSAGE',
            message: 'SET_INSPECT_MODE payload must include a boolean enabled.',
          },
        };
      }
      return {
        ok: true,
        data: { type: 'SET_INSPECT_MODE', payload: { enabled: input.payload.enabled } },
      };
    }

    case 'COMPONENT_IDENTIFIED': {
      if (!isRecord(input.payload)) {
        return {
          ok: false,
          error: {
            code: 'INVALID_MESSAGE',
            message: 'COMPONENT_IDENTIFIED payload must be an object.',
          },
        };
      }
      const rawComponent = input.payload.component;
      if (rawComponent !== null && !isScannedComponent(rawComponent)) {
        return {
          ok: false,
          error: {
            code: 'INVALID_MESSAGE',
            message: 'COMPONENT_IDENTIFIED payload component must be a ScannedComponent or null.',
          },
        };
      }
      if (
        input.payload.inspectCancelled !== undefined &&
        typeof input.payload.inspectCancelled !== 'boolean'
      ) {
        return {
          ok: false,
          error: {
            code: 'INVALID_MESSAGE',
            message: 'COMPONENT_IDENTIFIED inspectCancelled must be a boolean when provided.',
          },
        };
      }
      return {
        ok: true,
        data: {
          type: 'COMPONENT_IDENTIFIED',
          payload: {
            component: rawComponent,
            ...(input.payload.inspectCancelled !== undefined
              ? { inspectCancelled: input.payload.inspectCancelled }
              : {}),
          },
        },
      };
    }

    case 'COMPONENTS_UPDATED': {
      if (!isScanResult(input.payload)) {
        return {
          ok: false,
          error: {
            code: 'INVALID_MESSAGE',
            message: 'COMPONENTS_UPDATED payload must be a valid ScanResult.',
          },
        };
      }
      return { ok: true, data: { type: 'COMPONENTS_UPDATED', payload: input.payload } };
    }

    case 'HIGHLIGHT': {
      if (!isRecord(input.payload) || typeof input.payload.componentId !== 'string') {
        return {
          ok: false,
          error: {
            code: 'INVALID_MESSAGE',
            message: 'HIGHLIGHT payload must include a string componentId.',
          },
        };
      }
      if (
        input.payload.scrollIntoView !== undefined &&
        typeof input.payload.scrollIntoView !== 'boolean'
      ) {
        return {
          ok: false,
          error: {
            code: 'INVALID_MESSAGE',
            message: 'HIGHLIGHT payload scrollIntoView must be a boolean when provided.',
          },
        };
      }
      return {
        ok: true,
        data: {
          type: 'HIGHLIGHT',
          payload: {
            componentId: input.payload.componentId,
            ...(input.payload.scrollIntoView !== undefined
              ? { scrollIntoView: input.payload.scrollIntoView }
              : {}),
          },
        },
      };
    }

    case 'GET_PAGE_CONTEXT': {
      if (!isRecord(input.payload) || typeof input.payload.tabUrl !== 'string') {
        return {
          ok: false,
          error: {
            code: 'INVALID_MESSAGE',
            message: 'GET_PAGE_CONTEXT payload must include a string tabUrl.',
          },
        };
      }
      return {
        ok: true,
        data: { type: 'GET_PAGE_CONTEXT', payload: { tabUrl: input.payload.tabUrl } },
      };
    }

    default:
      return {
        ok: false,
        error: {
          code: 'INVALID_MESSAGE',
          message: `Unknown message type: ${input.type}`,
        },
      };
  }
}

/**
 * Parses a Result<T> response from chrome.runtime.sendMessage / chrome.tabs.sendMessage.
 */
export function parseResultResponse<T>(
  input: unknown,
  validateData: (value: unknown) => value is T,
): Result<T> {
  if (!isRecord(input) || typeof input.ok !== 'boolean') {
    return {
      ok: false,
      error: {
        code: 'INVALID_MESSAGE',
        message: 'Malformed response envelope.',
      },
    };
  }

  if (input.ok) {
    if (!validateData(input.data)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_MESSAGE',
          message: 'Response data failed schema validation.',
        },
      };
    }
    return { ok: true, data: input.data };
  }

  if (!isAppError(input.error)) {
    return {
      ok: false,
      error: {
        code: 'INVALID_MESSAGE',
        message: 'Malformed error payload in response.',
      },
    };
  }

  return { ok: false, error: input.error };
}
