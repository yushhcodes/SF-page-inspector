# Tasks: SF Page Inspector

All implementation tasks across Phases 1–6 are tracked here. Follow `.agent/workflows/new-feature.md` for each task and `.agent/workflows/phase-checkpoint.md` at the end of every phase.

---

## Phase 1: Scaffold and DOM Scanner
- [x] Initialize WXT + TypeScript (`strict: true`) + Preact project (`package.json`, `tsconfig.json`, `wxt.config.ts`)
- [x] Configure ESLint, Prettier, and Vitest (`npm test`, lint, type-check scripts)
- [x] Configure Chrome MV3 manifest in `wxt.config.ts` with minimal permissions (`cookies`, `sidePanel`, `storage`, `activeTab`, `scripting` and Salesforce host permissions only)
- [x] Configure side panel to open from toolbar icon on Salesforce domains only
- [x] Define core domain types in `src/types/index.ts` and initial typed messaging contract in `src/lib/messages.ts`
- [x] Implement `src/lib/dom/naming.ts` (`c-` custom LWC camelCase mapping, managed package `ns/componentName`, base/platform naming) with unit tests
- [x] Implement `src/lib/dom/categorize.ts` (`c-`, `lightning-`, `force-`, `flexipage-`, `records-`, `forcegenerated-`, `runtime_`, managed packages, Aura) with unit tests
- [x] Implement shadow-DOM-aware `src/lib/dom/scanner.ts` (open `shadowRoot` recursion, slotted content traversal, Aura attribute detection, recursion cap) with unit tests using sanitized DOM fixtures in `tests/fixtures/`
- [x] Wire `src/entrypoints/content.ts` and `src/entrypoints/sidepanel/` (`main.tsx`, `App.tsx`, `index.html`) to display a raw component list for the active tab
- [x] **Phase 1 Exit:** All unit tests, lint, and type-check pass
- [ ] **Phase 1 Exit:** Component list renders accurately on a real Lightning record page *(requires manual unpacked load in Chrome on a live Salesforce org)*

---

## Phase 2: Session, Record Context, and Record Type
- [x] Implement `src/lib/url.ts` to parse object API name, record ID, and page type from Lightning URLs (record pages, custom objects, Setup, App Builder, list views, home pages) with unit tests
- [x] Implement `src/lib/salesforce/session.ts` to map `*.lightning.force.com` -> `*.my.salesforce.com`, verify `/services/data/`, and read `sid` cookie in memory via `chrome.cookies`
- [x] Implement `src/lib/salesforce/client.ts` (read-only `GET` requests, dynamic latest API version from `/services/data/`, Bearer `sid` header, typed 401/403/404/network error handling) with unit tests
- [x] Implement `src/lib/salesforce/uiApi.ts` to call `ui-api/record-ui/{recordId}` and extract record type (ID, name, developer name), object info, and layout IDs; save sanitized JSON fixture to `tests/fixtures/` and write unit tests
- [x] Wire `GET_PAGE_CONTEXT` in `src/entrypoints/background.ts` and `src/lib/messages.ts`
- [x] Build `src/entrypoints/sidepanel/components/PageHeader.tsx` showing object API name, record ID, record type, and org host
- [x] Update `docs/SALESFORCE-NOTES.md` with verified host mapping, session, and UI API response findings
- [x] **Phase 2 Exit:** Unit tests pass with sanitized UI API fixtures
- [ ] **Phase 2 Exit:** `PageHeader` displays accurate context on Account, Contact, Opportunity, and one custom object *(unit-tested with sanitized fixtures; live org verification pending Chrome + Developer Edition org)*

---

## Phase 3: Page Layout Name
- [x] Extract assigned layout ID from the UI API `record-ui` response for the current record type and profile
- [x] Implement `src/lib/salesforce/tooling.ts` to resolve page layout name via `GET /tooling/query?q=SELECT+Id,Name+FROM+Layout+WHERE+Id='...'` with sanitized fixture and unit tests
- [x] Implement `src/lib/cache.ts` caching metadata by `(orgHost, objectApiName, recordTypeId, layoutId)` with timestamp and configurable TTL (default 24h), plus `CLEAR_CACHE` message support
- [x] Display the resolved page layout name clearly labelled in `PageHeader.tsx` (distinct from FlexiPage) and add a "Clear cache" control
- [x] **Phase 3 Exit:** Unit tests pass for Tooling API layout parsing and cache expiry/invalidation
- [ ] **Phase 3 Exit:** Page layout name is accurate for two different record types on the same object *(unit-tested with dual-record-type UI API + Tooling API fixtures; live org verification pending Developer Edition org)*

---

