export type ComponentCategory =
  | 'custom_lwc'
  | 'managed_package'
  | 'base_lwc'
  | 'platform'
  | 'aura'
  | 'other';

export type ComponentKind = 'lwc' | 'aura' | 'custom_element';

export interface ParsedComponentName {
  rawTag: string;
  namespace: string;
  name: string;
  displayName: string;
}

export interface ScannedComponent {
  id: string;
  rawTag: string;
  namespace: string;
  name: string;
  displayName: string;
  category: ComponentCategory;
  kind: ComponentKind;
  depth: number;
  inShadowDom: boolean;
  auraClass?: string;
  auraRenderedBy?: string;
}

export interface ScanResult {
  url: string;
  scannedAt: number;
  components: ScannedComponent[];
  truncated: boolean;
}

export type AppErrorCode =
  | 'NOT_SALESFORCE_TAB'
  | 'CONTENT_UNAVAILABLE'
  | 'INVALID_MESSAGE'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'UNEXPECTED_ERROR';

export interface AppError {
  code: AppErrorCode;
  message: string;
  status?: number;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };
