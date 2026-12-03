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

export interface NearestComponentMatch {
  component: ScannedComponent;
  element: Element;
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
 * Returns true if an element itself is an extension overlay/UI root.
 */
export function isInspectorOwnedRoot(el: Element): boolean {
  return el.hasAttribute(HIGHLIGHT_OVERLAY_ATTR) || el.hasAttribute(UI_OVERLAY_ATTR);
}

/**
 * Classifies a single DOM element as a custom element (LWC / managed / platform) or Aura component.
 */
function classifyElement(
  el: Element,
  id: string,
  depth: number,
  inShadowDom: boolean,
  parentHasAuraMarker: boolean,
): { component: ScannedComponent | null; hasAuraMarker: boolean } {
  const tagLower = el.tagName.toLowerCase();

  if (tagLower.includes('-')) {
    const parsed = parseComponentTagName(tagLower);
    const category = categorizeComponent(parsed.rawTag, false);
    return {
      component: {
        id,
        rawTag: parsed.rawTag,
        namespace: parsed.namespace,
        name: parsed.name,
        displayName: parsed.displayName,
        category,
        kind: category === 'custom_lwc' || category === 'base_lwc' ? 'lwc' : 'custom_element',
        depth,
        inShadowDom,
      },
      hasAuraMarker: parentHasAuraMarker,
    };
  }

  const aura = getAuraMetadata(el, parentHasAuraMarker);
  if (!aura.isAura) {
    return { component: null, hasAuraMarker: parentHasAuraMarker };
  }

  const parsedAura = parseAuraComponentName(aura.auraClass, aura.auraRenderedBy);
  return {
    component: {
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
    },
    hasAuraMarker: true,
  };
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

  function visitElement(
    el: Element,
    depth: number,
    inShadowDom: boolean,
    parentHasAuraMarker: boolean,
  ): void {
    if (visited.has(el) || depth > maxDepth || isInspectorOwnedRoot(el)) {
      return;
    }
    if (components.length >= maxComponents) {
      truncated = true;
      return;
    }
    visited.add(el);

    const candidateId = `comp-${String(nextId)}`;
    const { component, hasAuraMarker } = classifyElement(
      el,
      candidateId,
      depth,
      inShadowDom,
      parentHasAuraMarker,
    );

    if (component !== null) {
      nextId += 1;
      components.push(component);
      elementsById.set(component.id, el);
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
        visitElement(slottedEl, depth + 1, inShadowDom, hasAuraMarker);
      }
    }

    const lightChildren = el.children;
    for (let i = 0; i < lightChildren.length; i++) {
      const child = lightChildren.item(i);
      if (child !== null) {
        visitElement(child, depth + 1, inShadowDom, hasAuraMarker);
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

function buildElementPathAcrossShadow(start: Element): Element[] {
  const path: Element[] = [];
  let current: Element | null = start;

  while (current !== null) {
    path.push(current);
    if (current.parentElement !== null) {
      current = current.parentElement;
      continue;
    }
    const rootNode = current.getRootNode();
    if (typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot) {
      current = rootNode.host;
    } else {
      current = null;
    }
  }

  return path;
}

function buildElementLookup(scanOutput: ScanOutput | undefined): Map<Element, ScannedComponent> {
  const lookup = new Map<Element, ScannedComponent>();
  if (scanOutput === undefined) {
    return lookup;
  }

  const byId = new Map<string, ScannedComponent>();
  for (const component of scanOutput.result.components) {
    byId.set(component.id, component);
  }

  for (const [id, element] of scanOutput.elementsById.entries()) {
    const meta = byId.get(id);
    if (meta !== undefined) {
      lookup.set(element, meta);
    }
  }

  return lookup;
}

function resolveElementMatch(
  node: Element,
  lookup: Map<Element, ScannedComponent>,
): NearestComponentMatch | null {
  const existing = lookup.get(node);
  if (existing !== undefined) {
    return { component: existing, element: node };
  }

  const inShadowDom = typeof ShadowRoot !== 'undefined' && node.getRootNode() instanceof ShadowRoot;
  const { component } = classifyElement(node, 'inspect-0', 0, inShadowDom, false);
  if (component !== null) {
    return { component, element: node };
  }

  return null;
}

/**
 * Walks an ordered EventTarget path (such as `event.composedPath()`) from innermost target
 * outward across shadow roots to locate the nearest LWC or Aura component, ignoring extension UI.
 * Prefers an enclosing custom LWC (`c-*`) over inner base/platform components (e.g. `lightning-card`).
 */
export function findNearestComponentFromPath(
  path: readonly EventTarget[],
  scanOutput?: ScanOutput,
): NearestComponentMatch | null {
  for (const node of path) {
    if (node instanceof Element && isInspectorOwnedRoot(node)) {
      return null;
    }
  }

  const lookup = buildElementLookup(scanOutput);
  let fallbackMatch: NearestComponentMatch | null = null;

  for (const node of path) {
    if (!(node instanceof Element)) {
      continue;
    }

    const match = resolveElementMatch(node, lookup);
    if (match === null) {
      continue;
    }

    if (match.component.category === 'custom_lwc') {
      return match;
    }

    if (fallbackMatch === null) {
      fallbackMatch = match;
    }
  }

  return fallbackMatch;
}

/**
 * Finds the nearest LWC or Aura component for an Event (using `composedPath()`) or Element.
 */
export function findNearestComponent(
  eventOrElement: Event | Element,
  scanOutput?: ScanOutput,
): NearestComponentMatch | null {
  if (typeof (eventOrElement as Partial<Event>).composedPath === 'function') {
    const path = (eventOrElement as Event).composedPath();
    return findNearestComponentFromPath(path, scanOutput);
  }

  if (eventOrElement instanceof Element) {
    return findNearestComponentFromPath(buildElementPathAcrossShadow(eventOrElement), scanOutput);
  }

  return null;
}
