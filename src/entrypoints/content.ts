import { HIGHLIGHT_OVERLAY_ATTR, createHighlightManager } from '@/lib/dom/highlight';
import { scanDom, type ScanOutput } from '@/lib/dom/scanner';
import {
  parseExtensionMessage,
  type AckResponse,
  type ExtensionMessage,
  type GetComponentsResponse,
} from '@/lib/messages';
import { SALESFORCE_MATCH_PATTERNS } from '@/lib/url';
import type { ScanResult } from '@/types';

const MUTATION_DEBOUNCE_MS = 250;

function computeScanSignature(result: ScanResult): string {
  const tags = result.components.map((c) => `${c.category}:${c.rawTag}`).join('|');
  return `${result.url}::${tags}`;
}

function isOverlayMutation(mutations: readonly MutationRecord[]): boolean {
  for (const mutation of mutations) {
    const targetEl = mutation.target instanceof Element ? mutation.target : null;
    if (targetEl !== null && targetEl.closest(`[${HIGHLIGHT_OVERLAY_ATTR}]`) !== null) {
      continue;
    }

    let onlyOverlayNodes = mutation.addedNodes.length + mutation.removedNodes.length > 0;
    for (const node of mutation.addedNodes) {
      if (!(node instanceof Element) || !node.hasAttribute(HIGHLIGHT_OVERLAY_ATTR)) {
        onlyOverlayNodes = false;
        break;
      }
    }
    if (onlyOverlayNodes) {
      for (const node of mutation.removedNodes) {
        if (!(node instanceof Element) || !node.hasAttribute(HIGHLIGHT_OVERLAY_ATTR)) {
          onlyOverlayNodes = false;
          break;
        }
      }
    }

    if (!onlyOverlayNodes) {
      return false;
    }
  }
  return true;
}

export default defineContentScript({
  matches: [...SALESFORCE_MATCH_PATTERNS],
  runAt: 'document_idle',
  main(ctx) {
    const highlightManager = createHighlightManager(document);
    let latestScan: ScanOutput | null = null;
    let lastSignature = '';
    let debounceTimer: number | null = null;

    function runScan(): ScanOutput {
      const output = scanDom(document.body, window.location.href);
      latestScan = output;
      lastSignature = computeScanSignature(output.result);
      return output;
    }

    function pushComponentsIfChanged(): void {
      const prevSignature = lastSignature;
      const output = runScan();
      if (lastSignature === prevSignature) {
        return;
      }

      const updateMessage: ExtensionMessage = {
        type: 'COMPONENTS_UPDATED',
        payload: output.result,
      };
      void chrome.runtime.sendMessage(updateMessage).catch(() => undefined);
    }

    function scheduleScan(): void {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        pushComponentsIfChanged();
      }, MUTATION_DEBOUNCE_MS);
    }

    const observer = new MutationObserver((mutations) => {
      if (isOverlayMutation(mutations)) {
        return;
      }
      scheduleScan();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    window.addEventListener('popstate', scheduleScan);
    window.addEventListener('hashchange', scheduleScan);

    ctx.onInvalidated(() => {
      observer.disconnect();
      window.removeEventListener('popstate', scheduleScan);
      window.removeEventListener('hashchange', scheduleScan);
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      highlightManager.clear();
    });

    chrome.runtime.onMessage.addListener(
      (
        rawMessage: unknown,
        _sender: chrome.runtime.MessageSender,
        sendResponse: (response: GetComponentsResponse | AckResponse) => void,
      ) => {
        const parsed = parseExtensionMessage(rawMessage);
        if (!parsed.ok) {
          sendResponse({ ok: false, error: parsed.error });
          return false;
        }

        if (parsed.data.type === 'GET_COMPONENTS') {
          try {
            const output = runScan();
            sendResponse({ ok: true, data: output.result });
          } catch (error: unknown) {
            sendResponse({
              ok: false,
              error: {
                code: 'UNEXPECTED_ERROR',
                message: error instanceof Error ? error.message : 'Failed to scan Lightning DOM.',
              },
            });
          }
          return false;
        }

        if (parsed.data.type === 'HIGHLIGHT') {
          const { componentId, scrollIntoView } = parsed.data.payload;
          const scan = latestScan ?? runScan();
          const element = scan.elementsById.get(componentId);
          const meta = scan.result.components.find((c) => c.id === componentId);

          if (element === undefined || !element.isConnected) {
            highlightManager.clear();
            sendResponse({
              ok: false,
              error: {
                code: 'NOT_FOUND',
                message: 'Component element is no longer attached to the DOM.',
              },
            });
            return false;
          }

          highlightManager.highlight(element, {
            scrollIntoView: scrollIntoView ?? false,
            label: meta?.displayName ?? element.tagName.toLowerCase(),
          });
          sendResponse({ ok: true, data: { ok: true } });
          return false;
        }

        if (parsed.data.type === 'CLEAR_HIGHLIGHT') {
          highlightManager.clear();
          sendResponse({ ok: true, data: { ok: true } });
          return false;
        }

        return false;
      },
    );
  },
});
