import { parseExtensionMessage, type GetPageContextResponse } from '@/lib/messages';
import { resolveApiHost, resolveSalesforceSession } from '@/lib/salesforce/session';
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

  return {
    ok: true,
    data: {
      ...baseContext,
      apiHost,
      apiVersion,
      objectApiName: recordResult.data.objectApiName,
      recordId: recordResult.data.recordId,
      recordType: recordResult.data.recordType,
      layoutId: recordResult.data.layoutId,
    },
  };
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
      sendResponse: (response: GetPageContextResponse) => void,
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

      return false;
    },
  );
});
