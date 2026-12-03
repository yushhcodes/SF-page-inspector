import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  findNearestComponent,
  findNearestComponentFromPath,
  getScannedElement,
  scanDocument,
  scanDom,
  type ScanOutput,
} from '@/lib/dom/scanner';

const FIXTURE_HTML = readFileSync(
  resolve(__dirname, '../fixtures/lightning-record-page.html'),
  'utf-8',
);

describe('scanDocument', () => {
  it('scans sanitized Lightning record page HTML fixture', () => {
    document.body.innerHTML = FIXTURE_HTML;

    const result = scanDocument(
      document.body,
      'https://example.lightning.force.com/lightning/r/Account/001000000000001AAA/view',
    );

    const names = result.components.map((c) => c.displayName);
    expect(names).toContain('accountHealthBanner');
    expect(names).toContain('acme/timelineWidget');
    expect(names).toContain('lightning/button');
    expect(names).toContain('force/highlights2');
    expect(names).toContain('flexipage/component2');
    expect(names).toContain('records/lwcHighlightsPanel');
    expect(names).toContain('runtime_sales_activities/activityPanel');
    expect(names).toContain('forceChatterFeed');

    // Internal span with only data-aura-rendered-by inside data-aura-class parent is not duplicated
    const auraItems = result.components.filter((c) => c.category === 'aura');
    expect(auraItems).toHaveLength(1);
    expect(result.truncated).toBe(false);
  });

  it('recurses into open shadowRoot trees and marks shadow components', () => {
    document.body.innerHTML = '';
    const host = document.createElement('c-outer-shell');
    const shadow = host.attachShadow({ mode: 'open' });
    const inner = document.createElement('c-inner-card');
    const nestedShadow = inner.attachShadow({ mode: 'open' });
    const btn = document.createElement('lightning-button');
    nestedShadow.appendChild(btn);
    shadow.appendChild(inner);
    document.body.appendChild(host);

    const scanOutput = scanDom(
      document.body,
      'https://example.lightning.force.com/lightning/page/home',
    );
    const { result } = scanOutput;

    expect(result.components).toHaveLength(3);
    expect(result.components[0]).toMatchObject({
      displayName: 'outerShell',
      inShadowDom: false,
      category: 'custom_lwc',
    });
    expect(result.components[1]).toMatchObject({
      displayName: 'innerCard',
      inShadowDom: true,
      category: 'custom_lwc',
    });
    expect(result.components[2]).toMatchObject({
      displayName: 'lightning/button',
      inShadowDom: true,
      category: 'base_lwc',
    });
    const btnComponent = result.components[2];
    expect(btnComponent).toBeDefined();
    if (btnComponent !== undefined) {
      expect(getScannedElement(scanOutput, btnComponent.id)).toBe(btn);
      expect(scanOutput.componentByElement.get(btn)).toEqual(btnComponent);
    }
  });

  it('walks slotted elements without duplicating visited nodes', () => {
    document.body.innerHTML = '';
    const host = document.createElement('flexipage-card');
    const shadow = host.attachShadow({ mode: 'open' });
    const slot = document.createElement('slot');
    shadow.appendChild(slot);

    const slottedChild = document.createElement('c-slotted-widget');
    host.appendChild(slottedChild);
    document.body.appendChild(host);

    const result = scanDocument(
      document.body,
      'https://example.lightning.force.com/lightning/page/home',
    );

    const slottedMatches = result.components.filter((c) => c.displayName === 'slottedWidget');
    expect(slottedMatches).toHaveLength(1);
  });

  it('detects standalone Aura nodes marked with data-aura-rendered-by', () => {
    document.body.innerHTML = '<div data-aura-rendered-by="88:0"></div>';
    const result = scanDocument(
      document.body,
      'https://example.lightning.force.com/lightning/page/home',
    );

    expect(result.components).toHaveLength(1);
    expect(result.components[0]).toMatchObject({
      category: 'aura',
      kind: 'aura',
      displayName: 'Aura (88:0)',
    });
  });

  it('caps traversal at maxComponents and marks truncated', () => {
    document.body.innerHTML = '<c-one></c-one><c-two></c-two><c-three></c-three><c-four></c-four>';
    const result = scanDocument(
      document.body,
      'https://example.lightning.force.com/lightning/page/home',
      { maxComponents: 2 },
    );

    expect(result.components).toHaveLength(2);
    expect(result.truncated).toBe(true);
  });

  it('ignores highlight overlay and inspector UI host elements', () => {
    document.body.innerHTML =
      '<c-real-comp></c-real-comp><div data-sfpi-overlay="true"><c-fake-inside-overlay></c-fake-inside-overlay></div><sfpi-inspector-host data-sfpi-ui="true"><c-fake-inside-ui></c-fake-inside-ui></sfpi-inspector-host>';
    const result = scanDocument(
      document.body,
      'https://example.lightning.force.com/lightning/page/home',
    );
    expect(result.components.map((c) => c.displayName)).toEqual(['realComp']);
  });

  it('skips script, style, svg, and noscript subtrees before classification', () => {
    document.body.innerHTML = [
      '<c-visible-comp></c-visible-comp>',
      '<script><c-inside-script></c-inside-script></script>',
      '<style><c-inside-style></c-inside-style></style>',
      '<svg><g data-aura-rendered-by="99:0"><c-inside-svg></c-inside-svg></g></svg>',
      '<noscript><div data-aura-class="fakeNoscript"><c-inside-noscript></c-inside-noscript></div></noscript>',
    ].join('');

    const result = scanDocument(
      document.body,
      'https://example.lightning.force.com/lightning/page/home',
    );

    expect(result.components.map((c) => c.displayName)).toEqual(['visibleComp']);
  });

  it('caps total visited elements at maxNodes and sets truncated', () => {
    document.body.innerHTML = '<div><span><c-one></c-one></span></div><div><c-two></c-two></div>';

    // body + div + span + c-one = 4 nodes; maxNodes=3 must truncate before reaching c-one
    const result = scanDocument(
      document.body,
      'https://example.lightning.force.com/lightning/page/home',
      { maxNodes: 3 },
    );

    expect(result.truncated).toBe(true);
    expect(result.components).toHaveLength(0);
  });

  it('assigns stable component IDs per Element across rescans and keeps IDs unique within a scan', () => {
    document.body.innerHTML = '<c-first-comp></c-first-comp><c-stable-comp></c-stable-comp>';
    const stableEl = document.querySelector('c-stable-comp');
    expect(stableEl).not.toBeNull();
    if (stableEl === null) {
      return;
    }

    const scan1 = scanDom(document.body, 'https://example.lightning.force.com/lightning/page/home');
    const stableComp1 = scan1.result.components.find((c) => c.rawTag === 'c-stable-comp');
    expect(stableComp1).toBeDefined();

    // Mutate DOM before stableEl: remove first, prepend two new custom elements so index shifts
    document.querySelector('c-first-comp')?.remove();
    const prependedOne = document.createElement('c-inserted-one');
    const prependedTwo = document.createElement('c-inserted-two');
    document.body.prepend(prependedOne, prependedTwo);

    const scan2 = scanDom(document.body, 'https://example.lightning.force.com/lightning/page/home');
    const stableComp2 = scan2.result.components.find((c) => c.rawTag === 'c-stable-comp');
    const insertedComp = scan2.result.components.find((c) => c.rawTag === 'c-inserted-one');

    expect(stableComp2?.id).toBe(stableComp1?.id);
    expect(insertedComp?.id).toBeDefined();
    expect(insertedComp?.id).not.toBe(stableComp2?.id);

    const ids = scan2.result.components.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('getScannedElement', () => {
  it('returns undefined when WeakRef.deref() returns undefined or id is missing', () => {
    const expiredRef = { deref: () => undefined } as unknown as WeakRef<Element>;
    const fakeOutput: ScanOutput = {
      result: {
        url: 'https://example.lightning.force.com/lightning/page/home',
        scannedAt: 0,
        components: [],
        truncated: false,
      },
      elementRefsById: new Map([['comp-expired', expiredRef]]),
      componentByElement: new WeakMap(),
    };

    expect(getScannedElement(fakeOutput, 'comp-expired')).toBeUndefined();
    expect(getScannedElement(fakeOutput, 'comp-missing')).toBeUndefined();
  });
});

describe('findNearestComponent', () => {
  it('prefers the enclosing custom LWC over inner lightning-* base components in shadow DOM', () => {
    document.body.innerHTML = '';
    const outer = document.createElement('c-account-card');
    const outerShadow = outer.attachShadow({ mode: 'open' });
    const card = document.createElement('lightning-card');
    const cardShadow = card.attachShadow({ mode: 'open' });
    const btn = document.createElement('lightning-button');
    const btnShadow = btn.attachShadow({ mode: 'open' });
    const innerSpan = document.createElement('span');
    innerSpan.textContent = 'Save';
    btnShadow.appendChild(innerSpan);
    cardShadow.appendChild(btn);
    outerShadow.appendChild(card);
    document.body.appendChild(outer);

    const scanOutput = scanDom(
      document.body,
      'https://example.lightning.force.com/lightning/r/Account/001000000000001AAA/view',
    );

    const match = findNearestComponent(innerSpan, scanOutput);
    expect(match).not.toBeNull();
    expect(match?.element).toBe(outer);
    expect(match?.component).toMatchObject({
      displayName: 'accountCard',
      rawTag: 'c-account-card',
      namespace: 'c',
      category: 'custom_lwc',
      inShadowDom: false,
    });
  });

  it('picks the innermost custom LWC when custom LWCs are nested', () => {
    document.body.innerHTML = '';
    const parentLwc = document.createElement('c-outer-panel');
    const parentShadow = parentLwc.attachShadow({ mode: 'open' });
    const childLwc = document.createElement('c-inner-widget');
    const childShadow = childLwc.attachShadow({ mode: 'open' });
    const card = document.createElement('lightning-card');
    const cardShadow = card.attachShadow({ mode: 'open' });
    const title = document.createElement('span');
    title.textContent = 'Details';
    cardShadow.appendChild(title);
    childShadow.appendChild(card);
    parentShadow.appendChild(childLwc);
    document.body.appendChild(parentLwc);

    const scanOutput = scanDom(
      document.body,
      'https://example.lightning.force.com/lightning/r/Account/001000000000001AAA/view',
    );

    const match = findNearestComponent(title, scanOutput);
    expect(match).not.toBeNull();
    expect(match?.element).toBe(childLwc);
    expect(match?.component).toMatchObject({
      displayName: 'innerWidget',
      rawTag: 'c-inner-widget',
      category: 'custom_lwc',
      inShadowDom: true,
    });
  });

  it('falls back to nearest base/platform component across shadow roots when no custom LWC encloses it', () => {
    document.body.innerHTML = '';
    const outer = document.createElement('flexipage-component2');
    const outerShadow = outer.attachShadow({ mode: 'open' });
    const btn = document.createElement('lightning-button');
    const btnShadow = btn.attachShadow({ mode: 'open' });
    const innerSpan = document.createElement('span');
    innerSpan.textContent = 'Save';
    btnShadow.appendChild(innerSpan);
    outerShadow.appendChild(btn);
    document.body.appendChild(outer);

    const scanOutput = scanDom(
      document.body,
      'https://example.lightning.force.com/lightning/r/Account/001000000000001AAA/view',
    );

    const match = findNearestComponent(innerSpan, scanOutput);
    expect(match).not.toBeNull();
    expect(match?.element).toBe(btn);
    expect(match?.component).toMatchObject({
      displayName: 'lightning/button',
      rawTag: 'lightning-button',
      namespace: 'lightning',
      category: 'base_lwc',
      inShadowDom: true,
    });
  });

  it('finds nearest Aura element from composedPath when no child custom element exists', () => {
    document.body.innerHTML =
      '<div data-aura-class="forceChatterFeed"><div class="inner"><span id="leaf">Post</span></div></div>';
    const leaf = document.getElementById('leaf');
    const auraWrapper = document.querySelector('[data-aura-class="forceChatterFeed"]');
    expect(leaf).not.toBeNull();
    expect(auraWrapper).not.toBeNull();
    if (leaf === null || auraWrapper === null || leaf.parentElement === null) {
      return;
    }
    const leafParent = leaf.parentElement;

    const scanOutput = scanDom(
      document.body,
      'https://example.lightning.force.com/lightning/page/home',
    );

    const match = findNearestComponentFromPath(
      [leaf, leafParent, auraWrapper, document.body],
      scanOutput,
    );
    expect(match).not.toBeNull();
    expect(match?.element).toBe(auraWrapper);
    expect(match?.component).toMatchObject({
      displayName: 'forceChatterFeed',
      category: 'aura',
      kind: 'aura',
    });
  });

  it('returns null for elements inside highlight overlays or inspector UI hosts', () => {
    document.body.innerHTML =
      '<c-real-comp><span id="real-leaf"></span></c-real-comp><sfpi-inspector-host data-sfpi-ui="true"><c-fake-comp><span id="ui-leaf"></span></c-fake-comp></sfpi-inspector-host><div data-sfpi-overlay="true"><span id="overlay-leaf"></span></div>';

    const scanOutput = scanDom(
      document.body,
      'https://example.lightning.force.com/lightning/page/home',
    );
    const uiLeaf = document.getElementById('ui-leaf');
    const overlayLeaf = document.getElementById('overlay-leaf');
    expect(uiLeaf).not.toBeNull();
    expect(overlayLeaf).not.toBeNull();

    if (uiLeaf !== null) {
      expect(findNearestComponent(uiLeaf, scanOutput)).toBeNull();
    }
    if (overlayLeaf !== null) {
      expect(findNearestComponent(overlayLeaf, scanOutput)).toBeNull();
    }
  });

  it('uses the prebuilt WeakMap directly without constructing any new Map per call', () => {
    document.body.innerHTML = '<c-lookup-card><span id="lookup-leaf">Text</span></c-lookup-card>';
    const leaf = document.getElementById('lookup-leaf');
    const card = document.querySelector('c-lookup-card');
    expect(leaf).not.toBeNull();
    expect(card).not.toBeNull();
    if (leaf === null || card === null) {
      return;
    }

    const scanOutput = scanDom(
      document.body,
      'https://example.lightning.force.com/lightning/page/home',
    );
    const weakMapGetSpy = vi.spyOn(scanOutput.componentByElement, 'get');
    const mapConstructorSpy = vi.spyOn(globalThis, 'Map');

    try {
      const match = findNearestComponentFromPath([leaf, card, document.body], scanOutput);
      expect(match?.element).toBe(card);
      expect(weakMapGetSpy).toHaveBeenCalledWith(card);
      expect(mapConstructorSpy).not.toHaveBeenCalled();
    } finally {
      mapConstructorSpy.mockRestore();
      weakMapGetSpy.mockRestore();
    }
  });
});
