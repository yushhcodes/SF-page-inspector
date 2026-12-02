import { describe, expect, it } from 'vitest';
import {
  CACHE_TTL_STORAGE_KEY,
  DEFAULT_CACHE_TTL_MS,
  buildMetadataCacheKey,
  clearMetadataCache,
  getCachedFlexiPageCandidates,
  getCachedLayoutMetadata,
  getConfiguredCacheTtlMs,
  setCachedFlexiPageCandidates,
  setCachedLayoutMetadata,
  type StorageAdapter,
} from '@/lib/cache';

function createMemoryStorage(initial: Record<string, unknown> = {}): StorageAdapter {
  const store = new Map<string, unknown>(Object.entries(initial));

  return {
    get: (keys) => {
      if (keys === null || keys === undefined) {
        return Promise.resolve(Object.fromEntries(store.entries()));
      }
      const keyList = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const key of keyList) {
        if (store.has(key)) {
          out[key] = store.get(key);
        }
      }
      return Promise.resolve(out);
    },
    set: (items) => {
      for (const [k, v] of Object.entries(items)) {
        store.set(k, v);
      }
      return Promise.resolve();
    },
    remove: (keys) => {
      const keyList = Array.isArray(keys) ? keys : [keys];
      for (const key of keyList) {
        store.delete(key);
      }
      return Promise.resolve();
    },
  };
}

describe('metadata cache', () => {
  const keyParts = {
    orgHost: 'myorg.my.salesforce.com',
    objectApiName: 'Account',
    recordTypeId: '012000000000001AAA',
    layoutId: '00h000000000001AAA',
  };

  it('builds deterministic cache keys normalized by org host', () => {
    expect(buildMetadataCacheKey({ ...keyParts, orgHost: 'MYORG.my.salesforce.com' })).toBe(
      'sfpi:meta:myorg.my.salesforce.com:Account:012000000000001AAA:00h000000000001AAA',
    );
  });

  it('stores and retrieves metadata before TTL expiration', async () => {
    const storage = createMemoryStorage();
    const t0 = 1_700_000_000_000;

    await setCachedLayoutMetadata(
      {
        ...keyParts,
        recordTypeName: 'Enterprise Account',
        recordTypeDeveloperName: 'Enterprise_Account',
        layoutName: 'Account-Enterprise Account Layout',
      },
      { storage, now: t0 },
    );

    const hit = await getCachedLayoutMetadata(keyParts, {
      storage,
      now: t0 + 60_000,
    });
    expect(hit).toEqual({
      ...keyParts,
      recordTypeName: 'Enterprise Account',
      recordTypeDeveloperName: 'Enterprise_Account',
      layoutName: 'Account-Enterprise Account Layout',
      cachedAt: t0,
    });
  });

  it('expires and removes stale entries past TTL', async () => {
    const storage = createMemoryStorage();
    const t0 = 1_700_000_000_000;

    await setCachedLayoutMetadata(
      {
        ...keyParts,
        recordTypeName: 'Enterprise Account',
        recordTypeDeveloperName: 'Enterprise_Account',
        layoutName: 'Account-Enterprise Account Layout',
      },
      { storage, now: t0 },
    );

    const miss = await getCachedLayoutMetadata(keyParts, {
      storage,
      now: t0 + DEFAULT_CACHE_TTL_MS + 1,
    });
    expect(miss).toBeNull();

    // Entry should also have been removed from storage
    const raw = await storage.get(buildMetadataCacheKey(keyParts));
    expect(raw).toEqual({});
  });

  it('respects configured TTL in storage and falls back to 24h', async () => {
    const defaultStorage = createMemoryStorage();
    expect(await getConfiguredCacheTtlMs(defaultStorage)).toBe(DEFAULT_CACHE_TTL_MS);

    const customStorage = createMemoryStorage({ [CACHE_TTL_STORAGE_KEY]: 60_000 });
    expect(await getConfiguredCacheTtlMs(customStorage)).toBe(60_000);
  });

  it('clears metadata entries on clearMetadataCache while preserving settings', async () => {
    const storage = createMemoryStorage({ [CACHE_TTL_STORAGE_KEY]: 120_000 });
    await setCachedLayoutMetadata(
      {
        ...keyParts,
        recordTypeName: 'Enterprise Account',
        recordTypeDeveloperName: 'Enterprise_Account',
        layoutName: 'Account-Enterprise Account Layout',
      },
      { storage, now: 1_700_000_000_000 },
    );

    const removedCount = await clearMetadataCache(storage);
    expect(removedCount).toBe(1);
    expect(await getCachedLayoutMetadata(keyParts, { storage, now: 1_700_000_001_000 })).toBeNull();
    expect(await getConfiguredCacheTtlMs(storage)).toBe(120_000);
  });

  it('caches and clears FlexiPage candidates by orgHost and objectApiName', async () => {
    const storage = createMemoryStorage();
    const t0 = 1_700_000_000_000;

    await setCachedFlexiPageCandidates(
      {
        orgHost: 'myorg.my.salesforce.com',
        objectApiName: 'Account',
        candidates: [
          {
            id: '0M0000000000001AAA',
            developerName: 'Account_Enterprise_Page',
            masterLabel: 'Account Enterprise Page',
          },
        ],
      },
      { storage, now: t0 },
    );

    const hit = await getCachedFlexiPageCandidates('myorg.my.salesforce.com', 'Account', {
      storage,
      now: t0 + 10_000,
    });
    expect(hit?.candidates).toHaveLength(1);

    await clearMetadataCache(storage);
    const afterClear = await getCachedFlexiPageCandidates('myorg.my.salesforce.com', 'Account', {
      storage,
      now: t0 + 11_000,
    });
    expect(afterClear).toBeNull();
  });
});
