# Salesforce Notes & Open Questions

This document captures Salesforce Lightning DOM, API, and security assumptions from `SPEC.md` (Sections 6–8), along with verification results as phases progress.

---

## 1. DOM Scanning Rules & Assumptions (from SPEC Section 6)
- **Shadow DOM & Slots:** Lightning pages use shadow DOM; scanner recurses into every open `shadowRoot` and walks slotted content.
- **Custom Elements:** Any element with a hyphen (`-`) in its tag name is treated as a component.
- **Naming Convention:**
  - `c-my-component` -> `myComponent` (`namespace: 'c'`).
  - Managed package `ns-component-name` -> `ns/componentName` (`namespace: 'ns'`).
- **Category Prefixes:**
  - `c-` -> Custom LWC (org default namespace)
  - `lightning-` -> Base Lightning components
  - `force-`, `flexipage-`, `records-`, `forcegenerated-`, `runtime_` -> Standard Salesforce platform
  - Other `<ns>-` -> Managed package component
- **Aura Detection:** Aura components are non-custom elements identified by attributes such as `data-aura-class` and `data-aura-rendered-by`.
- **Resilience & Isolation:** Avoid brittle CSS classes/internal hierarchy; keep all DOM assumptions isolated in `src/lib/dom/scanner.ts`.
- **Security Runtimes:** Must work on both **Lightning Locker** and **Lightning Web Security (LWS)** orgs.
- **Performance:** Debounce `MutationObserver` (`500 ms`) inside `requestIdleCallback` (`timeout: 1000 ms`) only while active consumers (overlay, inspect mode, or `sfpi-panel` port) are open, skip `hidden` tabs with `visibilitychange` catch-up, avoid layout thrashing, cap depth (`60`), components (`5000`), and nodes (`50000`).

## 2. Salesforce API Access Rules & Assumptions (from SPEC Section 7)
- **Host Mapping:** UI runs on `*.lightning.force.com`; REST/Tooling APIs and the authoritative `sid` cookie belong to `*.my.salesforce.com`. Verify via `GET /services/data/`.
- **Session:** Read `sid` (which may be `HttpOnly`) via `chrome.cookies` in the background service worker and pass as `Authorization: Bearer <sid>`.
- **API Version:** Fetch latest version dynamically from `GET /services/data/`.
- **UI API:** `GET /services/data/vXX.X/ui-api/record-ui/{recordId}` provides record, object info, layouts, and record type metadata.
- **Tooling API (Layout):** `GET /services/data/vXX.X/tooling/query?q=SELECT+Id,Name+FROM+Layout+WHERE+Id='...'`.
- **Tooling API (FlexiPage fallback):** Query `FlexiPage` filtered by object and show results as *candidates*.
- **Caching:** Keyed by `(orgHost, objectApiName, recordTypeId, layoutId)`, TTL default 24 hours, clearable by user.
- **Read-only:** Strictly `GET` only.

## 3. FlexiPage Spike Protocol (from SPEC Section 8)
1. Inspect live DOM of a Lightning record page for any FlexiPage API name / ID / template attributes.
2. Inspect network responses on page load (temporary debug build) for page definition payloads.
3. Test Tooling API queries on `FlexiPage` and assignment-related objects.
4. Record each approach below with: **method, result, confidence (`high` / `medium` / `low`), limitations**.
5. Ship the highest-confidence method, or honestly labelled *candidates* if exact resolution is unreliable.

---

## 4. Open Questions (Salesforce Assumptions to Verify)

Every Salesforce assumption in `SPEC.md` is tracked here until verified against a live Salesforce org (and recorded with sanitized fixtures in `tests/fixtures/`).

