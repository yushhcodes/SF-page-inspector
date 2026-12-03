import { categorizeComponent } from '@/lib/dom/categorize';
import { HIGHLIGHT_OVERLAY_ATTR, UI_OVERLAY_ATTR } from '@/lib/dom/highlight';
import { parseAuraComponentName, parseComponentTagName } from '@/lib/dom/naming';
import type { ScanResult, ScannedComponent } from '@/types';

export interface ScanOptions {
  maxDepth?: number;
  maxComponents?: number;
}

export interface ScanOutput {
  result: ScanResult;
  elementsById: Map<string, Element>;
}

const DEFAULT_MAX_DEPTH = 60;
const DEFAULT_MAX_COMPONENTS = 5000;

function isSlotElement(el: Element): el is HTMLSlotElement {
  return (
    el.tagName.toUpperCase() === 'SLOT' &&
    typeof (el as Partial<HTMLSlotElement>).assignedElements === 'function'
  );
}

function getAuraMetadata(
  el: Element,
  parentHasAuraMarker: boolean,
): { isAura: boolean; auraClass: string | null; auraRenderedBy: string | null } {
  const auraClass = el.getAttribute('data-aura-class');
  const auraRenderedBy = el.getAttribute('data-aura-rendered-by');

  if (auraClass !== null && auraClass.trim().length > 0) {
    return { isAura: true, auraClass, auraRenderedBy };
  }

  if (!parentHasAuraMarker && auraRenderedBy !== null && auraRenderedBy.trim().length > 0) {
    return { isAura: true, auraClass: null, auraRenderedBy };
  }

  return { isAura: false, auraClass: null, auraRenderedBy: null };
}

/**
 * Scans a DOM root (recursing into open shadow roots and slotted elements)
 * and returns both serializable component metadata and element references for highlighting.
 */
export function scanDom(
  root: ParentNode | Element,
  url: string,
  options: ScanOptions = {},
): ScanOutput {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxComponents = options.maxComponents ?? DEFAULT_MAX_COMPONENTS;

  const components: ScannedComponent[] = [];
  const elementsById = new Map<string, Element>();
  const visited = new WeakSet<Element>();
  let truncated = false;
  let nextId = 0;

  function recordComponent(el: Element, depth: number, inShadowDom: boolean): boolean {
    const tagLower = el.tagName.toLowerCase();

    if (tagLower.includes('-')) {
      const parsed = parseComponentTagName(tagLower);
      const category = categorizeComponent(parsed.rawTag, false);
      const id = `comp-${String(nextId++)}`;
      components.push({
        id,
        rawTag: parsed.rawTag,
        namespace: parsed.namespace,
        name: parsed.name,
        displayName: parsed.displayName,
        category,
        kind: category === 'custom_lwc' || category === 'base_lwc' ? 'lwc' : 'custom_element',
        depth,
        inShadowDom,
      });
      elementsById.set(id, el);
      return true;
    }

    return false;
  }

  function visitElement(
    el: Element,
    depth: number,
    inShadowDom: boolean,
    parentHasAuraMarker: boolean,
  ): void {
    if (
      visited.has(el) ||
      depth > maxDepth ||
      el.hasAttribute(HIGHLIGHT_OVERLAY_ATTR) ||
      el.hasAttribute(UI_OVERLAY_ATTR)
    ) {
      return;
    }
    if (components.length >= maxComponents) {
      truncated = true;
      return;
    }
    visited.add(el);

    const recordedAsCustomElement = recordComponent(el, depth, inShadowDom);
    let currentHasAuraMarker = parentHasAuraMarker;

    if (!recordedAsCustomElement) {
      const aura = getAuraMetadata(el, parentHasAuraMarker);
      if (aura.isAura) {
        currentHasAuraMarker = true;
        const parsedAura = parseAuraComponentName(aura.auraClass, aura.auraRenderedBy);
        const id = `comp-${String(nextId++)}`;
        const component: ScannedComponent = {
          id,
          rawTag: parsedAura.rawTag,
          namespace: 'aura',
          name: parsedAura.name,
          displayName: parsedAura.displayName,
          category: 'aura',
          kind: 'aura',
          depth,
          inShadowDom,
          ...(aura.auraClass !== null ? { auraClass: aura.auraClass } : {}),
          ...(aura.auraRenderedBy !== null ? { auraRenderedBy: aura.auraRenderedBy } : {}),
        };
        components.push(component);
        elementsById.set(id, el);
      }
    }

    if (components.length >= maxComponents) {
      truncated = true;
      return;
    }

    if (el.shadowRoot !== null) {
      const shadowChildren = el.shadowRoot.children;
      for (let i = 0; i < shadowChildren.length; i++) {
        const child = shadowChildren.item(i);
        if (child !== null) {
          visitElement(child, depth + 1, true, false);
        }
      }
    }

    if (isSlotElement(el)) {
      const assigned = el.assignedElements({ flatten: false });
      for (const slottedEl of assigned) {
        visitElement(slottedEl, depth + 1, inShadowDom, currentHasAuraMarker);
      }
    }

    const lightChildren = el.children;
    for (let i = 0; i < lightChildren.length; i++) {
      const child = lightChildren.item(i);
      if (child !== null) {
        visitElement(child, depth + 1, inShadowDom, currentHasAuraMarker);
      }
    }
  }

  if (root instanceof Element) {
    visitElement(root, 0, false, false);
  } else {
    const rootChildren = root.children;
    for (let i = 0; i < rootChildren.length; i++) {
      const child = rootChildren.item(i);
      if (child !== null) {
        visitElement(child, 0, false, false);
      }
    }
  }

  return {
    result: {
      url,
      scannedAt: Date.now(),
      components,
      truncated,
    },
    elementsById,
  };
}

/**
 * Convenience wrapper that returns only the serializable scan result.
 */
export function scanDocument(
  root: ParentNode | Element,
  url: string,
  options: ScanOptions = {},
): ScanResult {
  return scanDom(root, url, options).result;
}
