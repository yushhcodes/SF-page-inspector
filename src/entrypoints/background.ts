import { isSalesforceUrl } from '@/lib/url';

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
});