| # | Assumption / Question | How to Verify | Status | Finding |
| --- | --- | --- | --- | --- |
| Q1 | Do Lightning Experience pages under **Lightning Locker** expose open `shadowRoot` trees to a Chrome extension content script (isolated world)? | Load Phase 1 scanner on a Locker-enabled Developer Edition org and inspect discovered custom elements. | Open | Pending verification |
| Q2 | Do Lightning Experience pages under **Lightning Web Security (LWS)** expose open `shadowRoot` trees identically, or do any components use closed shadow roots? | Test Phase 1 scanner on an LWS-enabled org and compare scanned tags vs DevTools Elements tree. | Open | Pending verification |
| Q3 | Does walking `el.shadowRoot` plus `HTMLSlotElement.assignedElements()` capture all slotted custom components without duplicates or missed nodes? | Inspect nested `flexipage-*`, `records-*`, and custom wrapper components with slots in live DOM; save fixture. | Open | Pending verification |
| Q4 | Do all org-local custom LWCs use `c-` and do managed package LWCs reliably use `<namespace>-<component-name>` in rendered DOM tags? | Inspect a page containing a managed package LWC (or synthetic/installed package) and check tag casing/prefix. | Open | Pending verification |
| Q5 | Are all standard Salesforce platform components covered by `lightning-`, `force-`, `flexipage-`, `records-`, `forcegenerated-`, and `runtime_`, or do other internal prefixes appear (e.g., `one-`, `lst-`, `support-`, `ui-`, `wave-`)? | Capture full tag-prefix inventory from Account, Contact, Opportunity, Home, Setup, and List View pages. | Open | Pending verification |
| Q6 | Does `runtime_` ever appear as a hyphenated custom element tag (since custom element tags require a `-`), and how are `runtime_*` tags formatted in practice? | Search live Lightning DOM for `runtime_` tag names / attributes. | Open | Pending verification |
| Q7 | Are Aura components reliably identified via `data-aura-class` and `data-aura-rendered-by` without excessive noise from internal Aura wrapper divs? | Inspect Aura-heavy pages (e.g. Setup or Aura record components) and check what `data-aura-class` values represent meaningful components. | Open | Scanner skips `script`, `style`, `svg`, and `noscript` subtrees before classification (`scanner.ts`) to reduce traversal overhead; unit-tested with synthetic fixtures, while live Lightning org verification confirming no real Aura component root resides inside `<svg>` or skipped subtrees is pending org access. |
| Q8 | Does `MutationObserver` on `document.body` / shadow roots fire cleanly on Lightning SPA navigation and dynamic tab switches when debounced at ~250 ms? | Navigate across records/tabs in Lightning without full reload and observe update timing and missed/late renders. | Open | Pending verification |
| Q9 | What exact Lightning URL patterns exist for record pages, custom objects, list views, home pages, App Builder, and Setup pages (including `?` params and `/lightning/r/.../view`)? | Capture URLs across all page types in a Developer Edition org and sandbox; cover in `url.test.ts`. | Open | Implemented `parseLightningUrl` in `src/lib/url.ts` for `/lightning/r/...`, `/lightning/o/...`, `/lightning/page/...`, `/lightning/n/...`, `/lightning/setup/...`, and `/visualEditor/appBuilder.app`; live org URL edge cases still need verification. |
| Q10 | Does mapping `*.lightning.force.com` (including Enhanced Domains and sandbox domains like `*.sandbox.lightning.force.com`) to `*.my.salesforce.com` always resolve the valid API host? | Test host derivation and `GET /services/data/` on Developer Edition, Enhanced Domain, and Sandbox orgs. | Open | Implemented suffix mapping in `resolveApiHost` (`session.ts`) for `.lightning.force.com` and `.my.salesforce-setup.com`; live Enhanced Domain / sandbox verification pending. |
| Q11 | Does reading the `sid` cookie via `chrome.cookies` on `*.my.salesforce.com` work as `Authorization: Bearer <sid>` for REST, UI API, and Tooling API calls (including when multiple `sid` cookies exist)? | Test `session.ts` against a live org when logged in normally; verify cookie domain/path selection when multiple `sid` cookies are present. | Open | `selectSessionCookie` prefers exact API host domain match over parent wildcard domain; live `HttpOnly` cookie verification pending. |
| Q12 | Does `GET /services/data/` succeed cleanly on `*.my.salesforce.com` and return the latest API version usable by both UI API and Tooling API? | Call `GET /services/data/` with and without `Authorization` header on a live org and inspect version list. | Open | `getLatestApiVersion` implemented and tested against sanitized fixture `tests/fixtures/services-data-versions.json`; live org verification pending. |
| Q13 | What is the exact JSON structure of `GET /services/data/vXX.X/ui-api/record-ui/{recordId}` for record type (ID, name, developerName) and assigned page layout ID? | Call endpoint on Account/Contact/Opportunity (with and without multiple record types) and save sanitized fixture in `tests/fixtures/`. | Open | `parseRecordUiResponse` implemented against sanitized fixtures (`record-ui-account.json`, `record-ui-master.json`) matching 15/18-char IDs and discarding `fields`; live org verification of `developerName` presence in `recordTypeInfos` pending. |
| Q14 | How does `/ui-api/record-ui/{recordId}` represent the `Master` record type or objects with no custom record types, and does `layoutId` always appear in `layouts[objectApiName]`? | Test on an object with only Master record type and an object with 2+ custom record types. | Open | Implemented fallback to `012000000000000AAA` (`Master`) and layout mode fallbacks in `uiApi.ts`; live verification pending. |
| Q15 | Does `GET /services/data/vXX.X/tooling/query?q=SELECT+Id,Name+FROM+Layout+WHERE+Id='...'` work for standard users vs System Administrators, and what Salesforce permissions are required? | Test Tooling API `Layout` query with an Admin profile and check required permissions (`View Setup and Configuration`, `API Enabled`, etc.). | Partially Verified (Docs) | Verified via Salesforce Tooling API documentation that `Layout` requires `View Setup and Configuration` or `Modify All Data`. `FullName` (`Object-LayoutName` format for Metadata API) is a virtual field valid only on single-row queries (`WHERE Id='...'`); `fetchLayoutName` queries `Id,Name,FullName` and falls back to `Id,Name` if `400`/`403` occurs. Live permission testing pending. |
| Q16 | (Phase 5) Does the live Lightning DOM expose any attribute or element containing the active `FlexiPage` API name or ID? | Inspect live DOM during `flexipage-spike`. | Open | Live DOM inspection blocked in headless environment (no org credentials); DOM wrapper heuristics rated `low` confidence and not relied upon as definite. |
| Q17 | (Phase 5) Do Lightning page load network responses expose the active `FlexiPage` developer name or ID reliably? | Inspect network responses in a temporary debug build during `flexipage-spike`. | Open | Live network inspection not run (no org access); intercepting internal Aura payloads in production also conflicts with `02-extension-security.md` minimal permissions/stability. |
| Q18 | (Phase 5) Which Tooling API queries on `FlexiPage` (and assignment/override objects) work, what permissions do they need, and can they distinguish the active FlexiPage vs returning candidates? | Test Tooling API queries on `FlexiPage` filtered by object during `flexipage-spike`. | Partially Verified (Docs) | Verified via Salesforce Tooling API documentation that `FlexiPage` exposes `Id`, `DeveloperName`, `MasterLabel`, `Type='RecordPage'`, and `EntityDefinitionId` (object API name for standard objects, `EntityDefinition.DurableId` for custom objects). Implemented in `tooling.ts` as **candidates**; live org execution pending. |

