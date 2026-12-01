import type {
  AppError,
  AppErrorCode,
  ComponentCategory,
  ComponentKind,
  Result,
  ScanResult,
  ScannedComponent,
} from '@/types';

export type ExtensionMessage =
  | { type: 'GET_COMPONENTS' }
  | { type: 'COMPONENTS_UPDATED'; payload: ScanResult }
  | { type: 'HIGHLIGHT'; payload: { componentId: string } }
  | { type: 'CLEAR_HIGHLIGHT' }
  | { type: 'GET_PAGE_CONTEXT'; payload: { tabUrl: string } }
  | { type: 'CLEAR_CACHE' };

export interface PageContextPlaceholder {
  tabUrl: string;
  host: string;
}

export type GetComponentsResponse = Result<ScanResult>;
export type AckResponse = Result<{ ok: true }>;
export type GetPageContextResponse = Result<PageContextPlaceholder>;

const VALID_CATEGORIES = new Set<ComponentCategory>([
  'custom_lwc',
  'managed_package',
  'base_lwc',
  'platform',
  'aura',
  'other',
]);

const VALID_KINDS = new Set<ComponentKind>(['lwc', 'aura', 'custom_element']);

const VALID_ERROR_CODES = new Set<AppErrorCode>([
  'NOT_SALESFORCE_TAB',
  'CONTENT_UNAVAILABLE',
  'INVALID_MESSAGE',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'NETWORK_ERROR',
  'UNEXPECTED_ERROR',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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
      return {
        ok: true,
        data: { type: 'HIGHLIGHT', payload: { componentId: input.payload.componentId } },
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
