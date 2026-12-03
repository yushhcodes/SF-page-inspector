export type ComponentCategory =
  'custom_lwc' | 'managed_package' | 'base_lwc' | 'platform' | 'aura' | 'other';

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

export type LightningPageType =
  'record' | 'list' | 'object_home' | 'home' | 'app_page' | 'setup' | 'app_builder' | 'unknown';

export interface ParsedLightningUrl {
  url: string;
  host: string;
  pageType: LightningPageType;
  objectApiName: string | null;
  entityDefinitionId?: string | null;
  recordId: string | null;
}

export interface RecordTypeSummary {
  id: string;
  name: string;
  developerName: string | null;
  isMaster: boolean;
}

export interface FlexiPageCandidate {
  id: string;
  developerName: string;
  masterLabel: string;
}

export interface FlexiPageInfo {
  status: 'unknown' | 'resolved' | 'candidates';
  name: string | null;
  candidates: FlexiPageCandidate[];
  note?: string;
}

export interface PageContext {
  tabUrl: string;
  orgHost: string;
  apiHost: string | null;
  apiVersion: string | null;
  pageType: LightningPageType;
  objectApiName: string | null;
  entityDefinitionId?: string | null;
  recordId: string | null;
  recordType: RecordTypeSummary | null;
  layoutId: string | null;
  layoutName: string | null;
  layoutFullName?: string | null;
  flexiPage: FlexiPageInfo;
  contextError?: AppError;
}

export type AppErrorCode =
  | 'NOT_SALESFORCE_TAB'
  | 'CONTENT_UNAVAILABLE'
  | 'INVALID_MESSAGE'
  | 'NO_SESSION'
  | 'HOST_RESOLUTION_FAILED'
  | 'API_VERSION_MISMATCH'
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
