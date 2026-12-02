# SF Page Inspector

A strictly read-only Chrome extension (Manifest V3) built with WXT, TypeScript, and Preact that shows the anatomy of any Salesforce Lightning page in a Chrome Side Panel.

## What It Shows
- **Page Context:** Object API name, record ID, page type (`Record Page`, `List View`, `Home`, `Setup`, `App Builder`), and org host.
- **Record Type:** Name, developer name (when provided by UI API), and ID for the current record.
- **Page Layout:** Assigned page layout name and ID (controls fields, related lists, and classic buttons).
- **Lightning Record Page (FlexiPage):** Matching `RecordPage` FlexiPage metadata for the object, clearly labelled as **Candidates (unconfirmed)** unless exact assignment can be verified (never presents a guess as fact).
- **Components:** Every LWC, Aura, managed package, base Lightning, and platform Salesforce component on the page (including inside open shadow roots and slots), collapsed with instance counts.

## Features
- **Search & Category Filtering:** Filter by `Custom LWC`, `Managed Package`, `Standard Salesforce`, `Aura`, and `Other`, or search by name, raw tag, or namespace.
- **Visual Highlighting:** Hover or focus any component row to outline it non-destructively on the Salesforce page; click (or press Enter) to scroll it into view.
- **Live Updates & SPA Navigation:** Automatically updates as Lightning renders new components (`MutationObserver`, 250 ms debounce) or navigates between records without reloading.
- **Metadata-Only Exports:** Export the page anatomy report as JSON or Markdown (contains zero session tokens or record field values).
- **Clear Cache:** 24-hour local metadata cache in `chrome.storage.local` with one-click invalidation.

## Install (Unpacked in Chrome)
1. Clone or open the repository and install dependencies:
   ```bash
   npm install
   ```
2. Build the production MV3 extension:
   ```bash
   npm run build
   ```
3. Open Chrome and navigate to `chrome://extensions`.
4. Enable **Developer mode** (top-right toggle).
5. Click **Load unpacked** and select `.output/chrome-mv3`.
6. Open any Salesforce Lightning page (`https://*.lightning.force.com/...`) and click the **SF Page Inspector** toolbar icon to open the side panel.

## Usage
- On a Lightning record page, the header shows the object, record ID, record type, page layout, and FlexiPage candidates.
- Use the search box or category chips to narrow down components; click **Copy** on any row to copy the normalized component name (`myComponent`, `ns/widget`, etc.).
- Click **Export JSON** or **Export MD** to download a metadata-only report.
- Click **Clear cache** to flush cached layout and FlexiPage metadata, or **Rescan** to re-scan the current DOM.

## Development & Verification Commands
```bash
npm run dev           # Start WXT dev server
npm run build         # Production Chrome MV3 build (.output/chrome-mv3)
npm run zip           # Create Chrome Web Store zip package
npm run typecheck     # TypeScript strict check (tsc --noEmit)
npm run lint          # ESLint strict check (zero any)
npm run format:check  # Prettier formatting check
npm test              # Vitest unit tests (tests/unit/)
npm run test:e2e      # Playwright unpacked extension E2E tests (tests/e2e/)
```

## Security & Privacy Guarantees
- **Read-only:** Issues `GET` requests only against Salesforce; never issues `POST`, `PATCH`, `PUT`, or `DELETE`.
- **Minimal permissions:** `cookies`, `sidePanel`, `storage`, `activeTab`, `scripting`, and Salesforce domains only.
- **In-memory session handling:** The `sid` cookie is used only in memory in the background service worker to authenticate requests to your own org (`*.my.salesforce.com`) and is never logged, stored, or exported.
- **No telemetry:** Zero analytics, tracking, `eval`, or remote code.

## Known Limitations (v0.1.0)
- **FlexiPage exact assignment:** Tooling API `FlexiPage` queries list all `RecordPage` definitions for an object rather than resolving Org/App/RecordType/Profile activation rules; results are shown honestly as **Candidates (unconfirmed)**.
- **Closed Shadow Roots:** Only open `shadowRoot` trees can be traversed from a content script.
- **Live Salesforce Org Verification:** Unit and Playwright E2E tests pass against sanitized fixtures and a mocked Chromium MV3 harness; live Developer Edition org verification (`Q1`–`Q18` in [docs/SALESFORCE-NOTES.md](./docs/SALESFORCE-NOTES.md)) requires loading the unpacked extension in Chrome while logged into a Salesforce org.

## Key Documents
- [SPEC.md](./SPEC.md) — Build specification
- [docs/PRD.md](./docs/PRD.md) — Product requirements & user stories
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Architecture, data flow, and messaging contract
- [docs/SALESFORCE-NOTES.md](./docs/SALESFORCE-NOTES.md) — Salesforce assumptions, open questions, and FlexiPage spike findings
- [docs/TASKS.md](./docs/TASKS.md) — Phase-by-phase task checklist
- [docs/DECISIONS.md](./docs/DECISIONS.md) — Architectural and tooling decisions
- [docs/TESTING.md](./docs/TESTING.md) — Testing strategy & fixture sanitization rules
- [docs/RELEASE.md](./docs/RELEASE.md) — Chrome Web Store checklist, privacy policy draft, and changelog
