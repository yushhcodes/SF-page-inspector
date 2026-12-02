import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ComponentList } from '@/entrypoints/sidepanel/components/ComponentList';
import { ExportButton } from '@/entrypoints/sidepanel/components/ExportButton';
import { FilterBar } from '@/entrypoints/sidepanel/components/FilterBar';
import { PageHeader } from '@/entrypoints/sidepanel/components/PageHeader';
import {
  countGroupsByFilterCategory,
  filterGroupedComponents,
  groupComponents,
  type FilterCategory,
} from '@/lib/dom/categorize';
import {
  isAckData,
  isPageContext,
  isScanResult,
  parseExtensionMessage,
  parseResultResponse,
} from '@/lib/messages';
import { isSalesforceUrl } from '@/lib/url';
import type { PageContext, ScanResult } from '@/types';

type ComponentsState =
  | { status: 'loading' }
  | { status: 'ready'; result: ScanResult }
  | { status: 'error'; message: string };

interface PanelSnapshot {
  tabId: number | null;
  tabUrl: string | null;
  componentsState: ComponentsState;
  pageContext: PageContext | null;
}

async function fetchPageContextForUrl(tabUrl: string): Promise<PageContext | null> {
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
}

async function fetchActiveTabData(): Promise<PanelSnapshot> {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (activeTab === undefined || typeof activeTab.id !== 'number') {
    return {
      tabId: null,
      tabUrl: null,
      componentsState: { status: 'error', message: 'No active browser tab found.' },
      pageContext: null,
    };
  }

  if (typeof activeTab.url !== 'string' || !isSalesforceUrl(activeTab.url)) {
    return {
      tabId: activeTab.id,
      tabUrl: activeTab.url ?? null,
      componentsState: {
        status: 'error',
        message: 'Open a Salesforce Lightning page to inspect its anatomy.',
      },
      pageContext: null,
    };
  }

  const tabId = activeTab.id;
  const tabUrl = activeTab.url;

  const [componentsResult, contextResult] = await Promise.all([
    chrome.tabs
      .sendMessage(tabId, { type: 'GET_COMPONENTS' })
      .then((raw: unknown): ComponentsState => {
        const parsed = parseResultResponse(raw, isScanResult);
        if (!parsed.ok) {
          return { status: 'error', message: parsed.error.message };
        }
        return { status: 'ready', result: parsed.data };
      })
      .catch((): ComponentsState => {
        return {
          status: 'error',
          message:
            'Could not connect to the Salesforce page content script. Try refreshing the Lightning tab.',
        };
      }),
    fetchPageContextForUrl(tabUrl),
  ]);

  return {
    tabId,
    tabUrl,
    componentsState: componentsResult,
    pageContext: contextResult,
  };
}