---

## 5. FlexiPage Spike Findings Log (Phase 5)

### FlexiPage Method: Live DOM Attribute / Wrapper Tag Inspection
- **Method:** Inspect rendered Lightning record page DOM (`one-record-home-flexipage2`, `flexipage-*`, `forcegenerated-flexipage_*`) for active FlexiPage API name or ID.
- **Result:** Not tested against a live org in this headless workspace (no Developer Edition org credentials available). Based on documented LWC/Lightning DOM architecture, wrapper tags are internal implementation details subject to change without notice.
- **Confidence:** `low`
- **Limitations:** No live verification yet; Salesforce explicitly warns against relying on internal DOM structures; cannot reliably reflect App/RecordType/Profile overrides across releases or Locker/LWS boundaries.
- **Decision:** Rejected as an authoritative detection method.

### FlexiPage Method: Page-Load Network Payload Interception
- **Method:** Inspect Aura / UI API network payloads on page load for internal FlexiPage definition metadata.
- **Result:** Not tested against a live org in this headless workspace.
- **Confidence:** `low`
- **Limitations:** Relies on undocumented internal Aura transport formats, misses client-cached SPA navigations, and production interception would require intrusive page-world hooks or broader permissions contrary to `02-extension-security.md`.
- **Decision:** Rejected for production implementation.

### FlexiPage Method: Tooling API `FlexiPage` Query (Candidates Fallback)
- **Method:** `GET /services/data/vXX.X/tooling/query?q=SELECT+Id,DeveloperName,MasterLabel+FROM+FlexiPage+WHERE+Type='RecordPage'+AND+EntityDefinitionId='...'` (resolving `EntityDefinition.DurableId` via `QualifiedApiName` first for custom `__c`/namespaced objects).
- **Result:** Tooling API schema verified against Salesforce Developer Documentation (`FlexiPage` + `EntityDefinition`); implemented and unit-tested against sanitized fixtures (`tooling-flexipage.json`, `tooling-entity-definition.json`). Live org query verification pending.
- **Confidence:** `medium` (as a **possible match** candidates list) / `low` (for single exact assignment, since `FlexiPage` alone does not encode active App + RecordType + Profile assignment precedence and an org may have inactive or multiple RecordPages per object).
- **Limitations:** Requires Tooling API read permissions (`View Setup and Configuration` / `API Enabled`); lists all `RecordPage` FlexiPages for the object rather than proving which single page is active.
- **Decision:** **Adopted (Candidates Approach)** — implemented in `src/lib/salesforce/tooling.ts`, cached in `src/lib/cache.ts`, and displayed in `PageHeader.tsx` strictly under a **Possible match** label (never presented as a confirmed fact).