## Phase 4: Categorize, Search, Filter, Highlight, Export
- [x] Implement component grouping and duplicate collapsing with instance count badges
- [x] Build `src/entrypoints/sidepanel/components/FilterBar.tsx` with search input and category filter chips (`Custom LWC`, `Managed Package`, `Standard Salesforce`, `Aura`, `Other`) plus counts
- [x] Build `src/entrypoints/sidepanel/components/ComponentList.tsx` and `ComponentRow.tsx` with escaped rendering and copy-component-name action
- [x] Implement `src/lib/dom/highlight.ts` and `HIGHLIGHT` / `CLEAR_HIGHLIGHT` handlers: hover a row in the side panel to outline the element on the page, click to scroll it into view
- [x] Build `src/entrypoints/sidepanel/components/ExportButton.tsx` to export page anatomy report as JSON and Markdown (metadata only, zero session data or record field values)
- [x] Add debounced (~250 ms) `MutationObserver` in `content.ts` pushing `COMPONENTS_UPDATED` to the side panel
- [x] Handle Lightning SPA navigation in `background.ts` / `content.ts` so context and component list update automatically without a reload
- [x] **Phase 4 Exit:** Unit tests pass for filtering, grouping, highlighting helpers, and JSON/Markdown exports
- [ ] **Phase 4 Exit:** Component list and header update correctly when navigating between records without a reload *(unit-tested; live SPA navigation verification pending Chrome + Developer Edition org)*

---

## Phase 5: FlexiPage Spike and Implementation
- [ ] Run `.agent/skills/flexipage-spike/SKILL.md`: inspect live DOM for FlexiPage attributes/elements *(requires live Salesforce org)*
- [ ] Run `.agent/skills/flexipage-spike/SKILL.md`: inspect network responses (temporary debug build) for page definition and FlexiPage name *(requires live Salesforce org)*
- [ ] Run `.agent/skills/flexipage-spike/SKILL.md`: test Tooling API queries on `FlexiPage` and assignment-related objects *(schema verified via Salesforce docs; live org query execution pending)*
- [x] Document every evaluated FlexiPage approach in `docs/SALESFORCE-NOTES.md` (method, result, confidence `high`/`medium`/`low`, limitations)
- [x] Implement the highest-confidence FlexiPage resolution method in `src/lib/salesforce/tooling.ts` / `background.ts` (or `FlexiPage` candidates fallback clearly labelled as *candidates*)
- [x] Display FlexiPage name or clearly labelled *candidates* in `PageHeader.tsx` (never presenting a guess as fact) with unit tests
- [x] **Phase 5 Exit:** Documented FlexiPage method with confidence level in `docs/SALESFORCE-NOTES.md`
- [x] **Phase 5 Exit:** FlexiPage status shown honestly in the UI

---

## Phase 6: Hardening and Release Prep
- [x] Implement explicit UI error states: not logged in, session expired (`401`), insufficient permissions (`403`), not found (`404`), API version mismatch, network failure, and non-Salesforce tab
- [x] Implement polished empty and loading states plus light/dark theme styling via CSS variables and `prefers-color-scheme`
- [x] Complete accessibility pass (keyboard navigation, focus rings, ARIA labels, contrast ratios)
- [x] Implement Playwright E2E tests in `tests/e2e/` loading the unpacked extension (using env-var credentials for live org tests)
- [x] Run `.agent/workflows/release-check.md` (production build, security/permissions audit against `02-extension-security.md`, clean Chrome profile test, zero session data in logs/exports) *(mocked Chromium profile verified; live org smoke test skipped without env credentials)*
- [x] Create Chrome Web Store assets checklist and privacy statement draft
- [x] Update `README.md` with install (unpacked), usage, and known limitations
- [x] Bump version to `0.1.0`, update changelog/docs, and create git tag `v0.1.0`
- [x] **Phase 6 Exit:** All unit tests, E2E tests, lint, type-check, and security checks pass; `v0.1.0` tagged *(mocked Chromium E2E passed; live Salesforce Developer Edition E2E skipped without env credentials)*

---

## Feature: Developer Quick Actions

### 1. Hover / Click to Identify (Inspect Mode)
- [x] Add pure nearest-component finder (`findNearestComponentFromPath` / `findNearestComponent`) in `src/lib/dom/scanner.ts` walking `composedPath()` across open shadow roots and ignoring `[data-sfpi-overlay]` / `[data-sfpi-ui]`
- [x] Add `SET_INSPECT_MODE` and `COMPONENT_IDENTIFIED` typed messages and validators in `src/lib/messages.ts`
- [x] Add interactive Inspect mode listeners (capture-phase hover outline + tooltip, click-to-select without triggering page navigation, `Esc` and toggle-off cleanup) in `src/entrypoints/content.tsx`
- [x] Add "Inspect" toggle button, scroll-matching-row-into-view, and `src/ui/components/ComponentDetailCard.tsx` (display name, raw tag, namespace, category, instance count) in `src/ui/` and `src/entrypoints/sidepanel/App.tsx`
- [x] Add unit tests for nearest-component finding across shadow roots and inspect messages (`tests/unit/scanner.test.ts`, `tests/unit/messages.test.ts`)

### 2. Page Layout and Lightning Page (FlexiPage) Names
- [x] Ensure `PageHeader.tsx` explicitly labels Page Layout *(controls fields & related lists)* vs Lightning Record Page / FlexiPage *(controls components)* and labels uncertain FlexiPage candidates as **possible match**
- [x] Review/verify `tooling.ts` Layout `FullName` vs `Name` and FlexiPage spike findings (including assignment/override investigation notes) in `docs/SALESFORCE-NOTES.md`

