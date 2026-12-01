import { useCallback, useEffect, useState } from 'preact/hooks';
import { getCategoryLabel } from '@/lib/dom/categorize';
import { isScanResult, parseResultResponse } from '@/lib/messages';
import { isSalesforceUrl } from '@/lib/url';
import type { ScanResult } from '@/types';

type PanelState =
  | { status: 'loading' }
  | { status: 'ready'; result: ScanResult }
  | { status: 'error'; message: string };

async function queryActiveTabComponents(): Promise<PanelState> {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (activeTab === undefined || typeof activeTab.id !== 'number') {
    return { status: 'error', message: 'No active browser tab found.' };
  }

  if (typeof activeTab.url !== 'string' || !isSalesforceUrl(activeTab.url)) {
    return {
      status: 'error',
      message: 'Open a Salesforce Lightning page to inspect its components.',
    };
  }

  try {
    const rawResponse: unknown = await chrome.tabs.sendMessage(activeTab.id, {
      type: 'GET_COMPONENTS',
    });
    const parsed = parseResultResponse(rawResponse, isScanResult);
    if (!parsed.ok) {
      return { status: 'error', message: parsed.error.message };
    }
    return { status: 'ready', result: parsed.data };
  } catch {
    return {
      status: 'error',
      message:
        'Could not connect to the Salesforce page content script. Try refreshing the Lightning tab.',
    };
  }
}

export function App() {
  const [state, setState] = useState<PanelState>({ status: 'loading' });

  const refresh = useCallback(async () => {
    setState({ status: 'loading' });
    const nextState = await queryActiveTabComponents();
    setState(nextState);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <main class="panel">
      <header class="panel-header">
        <div>
          <h1 class="panel-title">SF Page Inspector</h1>
          <p class="panel-subtitle">
            {state.status === 'ready' ? state.result.url : 'Lightning page anatomy'}
          </p>
        </div>
        <button
          type="button"
          class="btn"
          onClick={() => void refresh()}
          disabled={state.status === 'loading'}
        >
          {state.status === 'loading' ? 'Scanning…' : 'Rescan'}
        </button>
      </header>

      {state.status === 'loading' && (
        <div class="status-banner" role="status">
          Scanning Lightning page DOM…
        </div>
      )}

      {state.status === 'error' && (
        <div class="status-banner error" role="alert">
          {state.message}
        </div>
      )}

      {state.status === 'ready' && (
        <>
          <div class="summary-bar">
            Found {state.result.components.length} component instance
            {state.result.components.length === 1 ? '' : 's'}
            {state.result.truncated ? ' (scan limit reached)' : ''}
          </div>
          {state.result.components.length === 0 ? (
            <div class="status-banner">
              No Lightning or Aura components were detected on this page.
            </div>
          ) : (
            <ul class="raw-list">
              {state.result.components.map((component) => (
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