### FlexiPage Method: Tooling / Metadata API `ActionOverride` & `ProfileActionOverride` Precedence
- **Method:** Inspect `CustomObject.actionOverrides` (org-default `Flexipage` override) and `CustomApplication.profileActionOverrides` (app + profile + record type precedence matrix: App+Profile+RecordType -> App+Profile -> App Default -> Org Default -> Standard Page Layout).
- **Result:** Verified via Salesforce Metadata & Tooling API documentation that Lightning record page assignments live on `CustomObject` (`ActionOverride`) and `CustomApplication` (`ProfileActionOverride`), not on the `FlexiPage` record itself. Live Tooling API query execution against `ActionOverride` / `CustomApplication` not tested without org access.
- **Confidence:** `low`–`medium` without live org verification (additionally requires knowing the active Lightning App and User Profile in context, plus admin/metadata read permissions).
- **Limitations:** Cannot confirm the active Lightning App from URL alone in all navigation flows; querying `CustomApplication` metadata across apps adds multiple API round-trips and fails for users without setup/metadata access.
- **Decision:** **Deferred / Not Adopted for v1** — keep the **Possible match** `FlexiPage` candidates list until live org testing verifies reliable App/Profile/RecordType override resolution.

---

## 6. Salesforce CLI Retrieve & Setup / App Builder URL Verification (Developer Quick Actions)

### Metadata API Type Names (`sf project retrieve start --metadata <Type>:<Member>`)
Verified against Salesforce CLI (`sf`) documentation:
- **Custom LWC:** `LightningComponentBundle:<camelCaseName>` (e.g., `sf project retrieve start --metadata LightningComponentBundle:myComponent`).
- **Custom Aura:** `AuraDefinitionBundle:<BundleName>` (note: Lightning DOM renders custom org Aura `c:MyAuraCmp` in `data-aura-class` as `cMyAuraCmp`; standard Salesforce Aura components such as `forceChatterFeed` and anonymous `data-aura-rendered-by` nodes cannot be retrieved and are disabled in the UI).
- **Lightning Record Page:** `FlexiPage:<DeveloperName>` (e.g., `sf project retrieve start --metadata FlexiPage:Account_Enterprise_Page`).
- **Page Layout:** `Layout:<ObjectApiName>-<LayoutName>` (hyphen separator, not dot; quoted when the name contains spaces, e.g., `sf project retrieve start --metadata "Layout:Account-Enterprise Account Layout"`).
- **Non-retrievable items:** Managed package (`managed_package`), base Lightning (`lightning-*`), standard Salesforce platform (`force-*`, `flexipage-*`, `records-*`, `forcegenerated-*`, `runtime_*`), standard Aura, and `other` components are disabled with an explanatory tooltip.

### Setup & Lightning App Builder URL Formats
- **Verified Setup URLs (documented & shipped):**
  - Object Manager object view: `/lightning/setup/ObjectManager/<ObjectOrEntityDurableId>/view` (custom `__c` objects use `EntityDefinition.DurableId`; omitted if `DurableId` is unavailable).
  - Object Manager Page Layouts list: `/lightning/setup/ObjectManager/<ObjectOrEntityDurableId>/PageLayouts/view`.
  - Setup Lightning Pages list: `/lightning/setup/FlexiPageList/home`.
  - Setup Lightning Components list (for custom LWCs): `/lightning/setup/LightningComponentBundles/home`.
- **Unverified Deep-Link URLs (omitted per policy — live org verification pending):**
  - Direct Page Layout detail URL (`/lightning/setup/ObjectManager/<obj>/PageLayouts/<layoutId>/view`): not reliably verified in public Salesforce docs across standard/custom objects; omitted in favor of `.../PageLayouts/view`.
  - Direct Lightning App Builder URL (`/visualEditor/appBuilder.app?id=<0M0>` vs `/lightning/setup/FlexiPages/page?address=%2FvisualEditor%2FappBuilder.app%3FpageId%3D<0M0>`): internal One.app/VisualEditor routing is undocumented as a stable contract and varies across releases; omitted in favor of `/lightning/setup/FlexiPageList/home`.
  - Direct LWC / Aura bundle Setup detail URL: requires querying `LightningComponentBundle.Id` / `AuraDefinitionBundle.Id` and live verification; omitted in favor of `/lightning/setup/LightningComponentBundles/home` (and omitted for Aura).