### 3. Copy Buttons
- [x] Add reusable `src/ui/components/CopyButton.tsx` with brief `"Copied"` feedback (metadata-only, never `sid` or field values)
- [x] Add one-click copy buttons in `PageHeader.tsx` for object API name, record ID, record type name, record type developer name, layout name, and FlexiPage API name / candidate developer names

### 4. Open in Setup / App Builder and Retrieve Command
- [x] Verify metadata type names (`LightningComponentBundle`, `AuraDefinitionBundle`, `FlexiPage`, `Layout`) and Setup / App Builder URL formats against Salesforce docs / live org and record findings in `docs/SALESFORCE-NOTES.md` (omitting unverified URLs and logging rationale in `docs/DECISIONS.md`)
- [x] Implement pure command and URL builders in `src/lib/salesforce/quickActions.ts` (including disabled state + tooltip for managed package and standard Salesforce components)
- [x] Wire "Open in Setup" / "Open in Lightning App Builder" links and "Copy retrieve command" buttons into `ComponentDetailCard.tsx` and `PageHeader.tsx`
- [x] Add unit tests for command builder and URL builder (`tests/unit/quickActions.test.ts`)

---

## Feature: Scanner & Content Script Memory/CPU Optimization

### Part A: DOM Scanner (`src/lib/dom/scanner.ts`, `tsconfig.json`)
- [x] Ensure `tsconfig.json` explicitly guarantees ES2021+ `"lib"` support for `WeakRef`
- [x] Replace `elementsById` in `ScanOutput` with `elementRefsById: Map<string, WeakRef<Element>>` and `componentByElement: WeakMap<Element, ScannedComponent>`, and export `getScannedElement(output, id)`
- [x] Remove `buildElementLookup` and update `findNearestComponentFromPath` / `resolveElementMatch` to look up components via `scanOutput.componentByElement` directly
- [x] Add `maxNodes` (default `50000`) to `ScanOptions` and set `truncated = true` when exceeded
- [x] Skip subtrees for `script`, `style`, `svg`, and `noscript` before classification *(unit-tested; live Lightning verification that no Aura marker is lost pending Developer Edition org access in `docs/SALESFORCE-NOTES.md`)*
- [x] Stabilize component IDs across rescans using a module-level `WeakMap<Element, string>` + counter (unique per scan)

### Part B: Content Script & Side Panel Lifecycle (`src/entrypoints/content.tsx`, `src/entrypoints/sidepanel/App.tsx`)
- [x] Remove unconditional `observer.observe(...)` and `popstate`/`hashchange` listeners at `main` startup; add ref-counted `acquire()`/`release()` with `startObserving()`/`stopObserving()` (clearing timers, idle callbacks, `latestScan`, and `lastSignature`) via `src/lib/dom/observation.ts`
- [x] Wire consumers: overlay open/close (`wasOpen` guard), inspect mode toggle, and `chrome.runtime.onConnect` port `'sfpi-panel'` in `content.tsx` plus `chrome.tabs.connect(tabId, { name: 'sfpi-panel' })` in `src/entrypoints/sidepanel/App.tsx` (reconnecting on active tab change)
- [x] Keep `GET_COMPONENTS` working as a one-off scan when `consumers === 0`, dropping `latestScan` afterward; gate `COMPONENTS_UPDATED` and `PAGE_URL_CHANGED` rescanning on `consumers > 0`
- [x] Skip `scheduleScan` when `document.visibilityState === 'hidden'` and add a `visibilitychange` listener while observing to run a catch-up scan on becoming visible
- [x] Raise `MUTATION_DEBOUNCE_MS` to `500` and execute scans inside `requestIdleCallback` (`timeout: 1000`, with fallback and cancellation in `stopObserving`)
- [x] Throttle `handleInspectPointerMove` to once per `50` ms via `performance.now()` while reading `event.composedPath()` synchronously
- [x] Replace `elementsById.get(...)` in `handleHighlight` with `getScannedElement(scan, componentId)` and ensure `ctx.onInvalidated` calls `stopObserving()` and `closeOverlay()`
- [x] Evaluate optional dynamic `import()` lazy-loading for `InspectorApp` + inline CSS in `openOverlay()` under WXT MV3 *(tested: WXT inlines content scripts so dynamic `import()` increased `content.js` from `94.24 kB` to `96.78 kB`; skipped per plan)*

### Verification & Docs
- [x] Add Vitest unit tests covering `WeakMap` lookup without per-call `Map` construction, `getScannedElement` `WeakRef` expiry, skipped `script`/`style`/`svg`/`noscript` tags, `maxNodes` truncation, stable/unique IDs across rescans, and `acquire`/`release` consumer counting
- [x] Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, and `npm run test:e2e`; update `docs/DECISIONS.md` and `docs/SALESFORCE-NOTES.md`; create small conventional commits per part
