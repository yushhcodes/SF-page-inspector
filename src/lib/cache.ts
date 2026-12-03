import type { FlexiPageCandidate } from '@/types';

export const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const METADATA_CACHE_PREFIX = 'sfpi:meta:';
export const FLEXIPAGE_CACHE_PREFIX = 'sfpi:meta:flexipage:';
export const CACHE_TTL_STORAGE_KEY = 'sfpi:settings:cacheTtlMs';

export interface MetadataCacheKeyParts {
  orgHost: string;
  objectApiName: string;
  recordTypeId: string;
  layoutId: string;
}

export interface CachedLayoutMetadata {
  orgHost: string;
  objectApiName: string;
  recordTypeId: string;
  recordTypeName: string;
  recordTypeDeveloperName: string | null;
  layoutId: string;
  layoutName: string;
  layoutFullName?: string | null;
  cachedAt: number;
}

export interface CachedFlexiPageCandidates {
  orgHost: string;
  objectApiName: string;
  entityDefinitionId?: string | null;
  candidates: FlexiPageCandidate[];
  cachedAt: number;
}

export interface StorageAdapter {
  get: (keys?: string | string[] | null) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (keys: string | string[]) => Promise<void>;
}

const defaultStorageAdapter: StorageAdapter = {
  get: (keys) => chrome.storage.local.get(keys ?? null),
  set: (items) => chrome.storage.local.set(items),
  remove: (keys) => chrome.storage.local.remove(keys),
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFlexiPageCandidate(value: unknown): value is FlexiPageCandidate {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.developerName === 'string' &&
    typeof value.masterLabel === 'string'
  );
}

function isCachedLayoutMetadata(value: unknown): value is CachedLayoutMetadata {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.orgHost === 'string' &&
    typeof value.objectApiName === 'string' &&
    typeof value.recordTypeId === 'string' &&
    typeof value.recordTypeName === 'string' &&
    (value.recordTypeDeveloperName === null || typeof value.recordTypeDeveloperName === 'string') &&
    typeof value.layoutId === 'string' &&
    typeof value.layoutName === 'string' &&
    (value.layoutFullName === undefined ||
      value.layoutFullName === null ||
      typeof value.layoutFullName === 'string') &&
    typeof value.cachedAt === 'number' &&
    Number.isFinite(value.cachedAt)
  );
}

function isCachedFlexiPageCandidates(value: unknown): value is CachedFlexiPageCandidates {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.orgHost === 'string' &&
    typeof value.objectApiName === 'string' &&
    (value.entityDefinitionId === undefined ||
      value.entityDefinitionId === null ||
      typeof value.entityDefinitionId === 'string') &&
    Array.isArray(value.candidates) &&
    value.candidates.every(isFlexiPageCandidate) &&
    typeof value.cachedAt === 'number' &&
    Number.isFinite(value.cachedAt)
  );
}

/**
 * Builds the deterministic storage key for `(orgHost, objectApiName, recordTypeId, layoutId)`.
 */
export function buildMetadataCacheKey(parts: MetadataCacheKeyParts): string {
  return `${METADATA_CACHE_PREFIX}${parts.orgHost.trim().toLowerCase()}:${parts.objectApiName}:${parts.recordTypeId}:${parts.layoutId}`;
}

/**
 * Builds the storage key for object-level FlexiPage candidate lists.
 */
export function buildFlexiPageCacheKey(orgHost: string, objectApiName: string): string {
  return `${FLEXIPAGE_CACHE_PREFIX}${orgHost.trim().toLowerCase()}:${objectApiName}`;
}

/**
 * Reads the configured cache TTL (ms), falling back to 24 hours.
 */
export async function getConfiguredCacheTtlMs(
  storage: StorageAdapter = defaultStorageAdapter,
): Promise<number> {
  const stored = await storage.get(CACHE_TTL_STORAGE_KEY);
  const raw = stored[CACHE_TTL_STORAGE_KEY];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  return DEFAULT_CACHE_TTL_MS;
}

/**
 * Retrieves cached layout metadata if present and not expired; removes stale/corrupt entries.
 */
