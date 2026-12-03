export const HIGHLIGHT_OVERLAY_ATTR = 'data-sfpi-overlay';
export const UI_OVERLAY_ATTR = 'data-sfpi-ui';

export interface HighlightOptions {
  scrollIntoView?: boolean;
  label?: string;
}

export interface HighlightManager {
  highlight: (element: Element, options?: HighlightOptions) => boolean;
  clear: () => void;
  isActive: () => boolean;
}

/**
 * Creates a non-destructive fixed-position highlight overlay controller for a document.
 */
export function createHighlightManager(doc: Document): HighlightManager {
  let overlayEl: HTMLDivElement | null = null;
  let labelEl: HTMLDivElement | null = null;

  function ensureOverlay(): { overlay: HTMLDivElement; label: HTMLDivElement } {
    if (overlayEl !== null && labelEl !== null && overlayEl.isConnected) {
      return { overlay: overlayEl, label: labelEl };
    }

    const overlay = doc.createElement('div');
    overlay.setAttribute(HIGHLIGHT_OVERLAY_ATTR, 'true');
    overlay.style.position = 'fixed';
    overlay.style.pointerEvents = 'none';
    overlay.style.zIndex = '2147483647';
    overlay.style.border = '2px solid #0176d3';
    overlay.style.backgroundColor = 'rgba(1, 118, 211, 0.12)';
    overlay.style.borderRadius = '4px';
    overlay.style.boxSizing = 'border-box';
    overlay.style.transition = 'all 80ms ease-out';

    const label = doc.createElement('div');
    label.style.position = 'absolute';
    label.style.top = '-22px';
    label.style.left = '0';
    label.style.padding = '2px 6px';
    label.style.borderRadius = '4px';
    label.style.backgroundColor = '#0176d3';
    label.style.color = '#ffffff';
    label.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
    label.style.fontSize = '11px';
    label.style.lineHeight = '14px';
    label.style.whiteSpace = 'nowrap';
    label.style.boxShadow = '0 2px 6px rgba(0, 0, 0, 0.2)';

    overlay.appendChild(label);
    doc.body.appendChild(overlay);

    overlayEl = overlay;
    labelEl = label;
    return { overlay, label };
  }

  function clear(): void {
    if (overlayEl !== null) {
      overlayEl.remove();
      overlayEl = null;
      labelEl = null;
    }
  }

  function highlight(element: Element, options: HighlightOptions = {}): boolean {
    if (!element.isConnected) {
      clear();
      return false;
    }

    if (options.scrollIntoView === true && typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }

    const rect = element.getBoundingClientRect();
    const { overlay, label } = ensureOverlay();

    overlay.style.top = `${String(Math.max(0, rect.top))}px`;
    overlay.style.left = `${String(Math.max(0, rect.left))}px`;
    overlay.style.width = `${String(Math.max(4, rect.width))}px`;
    overlay.style.height = `${String(Math.max(4, rect.height))}px`;

    const displayLabel = options.label ?? element.tagName.toLowerCase();
    label.textContent = displayLabel;
    label.style.top = rect.top < 24 ? '2px' : '-22px';

    return true;
  }

  function isActive(): boolean {
    return overlayEl !== null && overlayEl.isConnected;
  }

  return {
    highlight,
    clear,
    isActive,
  };
}
