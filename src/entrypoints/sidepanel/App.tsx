import { useCallback, useEffect, useState } from 'preact/hooks';
import { PageHeader } from '@/entrypoints/sidepanel/components/PageHeader';
import { getCategoryLabel } from '@/lib/dom/categorize';
import { isAckData, isPageContext, isScanResult, parseResultResponse } from '@/lib/messages';
import { isSalesforceUrl } from '@/lib/url';
import type { PageContext, ScanResult } from '@/types';

type ComponentsState =
  | { status: 'loading' }
  | { status: 'ready'; result: ScanResult }
  | { status: 'error'; message: string };

interface PanelSnapshot {
  componentsState: ComponentsState;
  pageContext: PageContext | null;
  contextLoading: boolean;
}

async function fetchActiveTabData(): Promise<PanelSnapshot> {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (activeTab === undefined || typeof activeTab.id !== 'number') {
    return {
      componentsState: { status: 'error', message: 'No active browser tab found.' },
      pageContext: null,
      contextLoading: false,
    };
  }

  if (typeof activeTab.url !== 'string' || !isSalesforceUrl(activeTab.url)) {
    return {
      componentsState: {
        status: 'error',
        message: 'Open a Salesforce Lightning page to inspect its anatomy.',
      },
      pageContext: null,
      contextLoading: false,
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
    chrome.runtime
      .sendMessage({ type: 'GET_PAGE_CONTEXT', payload: { tabUrl } })
      .then((raw: unknown): PageContext | null => {
        const parsed = parseResultResponse(raw, isPageContext);
        return parsed.ok ? parsed.data : null;
      })
      .catch((): null => null),
  ]);

  return {
    componentsState: componentsResult,
    pageContext: contextResult,
    contextLoading: false,
  };
}

export function App() {
  const [componentsState, setComponentsState] = useState<ComponentsState>({ status: 'loading' });
  const [pageContext, setPageContext] = useState<PageContext | null>(null);
  const [contextLoading, setContextLoading] = useState<boolean>(true);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setComponentsState({ status: 'loading' });
    setContextLoading(true);
    const snapshot = await fetchActiveTabData();
    setComponentsState(snapshot.componentsState);
    setPageContext(snapshot.pageContext);
    setContextLoading(snapshot.contextLoading);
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

  useEffect(() => {
    void refresh();
  }, [refresh]);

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
        <div class="cache-notice" role="status">
          {cacheNotice}
        </div>
      )}

      <PageHeader context={pageContext} loading={contextLoading} />

      {componentsState.status === 'loading' && (
        <div class="status-banner" role="status">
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
          <div class="summary-bar">
            Found {componentsState.result.components.length} component instance
            {componentsState.result.components.length === 1 ? '' : 's'}
            {componentsState.result.truncated ? ' (scan limit reached)' : ''}
          </div>
          {componentsState.result.components.length === 0 ? (
            <div class="status-banner">
              No Lightning or Aura components were detected on this page.
            </div>
          ) : (
            <ul class="raw-list">
              {componentsState.result.components.map((component) => (
                <li key={component.id} class="raw-row">
                  <div class="raw-row-main">
                    <span class="raw-name">{component.displayName}</span>
                    <span class="badge">{getCategoryLabel(component.category)}</span>
                  </div>
                  <div class="raw-meta">
                    &lt;{component.rawTag}&gt;
                    {component.inShadowDom ? ' · shadowRoot' : ''}
                    {` · depth ${String(component.depth)}`}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