export function App() {
  const [componentsState, setComponentsState] = useState<ComponentsState>({ status: 'loading' });
  const [pageContext, setPageContext] = useState<PageContext | null>(null);
  const [contextLoading, setContextLoading] = useState<boolean>(true);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<FilterCategory | 'all'>('all');

  const activeTabIdRef = useRef<number | null>(null);
  const activeTabUrlRef = useRef<string | null>(null);
  const navTimerRef = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    setComponentsState({ status: 'loading' });
    setContextLoading(true);
    const snapshot = await fetchActiveTabData();
    activeTabIdRef.current = snapshot.tabId;
    activeTabUrlRef.current = snapshot.tabUrl;
    setComponentsState(snapshot.componentsState);
    setPageContext(snapshot.pageContext);
    setContextLoading(false);
  }, []);

  const clearCache = useCallback(async () => {
    setCacheNotice(null);
    try {
      const raw: unknown = await chrome.runtime.sendMessage({ type: 'CLEAR_CACHE' });
      const parsed = parseResultResponse(raw, isAckData);
      if (parsed.ok) {
        setCacheNotice('Cache cleared');
        await refresh();
      } else {
        setCacheNotice(parsed.error.message);
      }
    } catch {
      setCacheNotice('Failed to clear cache.');
    }
  }, [refresh]);

  const sendHighlight = useCallback((componentId: string, scrollIntoView: boolean) => {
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
  }, []);

  const clearHighlight = useCallback(() => {
    const tabId = activeTabIdRef.current;
    if (tabId === null) {
      return;
    }
    void chrome.tabs.sendMessage(tabId, { type: 'CLEAR_HIGHLIGHT' }).catch(() => undefined);
  }, []);

  useEffect(() => {
    void refresh();

    const handleRuntimeMessage = (
      rawMessage: unknown,
      sender: chrome.runtime.MessageSender,
    ): void => {
      const parsed = parseExtensionMessage(rawMessage);
      if (!parsed.ok || parsed.data.type !== 'COMPONENTS_UPDATED') {
        return;
      }
      if (
        sender.tab?.id !== undefined &&
        activeTabIdRef.current !== null &&
        sender.tab.id !== activeTabIdRef.current
      ) {
        return;
      }

      const updatedScan = parsed.data.payload;
      setComponentsState({ status: 'ready', result: updatedScan });

      if (updatedScan.url !== activeTabUrlRef.current && isSalesforceUrl(updatedScan.url)) {
        activeTabUrlRef.current = updatedScan.url;
        setContextLoading(true);
        void fetchPageContextForUrl(updatedScan.url).then((nextContext) => {
          setPageContext(nextContext);
          setContextLoading(false);
        });
      }
    };

    const handleTabUpdated = (tabId: number, changeInfo: chrome.tabs.OnUpdatedInfo): void => {
      if (tabId !== activeTabIdRef.current) {
        return;
      }
      if (changeInfo.url !== undefined && changeInfo.url !== activeTabUrlRef.current) {
        activeTabUrlRef.current = changeInfo.url;
        if (navTimerRef.current !== null) {
          window.clearTimeout(navTimerRef.current);
        }
        navTimerRef.current = window.setTimeout(() => {
          navTimerRef.current = null;
          void refresh();
        }, 180);
      }
    };

    const handleTabActivated = (): void => {
      void refresh();
    };

    chrome.runtime.onMessage.addListener(handleRuntimeMessage);
    chrome.tabs.onUpdated.addListener(handleTabUpdated);
    chrome.tabs.onActivated.addListener(handleTabActivated);

    return () => {
      chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
      chrome.tabs.onUpdated.removeListener(handleTabUpdated);
      chrome.tabs.onActivated.removeListener(handleTabActivated);
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
      clearHighlight();
    };
  }, [clearHighlight, refresh]);

  const scanResult = componentsState.status === 'ready' ? componentsState.result : null;

  const grouped = useMemo(
    () => (scanResult !== null ? groupComponents(scanResult.components) : []),
    [scanResult],
  );

  const countsByCategory = useMemo(() => countGroupsByFilterCategory(grouped), [grouped]);

  const filteredComponents = useMemo(
    () =>
      filterGroupedComponents(grouped, {
        searchQuery,
        activeCategory,
      }),
    [activeCategory, grouped, searchQuery],
  );

  return (
    <main class="panel">
      <header class="panel-header">
        <div>
          <h1 class="panel-title">SF Page Inspector</h1>
          <p class="panel-subtitle">Lightning page anatomy</p>
        </div>
        <div class="header-actions">
          <button
            type="button"
            class="btn btn-secondary"
            onClick={() => void clearCache()}
            disabled={contextLoading}
            title="Clear cached layout metadata"
          >
            Clear cache
          </button>
          <button
            type="button"
            class="btn"
            onClick={() => void refresh()}
            disabled={componentsState.status === 'loading'}
          >
            {componentsState.status === 'loading' ? 'Scanning…' : 'Rescan'}
          </button>
        </div>
      </header>

      {cacheNotice !== null && (
        <div class="cache-notice" role="status" aria-live="polite">
          {cacheNotice}
        </div>
      )}

      <PageHeader context={pageContext} loading={contextLoading} />

      {componentsState.status === 'loading' && (
        <div class="status-banner" role="status" aria-live="polite" aria-busy="true">
          Scanning Lightning page DOM…
        </div>
      )}

      {componentsState.status === 'error' && (
        <div class="status-banner error" role="alert">
          {componentsState.message}
        </div>
      )}

      {componentsState.status === 'ready' && (
        <>
          <FilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            totalUnique={grouped.length}
            countsByCategory={countsByCategory}
          />

          <div class="summary-bar summary-with-export">
            <span>
              {filteredComponents.length} of {grouped.length} unique (
              {scanResult?.components.length ?? 0} instances)
              {componentsState.result.truncated ? ' · scan limit reached' : ''}
            </span>
            <ExportButton
              pageContext={pageContext}
              scanResult={scanResult}
              disabled={scanResult === null}
            />
          </div>

          <ComponentList
            components={filteredComponents}
            totalBeforeFilter={grouped.length}
            onResetFilters={() => {
              setSearchQuery('');
              setActiveCategory('all');
            }}
            onHoverComponent={(id) => {
              sendHighlight(id, false);
            }}
            onLeaveComponent={clearHighlight}
            onSelectComponent={(id) => {
              sendHighlight(id, true);
            }}
          />
        </>
      )}
    </main>
  );
}
