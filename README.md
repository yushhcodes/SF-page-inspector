# SF Page Inspector

A read-only Chrome extension (Manifest V3) built with WXT, TypeScript, and Preact that reveals the anatomy of any Salesforce Lightning page in a Chrome Side Panel.

## What It Shows
- **Components:** Every LWC, Aura, managed package, and standard Salesforce component rendered on the active page (including inside open shadow DOM), with normalized names, categories, and counts.
- **Record Type:** Name, developer name, and ID of the current record's record type.
- **Page Layout:** Assigned page layout name for the current record type and profile (controls fields, related lists, and buttons).
- **Lightning Record Page (FlexiPage):** Name of the active FlexiPage when determinable reliably, or clearly labelled *candidates* when ambiguous.
- **Page Context:** Object API name, record ID, page type, and org host.

## Tech Stack
- **Extension Framework:** WXT (Chrome Manifest V3)
- **Language:** TypeScript (`strict: true`, no `any`)
- **UI:** Preact + plain CSS with CSS variables (`prefers-color-scheme`)
- **Testing:** Vitest (unit) + Playwright (E2E)
- **Tooling:** ESLint, Prettier, npm

## Project Status
**Phase 0 (Foundation) complete.** Documentation, rules, skills, workflows, and the repository skeleton are in place. Feature implementation begins in Phase 1.

## Planned Setup & Development Steps (Phase 1+)
> Note: `package.json` and build scripts are initialized in Phase 1.

Once Phase 1 is complete:
1. Install dependencies:
   ```bash
   npm install
   ```
2. Run unit tests:
   ```bash
   npm test
   ```
3. Run development build:
   ```bash
   npm run dev
   ```
4. Load the unpacked extension in Chrome:
   - Open `chrome://extensions`
   - Enable **Developer mode**
   - Click **Load unpacked** and select the generated WXT build directory (`.output/chrome-mv3`)

## Security & Privacy Principles
- **Strictly read-only:** Never writes metadata or record data to Salesforce (`GET` requests only).
- **Minimal permissions:** `cookies`, `sidePanel`, `storage`, `activeTab`, `scripting`, and Salesforce domain hosts only.
- **No secret leakage:** The `sid` cookie is used only in memory for requests to the user's own org and is never logged, stored, or exported.

## Key Documents
- [SPEC.md](./SPEC.md) — Full build specification (source of truth)
- [AGENTS.md](./AGENTS.md) — Agent entry guide
- [docs/PRD.md](./docs/PRD.md) — Product requirements & user stories
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Architecture, data flow, and messaging contract
- [docs/SALESFORCE-NOTES.md](./docs/SALESFORCE-NOTES.md) — Salesforce assumptions & open verification questions
- [docs/TASKS.md](./docs/TASKS.md) — Phase-by-phase task checklist (Phases 1–6)
- [docs/DECISIONS.md](./docs/DECISIONS.md) — Architectural and tooling decision log
- [docs/TESTING.md](./docs/TESTING.md) — Test strategy and fixture sanitization rules
