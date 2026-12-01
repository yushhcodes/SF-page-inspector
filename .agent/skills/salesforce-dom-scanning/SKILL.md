---
name: salesforce-dom-scanning
description: >-
  Use when implementing or modifying Salesforce Lightning DOM scanning, component
  naming, categorization, mutation observing, or page highlight overlays
  (src/lib/dom/scanner.ts, naming.ts, categorize.ts, highlight.ts, content.ts).
---

# Salesforce DOM Scanning Skill

Use this skill whenever working on DOM inspection, component extraction, naming normalization, categorization, or element highlighting on Salesforce Lightning pages.

## Domain Rules (from SPEC.md Section 6)
1. **Shadow DOM & Slots:**
   - Lightning pages render inside **shadow DOM**.
   - Recurse into every element's `shadowRoot` whenever it is open (`el.shadowRoot`).
   - Also walk light-DOM children and slotted content (`HTMLSlotElement.assignedElements()` where applicable, deduplicating visited elements via a `WeakSet` or `Set<Element>`).
2. **Custom Element Detection:**
   - Any element whose tag name contains a hyphen (`-`) is treated as a web component / custom element.
3. **Naming Convention (`src/lib/dom/naming.ts`):**
   - `c-my-component` -> `myComponent` (convert kebab-case to camelCase, strip the `c-` prefix, and store `namespace: 'c'`).
   - Managed packages appear as `namespace-component-name` -> `namespace/componentName` (store `namespace: 'namespace'`, `name: 'componentName'`).
   - Standard/base components (`lightning-button`, `force-record-layout`, etc.) retain consistent namespace/name extraction without losing the raw tag name.
4. **Categorization by Tag Prefix (`src/lib/dom/categorize.ts`):**
   - `c-` -> Custom LWC (org default namespace)
   - `lightning-` -> Base Lightning component
   - `force-`, `flexipage-`, `records-`, `forcegenerated-`, `runtime_` -> Standard Salesforce platform component
   - Other `<ns>-` -> Managed package component (verify unknown prefixes against real orgs and document in `docs/SALESFORCE-NOTES.md`)
5. **Aura Component Detection:**
   - Aura components are not custom elements.
   - Detect them through attributes such as `data-aura-class` and `data-aura-rendered-by`, and categorize them as `Aura`.
6. **Resilience & Isolation:**
   - Never rely on brittle CSS class names or internal Salesforce DOM hierarchy that can change across releases.
   - Prefer tag names and documented attributes.
   - Keep all DOM selector/attribute assumptions isolated in `src/lib/dom/scanner.ts` so a Salesforce markup change requires a single-file fix.
7. **Performance:**
   - Avoid layout thrashing: do not interleave DOM geometry reads (`getBoundingClientRect`) with DOM writes inside the scan loop.
   - Debounce `MutationObserver` callbacks (~250 ms).
   - Cap recursion depth sensibly (e.g., configurable max depth) to guard against pathological trees.
8. **Security:**
   - Never read or export record field text values when scanning components; collect component metadata only.
   - Highlight overlays must be non-destructive and safe against page CSS interference.

## Verification Checklist
- [ ] Walks nested open `shadowRoot` trees and slotted elements without revisiting nodes
- [ ] Detects custom LWCs (`c-*`), managed packages (`<ns>-*`), base (`lightning-*`), and platform (`force-*`, `flexipage-*`, `records-*`, `forcegenerated-*`, `runtime_*`)
- [ ] Detects Aura components via `data-aura-class` / `data-aura-rendered-by`
- [ ] `MutationObserver` updates are debounced (~250 ms) and clean up on teardown
- [ ] Unit tests cover sanitized DOM fixtures in `tests/fixtures/`
- [ ] Tested on both **Lightning Locker** and **Lightning Web Security (LWS)** orgs
