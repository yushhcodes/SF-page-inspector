import { useMemo, useRef } from 'preact/hooks';
import {
  isAckData,
  isPageContext,
  isScanResult,
  parseExtensionMessage,
  parseResultResponse,
} from '@/lib/messages';
import { isSalesforceUrl } from '@/lib/url';
import type { PageContext } from '@/types';
import { InspectorApp, type InspectorDataSource } from '@/ui/InspectorApp';

const PANEL_PORT_NAME = 'sfpi-panel';

export function App() {
  const activeTabIdRef = useRef<number | null>(null);
  const activeTabUrlRef = useRef<string | null>(null);
  const panelPortRef = useRef<chrome.runtime.Port | null>(null);
  const connectedTabIdRef = useRef<number | null>(null);

  const dataSource = useMemo<InspectorDataSource>(() => {
    const disconnectPanelPort = (): void => {
      const port = panelPortRef.current;
      panelPortRef.current = null;
      connectedTabIdRef.current = null;
      if (port !== null) {
        try {
          port.disconnect();
        } catch {
          // Ignore errors when disconnecting an already closed port
        }
      }
    };

    const syncPanelPort = (tabId: number | null, tabUrl: string | null): void => {
      if (tabId === null || tabUrl === null || !isSalesforceUrl(tabUrl)) {
        disconnectPanelPort();
        return;
      }
      if (connectedTabIdRef.current === tabId && panelPortRef.current !== null) {
        return;
      }

      disconnectPanelPort();
      try {
        const port = chrome.tabs.connect(tabId, { name: PANEL_PORT_NAME });
        panelPortRef.current = port;
        connectedTabIdRef.current = tabId;
        port.onDisconnect.addListener(() => {
          const disconnectReason = chrome.runtime.lastError?.message;
          if (disconnectReason !== undefined || panelPortRef.current === port) {
            if (panelPortRef.current === port) {
              panelPortRef.current = null;
              connectedTabIdRef.current = null;
            }
          }
        });
      } catch {
        panelPortRef.current = null;
        connectedTabIdRef.current = null;
      }
    };

    return {
      getInitialUrl: async () => {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab === undefined || typeof activeTab.id !== 'number') {
          activeTabIdRef.current = null;
          activeTabUrlRef.current = null;
          disconnectPanelPort();
          return null;
        }
        activeTabIdRef.current = activeTab.id;
        activeTabUrlRef.current = activeTab.url ?? null;
        syncPanelPort(activeTab.id, activeTab.url ?? null);
        return activeTab.url ?? null;
      },

      scanCurrentPage: async () => {
        const tabId = activeTabIdRef.current;
        if (tabId === null) {
          return { ok: false, message: 'No active browser tab found.' };
        }
        syncPanelPort(tabId, activeTabUrlRef.current);
        try {
          const raw: unknown = await chrome.tabs.sendMessage(tabId, { type: 'GET_COMPONENTS' });
          const parsed = parseResultResponse(raw, isScanResult);
          if (!parsed.ok) {
            return { ok: false, message: parsed.error.message };
          }
          return { ok: true, data: parsed.data };
        } catch {
          return {
            ok: false,
            message:
              'Could not connect to the Salesforce page content script. Try refreshing the Lightning tab.',
          };
        }
      },

      fetchPageContext: async (tabUrl: string): Promise<PageContext | null> => {
        try {
          const raw: unknown = await chrome.runtime.sendMessage({
            type: 'GET_PAGE_CONTEXT',
            payload: { tabUrl },
          });
          const parsed = parseResultResponse(raw, isPageContext);
          return parsed.ok ? parsed.data : null;
        } catch {
          return null;
        }
      },

      clearCache: async () => {
        try {
          const raw: unknown = await chrome.runtime.sendMessage({ type: 'CLEAR_CACHE' });
          const parsed = parseResultResponse(raw, isAckData);
          if (parsed.ok) {
            return { ok: true };
          }
          return { ok: false, message: parsed.error.message };
        } catch {
          return { ok: false, message: 'Failed to clear cache.' };
        }
      },

      highlight: (componentId, scrollIntoView) => {
        const tabId = activeTabIdRef.current;
        if (tabId === null) {
          return;
        }
        void chrome.tabs
          .sendMessage(tabId, {
            type: 'HIGHLIGHT',
            payload: { componentId, scrollIntoView },
          })
          .catch(() => undefined);
      },

      clearHighlight: () => {
        const tabId = activeTabIdRef.current;
        if (tabId === null) {
          return;
        }
        void chrome.tabs.sendMessage(tabId, { type: 'CLEAR_HIGHLIGHT' }).catch(() => undefined);
      },

      setInspectMode: (enabled) => {
        const tabId = activeTabIdRef.current;
        if (tabId === null) {
          return;
        }
        void chrome.tabs
          .sendMessage(tabId, { type: 'SET_INSPECT_MODE', payload: { enabled } })
          .catch(() => undefined);
      },

      subscribeUpdates: (handlers) => {
        let navTimer: number | null = null;

        const handleRuntimeMessage = (
          rawMessage: unknown,
          sender: chrome.runtime.MessageSender,
        ): void => {
          const parsed = parseExtensionMessage(rawMessage);
          if (!parsed.ok) {
            return;
          }
          if (
            sender.tab?.id !== undefined &&
            activeTabIdRef.current !== null &&
            sender.tab.id !== activeTabIdRef.current
          ) {
            return;
          }
          if (parsed.data.type === 'COMPONENTS_UPDATED') {
            handlers.onComponentsUpdated(parsed.data.payload);
            return;
          }
          if (parsed.data.type === 'COMPONENT_IDENTIFIED') {
            handlers.onComponentIdentified(
              parsed.data.payload.component,
              parsed.data.payload.inspectCancelled,
            );
          }
        };

        const handleTabUpdated = (tabId: number, changeInfo: chrome.tabs.OnUpdatedInfo): void => {
          if (tabId !== activeTabIdRef.current) {
            return;
          }
          if (changeInfo.status === 'complete' && panelPortRef.current === null) {
            syncPanelPort(tabId, changeInfo.url ?? activeTabUrlRef.current);
          }
          if (changeInfo.url !== undefined && changeInfo.url !== activeTabUrlRef.current) {
            activeTabUrlRef.current = changeInfo.url;
            if (!isSalesforceUrl(changeInfo.url)) {
              disconnectPanelPort();
            }
            if (navTimer !== null) {
              window.clearTimeout(navTimer);
            }
            navTimer = window.setTimeout(() => {
              navTimer = null;
              if (changeInfo.url !== undefined && isSalesforceUrl(changeInfo.url)) {
                handlers.onUrlChanged(changeInfo.url);
              } else {
                handlers.onFullRefresh();
              }
            }, 180);
          }
        };

        const handleTabActivated = (): void => {
          disconnectPanelPort();
          handlers.onFullRefresh();
        };

        chrome.runtime.onMessage.addListener(handleRuntimeMessage);
        chrome.tabs.onUpdated.addListener(handleTabUpdated);
        chrome.tabs.onActivated.addListener(handleTabActivated);

        return () => {
          disconnectPanelPort();
          chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
          chrome.tabs.onUpdated.removeListener(handleTabUpdated);
          chrome.tabs.onActivated.removeListener(handleTabActivated);
          if (navTimer !== null) {
            window.clearTimeout(navTimer);
          }
        };
      },
    };
  }, []);

  return <InspectorApp mode="panel" dataSource={dataSource} />;
}