export async function getCachedLayoutMetadata(
  parts: MetadataCacheKeyParts,
  options: {
    storage?: StorageAdapter;
    ttlMs?: number;
    now?: number;
  } = {},
): Promise<CachedLayoutMetadata | null> {
  const storage = options.storage ?? defaultStorageAdapter;
  const now = options.now ?? Date.now();
  const ttlMs = options.ttlMs ?? (await getConfiguredCacheTtlMs(storage));
  const key = buildMetadataCacheKey(parts);

  const stored = await storage.get(key);
  const entry = stored[key];

  if (entry === undefined) {
    return null;
  }

  if (!isCachedLayoutMetadata(entry)) {
    await storage.remove(key);
    return null;
  }

  if (ttlMs <= 0 || now - entry.cachedAt >= ttlMs) {
    await storage.remove(key);
    return null;
  }

  return entry;
}

/**
 * Stores non-sensitive page layout metadata in local storage (never stores session or field data).
 */
export async function setCachedLayoutMetadata(
  entry: Omit<CachedLayoutMetadata, 'cachedAt'>,
  options: {
    storage?: StorageAdapter;
    now?: number;
  } = {},
): Promise<void> {
  const storage = options.storage ?? defaultStorageAdapter;
  const now = options.now ?? Date.now();

  const key = buildMetadataCacheKey({
    orgHost: entry.orgHost,
    objectApiName: entry.objectApiName,
    recordTypeId: entry.recordTypeId,
    layoutId: entry.layoutId,
  });

  const payload: CachedLayoutMetadata = {
    orgHost: entry.orgHost.trim().toLowerCase(),
    objectApiName: entry.objectApiName,
    recordTypeId: entry.recordTypeId,
    recordTypeName: entry.recordTypeName,
    recordTypeDeveloperName: entry.recordTypeDeveloperName,
    layoutId: entry.layoutId,
    layoutName: entry.layoutName,
    ...(entry.layoutFullName !== undefined ? { layoutFullName: entry.layoutFullName } : {}),
    cachedAt: now,
  };

  await storage.set({ [key]: payload });
}

/**
 * Retrieves cached FlexiPage candidates for an org + object if unexpired.
 */
export async function getCachedFlexiPageCandidates(
  orgHost: string,
  objectApiName: string,
  options: {
    storage?: StorageAdapter;
    ttlMs?: number;
    now?: number;
  } = {},
): Promise<CachedFlexiPageCandidates | null> {
  const storage = options.storage ?? defaultStorageAdapter;
  const now = options.now ?? Date.now();
  const ttlMs = options.ttlMs ?? (await getConfiguredCacheTtlMs(storage));
  const key = buildFlexiPageCacheKey(orgHost, objectApiName);

  const stored = await storage.get(key);
  const entry = stored[key];
  if (entry === undefined) {
    return null;
  }

  if (!isCachedFlexiPageCandidates(entry) || ttlMs <= 0 || now - entry.cachedAt >= ttlMs) {
    await storage.remove(key);
    return null;
  }

  return entry;
}

/**
 * Stores FlexiPage candidates for an org + object in local storage.
 */
export async function setCachedFlexiPageCandidates(
  entry: Omit<CachedFlexiPageCandidates, 'cachedAt'>,
  options: {
    storage?: StorageAdapter;
    now?: number;
  } = {},
): Promise<void> {
  const storage = options.storage ?? defaultStorageAdapter;
  const now = options.now ?? Date.now();
  const key = buildFlexiPageCacheKey(entry.orgHost, entry.objectApiName);

  await storage.set({
    [key]: {
      orgHost: entry.orgHost.trim().toLowerCase(),
      objectApiName: entry.objectApiName,
      ...(entry.entityDefinitionId !== undefined
        ? { entityDefinitionId: entry.entityDefinitionId }
        : {}),
      candidates: entry.candidates,
      cachedAt: now,
    },
  });
}

/**
 * Removes all cached metadata entries while preserving settings.
 */
export async function clearMetadataCache(
  storage: StorageAdapter = defaultStorageAdapter,
): Promise<number> {
  const allEntries = await storage.get(null);
  const keysToRemove = Object.keys(allEntries).filter((key) =>
    key.startsWith(METADATA_CACHE_PREFIX),
  );

  if (keysToRemove.length > 0) {
    await storage.remove(keysToRemove);
  }

  return keysToRemove.length;
}
