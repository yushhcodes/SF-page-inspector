import {
  clearMetadataCache,
  getCachedFlexiPageCandidates,
  getCachedLayoutMetadata,
  setCachedFlexiPageCandidates,
  setCachedLayoutMetadata,
} from '@/lib/cache';
import {
  parseExtensionMessage,
  type AckResponse,
  type ExtensionMessage,
  type GetPageContextResponse,
} from '@/lib/messages';
import { clearApiVersionCache } from '@/lib/salesforce/client';
import { resolveApiHost, resolveSalesforceSession } from '@/lib/salesforce/session';
import { fetchFlexiPageCandidatesWithEntity, fetchLayoutName } from '@/lib/salesforce/tooling';
import { fetchRecordContext } from '@/lib/salesforce/uiApi';
import { isSalesforceUrl, parseLightningUrl } from '@/lib/url';
import type { FlexiPageInfo, PageContext } from '@/types';

async function syncTabAction(tabId: number, url: string | undefined): Promise<void> {
  const enabled = typeof url === 'string' && isSalesforceUrl(url);
  if (enabled) {
    await chrome.action.enable(tabId);
  } else {
    await chrome.action.disable(tabId);
  }
  await chrome.sidePanel.setOptions({
    tabId,
    path: 'sidepanel.html',
    enabled: false,
  });
}

async function syncAllOpenTabs(): Promise<void> {
  const tabs = await chrome.tabs.query({});
  await Promise.all(
    tabs.map(async (tab) => {
      if (typeof tab.id === 'number') {
        await syncTabAction(tab.id, tab.url);
      }
    }),
  );
}

async function toggleOverlayOnTab(tabId: number): Promise<void> {
  const message: ExtensionMessage = { type: 'TOGGLE_OVERLAY' };
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch {
    // Tab may have been open before extension install/reload; inject content script and retry.
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['/content-scripts/content.js'],
    });
    await chrome.tabs.sendMessage(tabId, message);
  }
}

async function resolveFlexiPageInfo(params: {
  apiHost: string;
  sid: string;
  apiVersion: string;
  objectApiName: string;
}): Promise<{ flexiPage: FlexiPageInfo; entityDefinitionId: string | null }> {
  const { apiHost, sid, apiVersion, objectApiName } = params;

  const cached = await getCachedFlexiPageCandidates(apiHost, objectApiName);
  if (cached !== null) {
    if (cached.candidates.length > 0) {
      return {
        entityDefinitionId: cached.entityDefinitionId ?? null,
        flexiPage: {
          status: 'candidates',
          name: null,
          candidates: cached.candidates,
          note: 'Exact active FlexiPage could not be confirmed; showing possible matches for this object.',
        },
      };
    }
    return {
      entityDefinitionId: cached.entityDefinitionId ?? null,
      flexiPage: {
        status: 'unknown',
        name: null,
        candidates: [],
        note: 'No custom RecordPage FlexiPages found for this object.',
      },
    };
  }

  const candidatesResult = await fetchFlexiPageCandidatesWithEntity({
    apiHost,
    sid,
    apiVersion,
    objectApiName,
  });

  if (!candidatesResult.ok) {
    return {
      entityDefinitionId: null,
      flexiPage: {
        status: 'unknown',
        name: null,
        candidates: [],
        note: `FlexiPage candidates unavailable (${candidatesResult.error.message}).`,
      },
    };
  }

  await setCachedFlexiPageCandidates({
    orgHost: apiHost,
    objectApiName,
    entityDefinitionId: candidatesResult.data.entityDefinitionId,
    candidates: candidatesResult.data.candidates,
  });

  if (candidatesResult.data.candidates.length === 0) {
    return {
      entityDefinitionId: candidatesResult.data.entityDefinitionId,
      flexiPage: {
        status: 'unknown',
        name: null,
        candidates: [],
        note: 'No custom RecordPage FlexiPages found for this object.',
      },
    };
  }

  return {
    entityDefinitionId: candidatesResult.data.entityDefinitionId,
    flexiPage: {
      status: 'candidates',
      name: null,
      candidates: candidatesResult.data.candidates,
      note: 'Exact active FlexiPage could not be confirmed; showing possible matches for this object.',
    },
  };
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
  let layoutFullName: string | null = null;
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
      layoutFullName = cached.layoutFullName ?? null;
    } else {
      const layoutResult = await fetchLayoutName({
        apiHost,
        sid,
        apiVersion,
        layoutId,
      });

      if (layoutResult.ok) {
        layoutName = layoutResult.data.name;
        layoutFullName = layoutResult.data.fullName;
        await setCachedLayoutMetadata({
          orgHost: apiHost,
          objectApiName: resolvedObject,
          recordTypeId: recordType.id,
          recordTypeName: recordType.name,
          recordTypeDeveloperName: recordType.developerName,
          layoutId,
          layoutName,
          layoutFullName,
        });
      } else {
        contextError = layoutResult.error;
      }
    }
  }

  const { flexiPage, entityDefinitionId } = await resolveFlexiPageInfo({
    apiHost,
    sid,
    apiVersion,
    objectApiName: resolvedObject,
  });

  return {
    ok: true,
    data: {
      ...baseContext,
      apiHost,
      apiVersion,
      objectApiName: resolvedObject,
      entityDefinitionId,
      recordId: resolvedId,
      recordType,
      layoutId,
      layoutName,
      layoutFullName,
      flexiPage,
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
  void chrome.action.disable();
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
  void syncAllOpenTabs();

  chrome.runtime.onInstalled.addListener(() => {
    void chrome.action.disable();
    void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
    void syncAllOpenTabs();
  });

  chrome.action.onClicked.addListener((tab) => {
    if (typeof tab.id === 'number' && typeof tab.url === 'string' && isSalesforceUrl(tab.url)) {
      void toggleOverlayOnTab(tab.id).catch(() => undefined);
    }
  });

  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    const url = changeInfo.url ?? tab.url;
    if (changeInfo.url !== undefined || changeInfo.status === 'complete') {
      void syncTabAction(tabId, url);
    }
    if (changeInfo.url !== undefined && isSalesforceUrl(changeInfo.url)) {
      const urlMessage: ExtensionMessage = {
        type: 'PAGE_URL_CHANGED',
        payload: { url: changeInfo.url },
      };
      void chrome.tabs.sendMessage(tabId, urlMessage).catch(() => undefined);
    }
  });

  chrome.tabs.onActivated.addListener(({ tabId }) => {
    void chrome.tabs.get(tabId).then((tab) => syncTabAction(tabId, tab.url));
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
