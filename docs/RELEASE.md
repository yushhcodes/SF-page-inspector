# Release Preparation: Chrome Web Store Checklist & Privacy Statement

## 1. Chrome Web Store Assets Checklist (v0.1.0)
- [ ] **Extension Package:** Run `npm run build` and `npm run zip` to produce the clean MV3 zip archive from `.output/chrome-mv3/`.
- [ ] **Store Icons:**
  - Extension icon `16x16`, `32x32`, `48x48`, `128x128` PNG (added under `public/icon/` or `src/assets/`).
  - Chrome Web Store promotional tile (`440x280` PNG) and optional marquee (`1400x560` PNG).
- [ ] **Screenshots (`1280x800` or `640x400` PNG):**
  - Side panel showing Object, Record Type, Page Layout, and FlexiPage candidates on a Lightning record page.
  - Category filter chips + search + duplicate count badges.
  - Hover highlight overlay on a custom LWC (`c-*`) inside shadow DOM.
  - Export JSON / Markdown workflow.
- [ ] **Store Listing Copy:**
  - Short description (<= 132 chars): *"Read-only inspector showing Salesforce Lightning page components, record type, page layout, and FlexiPage candidates."*
  - Detailed description covering the distinction between Page Layout (fields/buttons) and FlexiPage (components), plus read-only & no-telemetry guarantees.
  - Category: **Developer Tools**.
- [ ] **Permission Justifications (for Chrome Web Store review):**
  - `cookies`: Reads the user's `sid` cookie on `*.my.salesforce.com` in memory only to authenticate read-only REST/UI/Tooling API `GET` calls to the user's own org.
  - `sidePanel`: Renders the inspector UI in Chrome's native side panel on Salesforce domains.
  - `storage`: Caches non-sensitive metadata (layout IDs/names, record type names, FlexiPage candidates) locally for 24 hours; never stores `sid` or record field data.
  - `activeTab` & `scripting`: Queries active Salesforce tab URL and communicates with the content script to scan rendered DOM components and draw temporary highlight overlays.
  - Host permissions (`*.salesforce.com`, `*.force.com`, `*.my.salesforce.com`, `*.lightning.force.com`, `*.salesforce-setup.com`, `*.sandbox.*`): Restricts extension execution and API calls exclusively to Salesforce domains.

---

## 2. Privacy Statement Draft

> **Privacy Policy — SF Page Inspector**
>
> SF Page Inspector is a strictly read-only Chrome extension designed for Salesforce administrators, developers, and consultants.
>
> **Data Accessed:**
> - **Page Component Structure:** On Salesforce Lightning pages you actively inspect, the extension reads custom element tag names and Aura component marker attributes from the page DOM to display component names and counts. It does not read or collect record field values.
> - **Salesforce Session Cookie (`sid`):** The background service worker reads your active Salesforce `sid` cookie solely in memory and transmits it only as a `Bearer` token to your own Salesforce org (`*.my.salesforce.com`) over HTTPS `GET` requests to fetch record type, page layout, and FlexiPage metadata.
> - **Local Cache:** Non-sensitive metadata (org host, object API name, record type name/ID, layout name/ID, and FlexiPage developer names/labels) is cached locally in `chrome.storage.local` to reduce API calls and can be cleared at any time using the **Clear cache** button.
>
> **Data Storage, Sharing, and Telemetry:**
> - SF Page Inspector **never** logs, persists, exports, or transmits your `sid` session cookie or Salesforce record field values.
> - SF Page Inspector collects **no analytics, tracking, or telemetry**, executes **no remote code**, and makes **no network requests** to any third-party server.
> - Exported JSON and Markdown reports remain strictly on your device and contain page metadata only.

---

## 3. Changelog

### `v0.1.0` (2026-12-02)
- Initial release of SF Page Inspector (Chrome MV3, WXT, TypeScript strict, Preact).
- Shadow-DOM-aware Lightning component scanner (`c-`, `lightning-`, platform prefixes, managed packages, and Aura markers).
- Read-only Salesforce UI API + Tooling API integration for object context, record type, and page layout name with 24h local metadata cache.
- Search, category filter chips, duplicate collapsing with counts, hover highlight + click-to-scroll overlays, copy component name, JSON/Markdown export, debounced `MutationObserver`, and Lightning SPA navigation updates.
- Honest Tooling API FlexiPage candidates display (`Candidates (unconfirmed)`).
- Explicit error states (`NO_SESSION`, `401`, `403`, `404`, `API_VERSION_MISMATCH`, `NETWORK_ERROR`, non-Salesforce tab), accessibility focus/ARIA polish, and Playwright unpacked extension E2E test coverage.
