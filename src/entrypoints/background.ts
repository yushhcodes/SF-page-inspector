import { clearMetadataCache, getCachedLayoutMetadata, setCachedLayoutMetadata } from '@/lib/cache';
import {
  parseExtensionMessage,
  type AckResponse,
  type GetPageContextResponse,
} from '@/lib/messages';
import { clearApiVersionCache } from '@/lib/salesforce/client';
import { resolveApiHost, resolveSalesforceSession } from '@/lib/salesforce/session';
import { fetchLayoutName } from '@/lib/salesforce/tooling';
import { fetchRecordContext } from '@/lib/salesforce/uiApi';
import { isSalesforceUrl, parseLightningUrl } from '@/lib/url';
import type { PageContext } from '@/types';

async function syncSidePanelForTab(tabId: number, url: string | undefined): Promise<void> {
  const enabled = typeof url === 'string' && isSalesforceUrl(url);
  await chrome.sidePanel.setOptions({
    tabId,
    path: 'sidepanel.html',
    enabled,
  });
}

async function syncAllOpenTabs(): Promise<void> {
  const tabs = await chrome.tabs.query({});
  await Promise.all(
    tabs.map(async (tab) => {
      if (typeof tab.id === 'number') {
        await syncSidePanelForTab(tab.id, tab.url);
      }
    }),
  );
}

async function buildPageContext(tabUrl: string): Promise<GetPageContextResponse> {
  const parsedUrl = parseLightningUrl(tabUrl);
  if (!parsedUrl.ok) {
    return parsedUrl;
  }

  const { host, pageType, objectApiName, recordId } = parsedUrl.data;
  const hostResolution = resolveApiHost(host);

  const baseContext: PageContext = {
    tabUrl: parsedUrl.data.url,
    orgHost: host,
    apiHost: hostResolution.ok ? hostResolution.data : null,
    apiVersion: null,
    pageType,
    objectApiName,
    recordId,
    recordType: null,
    layoutId: null,
    layoutName: null,
    flexiPage: {
      status: 'unknown',
      name: null,
      candidates: [],
    },
  };

  if (recordId === null) {
    return { ok: true, data: baseContext };
  }

  const sessionResult = await resolveSalesforceSession({ pageHost: host });
  if (!sessionResult.ok) {
    return {
      ok: true,
      data: {
        ...baseContext,
        contextError: sessionResult.error,
      },
    };
  }

  const { apiHost, sid, apiVersion } = sessionResult.data;
  const recordResult = await fetchRecordContext({
    apiHost,
    sid,
    apiVersion,
    recordId,
  });

  if (!recordResult.ok) {
    return {
      ok: true,
      data: {
        ...baseContext,
        apiHost,
        apiVersion,
        contextError: recordResult.error,
      },
    };
  }

  const {
    objectApiName: resolvedObject,
    recordId: resolvedId,
    recordType,
    layoutId,
  } = recordResult.data;

  let layoutName: string | null = null;
  let contextError: PageContext['contextError'];

  if (layoutId !== null) {
    const cached = await getCachedLayoutMetadata({
      orgHost: apiHost,
      objectApiName: resolvedObject,
      recordTypeId: recordType.id,
      layoutId,
    });

    if (cached !== null) {
      layoutName = cached.layoutName;
    } else {
      const layoutResult = await fetchLayoutName({
        apiHost,
        sid,
        apiVersion,
        layoutId,
      });

      if (layoutResult.ok) {
        layoutName = layoutResult.data.name;
        await setCachedLayoutMetadata({
          orgHost: apiHost,
          objectApiName: resolvedObject,
          recordTypeId: recordType.id,
          recordTypeName: recordType.name,
          recordTypeDeveloperName: recordType.developerName,
          layoutId,
          layoutName,
        });
      } else {
        contextError = layoutResult.error;
      }
    }
  }

  return {
    ok: true,
    data: {
      ...baseContext,
      apiHost,
      apiVersion,
      objectApiName: resolvedObject,
      recordId: resolvedId,
      recordType,
      layoutId,
      layoutName,
      ...(contextError !== undefined ? { contextError } : {}),
    },
  };
}

async function handleClearCache(): Promise<AckResponse> {
  try {
    clearApiVersionCache();
    await clearMetadataCache();
    return { ok: true, data: { ok: true } };
  } catch (error: unknown) {
    return {
      ok: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: error instanceof Error ? error.message : 'Failed to clear metadata cache.',
      },
    };
  }
}

export default defineBackground(() => {
  void chrome.sidePanel.setOptions({ enabled: false });
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  void syncAllOpenTabs();

  chrome.runtime.onInstalled.addListener(() => {
    void chrome.sidePanel.setOptions({ enabled: false });
    void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    void syncAllOpenTabs();
  });

  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.url !== undefined || changeInfo.status === 'complete') {
      void syncSidePanelForTab(tabId, changeInfo.url ?? tab.url);
    }
  });

  chrome.tabs.onActivated.addListener(({ tabId }) => {
    void chrome.tabs.get(tabId).then((tab) => syncSidePanelForTab(tabId, tab.url));
  });

  chrome.runtime.onMessage.addListener(
    (
      rawMessage: unknown,
      _sender: chrome.runtime.MessageSender,
      sendResponse: (response: GetPageContextResponse | AckResponse) => void,
    ) => {
      const parsed = parseExtensionMessage(rawMessage);
      if (!parsed.ok) {
        sendResponse({ ok: false, error: parsed.error });
        return false;
      }

      if (parsed.data.type === 'GET_PAGE_CONTEXT') {
        void buildPageContext(parsed.data.payload.tabUrl).then(sendResponse);
        return true;
      }

      if (parsed.data.type === 'CLEAR_CACHE') {
        void handleClearCache().then(sendResponse);
        return true;
      }

      return false;
    },
  );
});
