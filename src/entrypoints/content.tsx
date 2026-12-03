import { render } from 'preact';
import {
  HIGHLIGHT_OVERLAY_ATTR,
  UI_OVERLAY_ATTR,
  createHighlightManager,
} from '@/lib/dom/highlight';
import { createObservationController } from '@/lib/dom/observation';
import {
  findNearestComponentFromPath,
  getScannedElement,
  scanDom,
  type ScanOutput,
} from '@/lib/dom/scanner';
import {
  isAckData,
  isPageContext,
  parseExtensionMessage,
  parseResultResponse,
  type AckResponse,
  type ExtensionMessage,
  type GetComponentsResponse,
} from '@/lib/messages';
import { SALESFORCE_MATCH_PATTERNS } from '@/lib/url';
import type { PageContext, ScanResult, ScannedComponent } from '@/types';
import { InspectorApp, type InspectorDataSource } from '@/ui/InspectorApp';
import inspectorCss from '@/ui/inspector.css?inline';

const MUTATION_DEBOUNCE_MS = 500;
const IDLE_CALLBACK_TIMEOUT_MS = 1000;
const INSPECT_MOVE_THROTTLE_MS = 50;
const PANEL_PORT_NAME = 'sfpi-panel';
const OVERLAY_HOST_TAG = 'sfpi-inspector-host';
const ISOLATED_KEY_EVENTS = ['keydown', 'keyup', 'keypress'] as const;

function computeScanSignature(result: ScanResult): string {
  const tags = result.components.map((c) => `${c.category}:${c.rawTag}`).join('|');
  return `${result.url}::${tags}`;
}

function isInspectorElement(node: Node): boolean {
  if (!(node instanceof Element)) {
    return false;
  }
  return (
    node.hasAttribute(HIGHLIGHT_OVERLAY_ATTR) ||
    node.hasAttribute(UI_OVERLAY_ATTR) ||
    node.closest(`[${HIGHLIGHT_OVERLAY_ATTR}], [${UI_OVERLAY_ATTR}]`) !== null
  );
}

