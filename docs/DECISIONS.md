# Architecture & Design Decisions Log

Record every architectural, dependency, permission, tooling, or spec-deviation decision here with date, decision, reason, and alternatives considered.

---

| Date | Decision | Reason | Alternatives Considered |
| --- | --- | --- | --- |
| 2026-12-01 | Keep workspace root folder named `PageLens` while naming the extension product `SF Page Inspector` | Workspace directory `/home/ayushtiwari/Desktop/PageLens` already exists with `SPEC.md`; renaming the enclosing workspace directory is unnecessary and would disrupt active workspace paths. | Rename workspace folder to `sf-page-inspector`. |
| 2026-12-01 | Store workspace rules, skills, and workflows under `.agent/` | Antigravity natively discovers `.agent/` customizations (`rules/`, `skills/`, `workflows/`) and matches `SPEC.md` Section 4. `AGENTS.md` at the repo root serves as the cross-tool fallback. | Use `.agents/` instead of `.agent/`. |
| 2026-12-01 | Add a root `.gitignore` in Phase 0 alongside `git init` | Ensures future build outputs (`.wxt/`, `.output/`, `dist/`), `node_modules/`, and `.env` credentials (per `.agent/rules/04-testing.md`) are never accidentally committed. | Defer `.gitignore` until Phase 1 scaffold. |
| 2026-12-01 | Defer `package.json`, `tsconfig.json`, `wxt.config.ts`, and all `.ts`/`.tsx` files until Phase 1, using `.gitkeep` in skeleton directories | `SPEC.md` Section 5 Phase 0 explicitly forbids writing feature code and specifies creating an empty folder skeleton with `.gitkeep` placeholders. | Create empty `.ts` stub files in Phase 0. |
| 2026-12-01 | Use `@preact/preset-vite` + `preact` (10.x) in `wxt.config.ts` rather than a `@wxt-dev/module-preact` package | `@wxt-dev/module-preact` does not exist on npm; `@preact/preset-vite` integrates Preact JSX/HMR directly into WXT's Vite pipeline without switching to React. | Switch to `@wxt-dev/module-react` + `react`. |
| 2026-12-01 | Configure `srcDir: 'src'` in `wxt.config.ts` and add `vitest.config.ts` with `jsdom` | Matches `SPEC.md` Section 4 (`src/entrypoints/...`) and enables realistic DOM/Shadow DOM unit testing for `scanner.ts` in Vitest. | Move `entrypoints/` to repo root or use `happy-dom`. |
| 2026-12-01 | Allow `_` and `.` characters in `VALID_CUSTOM_ELEMENT_PATTERN` in `categorize.ts` | Real Salesforce `forcegenerated-*` tags include underscores (e.g. `forcegenerated-adg-rollup_component`) and HTML custom element names permit `_` and `.`. | Strict alphanumeric-plus-hyphen regex only. |
| 2026-12-01 | Return URL-derived `PageContext` with optional `contextError` when Salesforce session/UI API calls fail | Lets `PageHeader` still show the parsed org host, object API name, record ID, and page type alongside a clear error banner instead of blanking out the header. | Return `{ ok: false, error }` for any session/API failure. |
| 2026-12-01 | Discard `record.fields` inside `parseRecordUiResponse` (`uiApi.ts`) | Upholds `02-extension-security.md` by ensuring customer record field values never leave the parser or reach UI state or future exports. | Retain full UI API record payload in memory. |
| 2026-12-02 | Key layout metadata cache by canonical `apiHost` (`*.my.salesforce.com`) and store only `{ orgHost, objectApiName, recordTypeId, recordTypeName, recordTypeDeveloperName, layoutId, layoutName, cachedAt }` | Avoids duplicate cache entries if the same org is accessed via different host aliases and ensures zero `sid` or record field data ever enters `chrome.storage.local`. | Key by page host (`*.lightning.force.com`). |
