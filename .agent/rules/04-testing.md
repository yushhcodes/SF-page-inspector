# Rule 04: Testing Standards

## Unit Testing (Vitest)
- Every module and pure function in `src/lib/` must have corresponding unit tests in `tests/unit/`.
- Parsers and API clients (`scanner.ts`, `naming.ts`, `categorize.ts`, `url.ts`, `uiApi.ts`, `tooling.ts`) must be tested against saved fixtures in `tests/fixtures/`.
- **Fixture sanitization:** All fixtures in `tests/fixtures/` must be sanitized before committing — strip real org IDs, user names, record field values, emails, real record IDs (replace with synthetic valid-format IDs), and any session tokens or cookies.
- **Required edge cases:**
  - Component naming & categorization: `c-` custom LWCs, managed packages (`ns-comp`), `lightning-` base components, standard platform prefixes (`force-`, `flexipage-`, `records-`, `forcegenerated-`, `runtime_`), unknown hyphenated elements, Aura markers (`data-aura-class`, `data-aura-rendered-by`), nested open shadow roots, slotted elements.
  - URL parsing (`url.ts`): standard record pages, custom object record pages, Setup pages, App Builder pages, list views, home pages, sandbox domains, classic-vs-lightning edge cases, invalid/non-Salesforce URLs.

## End-to-End Testing (Playwright)
- E2E tests in `tests/e2e/` load the built unpacked Chrome extension (`WXT` output) in Chromium via Playwright.
- Live-org E2E tests run against a Salesforce Developer Edition org; credentials must come from environment variables (e.g., `.env` excluded by `.gitignore`) and must **never** be committed.
- Verify DOM scanning across both **Lightning Locker** and **Lightning Web Security (LWS)** orgs where available.

## Phase Completion Gate
- A phase is **not complete** until all lint, type-check, and relevant unit/E2E tests pass and every item on the phase's exit checklist in `docs/TASKS.md` is verified and ticked.