function isOverlayMutation(mutations: readonly MutationRecord[]): boolean {
  for (const mutation of mutations) {
    if (isInspectorElement(mutation.target)) {
      continue;
    }

    let onlyOverlayNodes = mutation.addedNodes.length + mutation.removedNodes.length > 0;
    for (const node of mutation.addedNodes) {
      if (!isInspectorElement(node)) {
        onlyOverlayNodes = false;
        break;
      }
    }
    if (onlyOverlayNodes) {
      for (const node of mutation.removedNodes) {
        if (!isInspectorElement(node)) {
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
    let idleCallbackId: number | null = null;
    let isObserving = false;
    let pendingHiddenScan = false;

    // Subscribers for in-page floating overlay
    const updateSubscribers = new Set<{
      onComponentsUpdated: (result: ScanResult) => void;
      onUrlChanged: (url: string) => void;
      onComponentIdentified: (
        component: ScannedComponent | null,
        inspectCancelled?: boolean,
      ) => void;
    }>();

    // Floating overlay Shadow DOM state
    let overlayOpen = false;
    let overlayHost: HTMLElement | null = null;
    let overlayMountPoint: HTMLDivElement | null = null;

    // Interactive inspect mode state
    let inspectEnabled = false;
    let lastHoveredEl: Element | null = null;
    let lastInspectMoveAt = 0;
    let previousBodyCursor = '';

    function clearScheduledScan(): void {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      if (idleCallbackId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleCallbackId);
        idleCallbackId = null;
      }
    }

    function runScan(): ScanOutput {
      const output = scanDom(document.body, window.location.href);
      latestScan = output;
      lastSignature = computeScanSignature(output.result);
      return output;
    }

    function pushComponentsIfChanged(): void {
      if (!observation.hasConsumers()) {
        return;
      }
      const prevSignature = lastSignature;
      const output = runScan();
      if (lastSignature === prevSignature) {
        return;
      }

      for (const subscriber of updateSubscribers) {
        subscriber.onComponentsUpdated(output.result);
      }

      const updateMessage: ExtensionMessage = {
        type: 'COMPONENTS_UPDATED',
        payload: output.result,
      };
      void chrome.runtime.sendMessage(updateMessage).catch(() => undefined);
    }

    function runIdleScan(): void {
      if (!observation.hasConsumers()) {
        return;
      }
      if (document.visibilityState === 'hidden') {
        pendingHiddenScan = true;
        return;
      }
      if (typeof window.requestIdleCallback === 'function') {
        if (idleCallbackId !== null && typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleCallbackId);
        }
        idleCallbackId = window.requestIdleCallback(
          () => {
            idleCallbackId = null;
            if (!observation.hasConsumers()) {
              return;
            }
            if (document.visibilityState === 'hidden') {
              pendingHiddenScan = true;
              return;
            }
            pushComponentsIfChanged();
          },
          { timeout: IDLE_CALLBACK_TIMEOUT_MS },
        );
      } else {
        pushComponentsIfChanged();
      }
    }

    function scheduleScan(): void {
      if (!observation.hasConsumers()) {
        return;
      }
      if (document.visibilityState === 'hidden') {
        pendingHiddenScan = true;
        return;
      }
      pendingHiddenScan = false;
      clearScheduledScan();
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        runIdleScan();
      }, MUTATION_DEBOUNCE_MS);
    }

    function handleVisibilityChange(): void {
      if (document.visibilityState === 'hidden' || !observation.hasConsumers()) {
        return;
      }
      if (pendingHiddenScan || latestScan === null) {
        pendingHiddenScan = false;
        scheduleScan();
      }
    }

    const observer = new MutationObserver((mutations) => {
      if (isOverlayMutation(mutations)) {
        return;
      }
      scheduleScan();
    });

    function startObserving(): void {
      if (isObserving) {
        return;
      }
      isObserving = true;
      observer.observe(document.body, {
        childList: true,
        subtree: true,
      });
      window.addEventListener('popstate', scheduleScan);
      window.addEventListener('hashchange', scheduleScan);
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    function stopObserving(): void {
      isObserving = false;
      observer.disconnect();
      window.removeEventListener('popstate', scheduleScan);
      window.removeEventListener('hashchange', scheduleScan);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearScheduledScan();
      pendingHiddenScan = false;
      latestScan = null;
      lastSignature = '';
    }

    const observation = createObservationController({
      onStart: startObserving,
      onStop: stopObserving,
    });

    function handleHighlight(componentId: string, scrollIntoView: boolean): boolean {
      const scan = latestScan ?? runScan();
      const element = getScannedElement(scan, componentId);
      const meta = scan.result.components.find((c) => c.id === componentId);

      if (!observation.hasConsumers()) {
        latestScan = null;
        lastSignature = '';
      }

      if (element === undefined || !element.isConnected) {
        highlightManager.clear();
        return false;
      }

      highlightManager.highlight(element, {
        scrollIntoView,
        label: meta?.displayName ?? element.tagName.toLowerCase(),
      });
      return true;
    }

    function notifyComponentIdentified(
      component: ScannedComponent | null,
      inspectCancelled = false,
    ): void {
      for (const subscriber of updateSubscribers) {
        subscriber.onComponentIdentified(component, inspectCancelled);
      }
      const message: ExtensionMessage = {
        type: 'COMPONENT_IDENTIFIED',
        payload: {
          component,
          ...(inspectCancelled ? { inspectCancelled: true } : {}),
        },
      };
      void chrome.runtime.sendMessage(message).catch(() => undefined);
    }

    function isPathInsideInspector(path: readonly EventTarget[]): boolean {
      for (const target of path) {
        if (isInspectorElement(target as Node)) {
          return true;
        }
      }
      return false;
    }

    function handleInspectPointerMove(event: PointerEvent): void {
      if (!inspectEnabled) {
        return;
      }
      const now = performance.now();
      if (now - lastInspectMoveAt < INSPECT_MOVE_THROTTLE_MS) {
        return;
      }
      lastInspectMoveAt = now;

      const path = event.composedPath();
      if (isPathInsideInspector(path)) {
        if (lastHoveredEl !== null) {
          lastHoveredEl = null;
          highlightManager.clear();
        }
        return;
      }

      const match = findNearestComponentFromPath(path, latestScan ?? runScan());
      if (match === null) {
        if (lastHoveredEl !== null) {
          lastHoveredEl = null;
          highlightManager.clear();
        }
        return;
      }

      if (match.element !== lastHoveredEl) {
        lastHoveredEl = match.element;
        highlightManager.highlight(match.element, {
          scrollIntoView: false,
          label: match.component.displayName,
        });
      }
    }

    function handleInspectClick(event: MouseEvent): void {
      if (!inspectEnabled) {
        return;
      }
      const path = event.composedPath();
      if (isPathInsideInspector(path)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      const match = findNearestComponentFromPath(path, latestScan ?? runScan());
      if (match !== null) {
        lastHoveredEl = match.element;
        highlightManager.highlight(match.element, {
          scrollIntoView: false,
          label: match.component.displayName,
        });
        notifyComponentIdentified(match.component, false);
      }
    }

    function handleInspectKeyDown(event: KeyboardEvent): void {
      if (!inspectEnabled || event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setInspectMode(false);
      notifyComponentIdentified(null, true);
    }

    function setInspectMode(enabled: boolean): void {
      if (enabled === inspectEnabled) {
        return;
      }

      inspectEnabled = enabled;
      if (enabled) {
        observation.acquire();
        runScan();
        lastInspectMoveAt = 0;
        previousBodyCursor = document.body.style.cursor;
        document.body.style.cursor = 'crosshair';
        window.addEventListener('pointermove', handleInspectPointerMove, true);
        window.addEventListener('click', handleInspectClick, true);
        window.addEventListener('keydown', handleInspectKeyDown, true);
      } else {
        window.removeEventListener('pointermove', handleInspectPointerMove, true);
        window.removeEventListener('click', handleInspectClick, true);
        window.removeEventListener('keydown', handleInspectKeyDown, true);
        document.body.style.cursor = previousBodyCursor;
        lastHoveredEl = null;
        lastInspectMoveAt = 0;
        highlightManager.clear();
        observation.release();
      }
    }

    const overlayDataSource: InspectorDataSource = {
      getInitialUrl: () => Promise.resolve(window.location.href),

      scanCurrentPage: () => {
        try {
          const output = runScan();
          return Promise.resolve({ ok: true, data: output.result });
        } catch (error: unknown) {
          return Promise.resolve({
            ok: false,
            message: error instanceof Error ? error.message : 'Failed to scan Lightning DOM.',
          });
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
        handleHighlight(componentId, scrollIntoView);
      },

      clearHighlight: () => {
        highlightManager.clear();
      },

      setInspectMode: (enabled) => {
        setInspectMode(enabled);
      },

      subscribeUpdates: (handlers) => {
        const subscriber = {
          onComponentsUpdated: handlers.onComponentsUpdated,
          onUrlChanged: handlers.onUrlChanged,
          onComponentIdentified: handlers.onComponentIdentified,
        };
        updateSubscribers.add(subscriber);
        return () => {
          updateSubscribers.delete(subscriber);
        };
      },
    };

    function closeOverlay(): void {
      const wasOpen = overlayOpen;
      overlayOpen = false;
      setInspectMode(false);
      highlightManager.clear();
      if (overlayMountPoint !== null) {
        render(null, overlayMountPoint);
      }
      if (overlayHost !== null) {
        overlayHost.remove();
        overlayHost = null;
        overlayMountPoint = null;
      }
      if (wasOpen) {
        observation.release();
      }
    }

    function openOverlay(): void {
      if (overlayOpen && overlayHost !== null && overlayHost.isConnected) {
        return;
      }

      closeOverlay();
      overlayOpen = true;
      observation.acquire();

      const host = document.createElement(OVERLAY_HOST_TAG);
      host.setAttribute(UI_OVERLAY_ATTR, 'true');
      host.style.position = 'fixed';
      host.style.top = '0';
      host.style.left = '0';
      host.style.width = '0';
      host.style.height = '0';
      host.style.zIndex = '2147483646';
      host.style.pointerEvents = 'none';

      const shadow = host.attachShadow({ mode: 'open' });

      for (const eventName of ISOLATED_KEY_EVENTS) {
        shadow.addEventListener(eventName, (event) => {
          event.stopPropagation();
        });
      }

      if (typeof CSSStyleSheet !== 'undefined' && 'adoptedStyleSheets' in shadow) {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(inspectorCss);
        shadow.adoptedStyleSheets = [sheet];
      } else {
        const styleEl = document.createElement('style');
        styleEl.textContent = inspectorCss;
        shadow.appendChild(styleEl);
      }

      const mountPoint = document.createElement('div');
      shadow.appendChild(mountPoint);

      document.body.appendChild(host);
      overlayHost = host;
      overlayMountPoint = mountPoint;

      render(
        <InspectorApp mode="overlay" dataSource={overlayDataSource} onClose={closeOverlay} />,
        mountPoint,
      );
    }

    function toggleOverlay(): boolean {
      if (overlayOpen && overlayHost !== null && overlayHost.isConnected) {
        closeOverlay();
      } else {
        openOverlay();
      }
      return overlayOpen;
    }

    chrome.runtime.onConnect.addListener((port) => {
      if (port.name !== PANEL_PORT_NAME) {
        return;
      }
      let released = false;
      observation.acquire();
      port.onDisconnect.addListener(() => {
        if (released) {
          return;
        }
        released = true;
        observation.release();
      });
    });

    ctx.onInvalidated(() => {
      closeOverlay();
      observation.forceStop();
      stopObserving();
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

        if (parsed.data.type === 'TOGGLE_OVERLAY') {
          toggleOverlay();
          sendResponse({ ok: true, data: { ok: true } });
          return false;
        }

        if (parsed.data.type === 'PAGE_URL_CHANGED') {
          const nextUrl = parsed.data.payload.url;
          if (observation.hasConsumers()) {
            for (const subscriber of updateSubscribers) {
              subscriber.onUrlChanged(nextUrl);
            }
            scheduleScan();
          }
          sendResponse({ ok: true, data: { ok: true } });
          return false;
        }

        if (parsed.data.type === 'GET_COMPONENTS') {
          try {
            const output = runScan();
            sendResponse({ ok: true, data: output.result });
            if (!observation.hasConsumers()) {
              latestScan = null;
              lastSignature = '';
            }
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
          const highlighted = handleHighlight(componentId, scrollIntoView ?? false);

          if (!highlighted) {
            sendResponse({
              ok: false,
              error: {
                code: 'NOT_FOUND',
                message: 'Component element is no longer attached to the DOM.',
              },
            });
            return false;
          }

          sendResponse({ ok: true, data: { ok: true } });
          return false;
        }

        if (parsed.data.type === 'CLEAR_HIGHLIGHT') {
          highlightManager.clear();
          sendResponse({ ok: true, data: { ok: true } });
          return false;
        }

        if (parsed.data.type === 'SET_INSPECT_MODE') {
          setInspectMode(parsed.data.payload.enabled);
          sendResponse({ ok: true, data: { ok: true } });
          return false;
        }

        return false;
      },
    );
  },
});
