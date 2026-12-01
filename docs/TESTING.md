# Testing Strategy: SF Page Inspector

## 1. Test Pyramid & Tooling
| Layer | Tool | Scope | Location |
| --- | --- | --- | --- |
| Unit & parser tests | **Vitest** | All pure modules in `src/lib/` (`scanner`, `naming`, `categorize`, `highlight` helpers, `url`, `messages`, `cache`, `session` host helpers, `client`, `uiApi`, `tooling`) | `tests/unit/` |
| Fixtures | JSON / HTML | Sanitized Lightning DOM snippets and Salesforce REST/UI/Tooling API payloads | `tests/fixtures/` |
| End-to-End (E2E) | **Playwright** | Unpacked MV3 extension loaded in Chromium against mocked or Developer Edition Salesforce pages | `tests/e2e/` |
| Static checks | ESLint, Prettier, `tsc --noEmit` | Strict TypeScript (`no any`), formatting, lint rules | Repo root scripts |

---

## 2. Running Tests (once Phase 1 scaffold is initialized)
- **Unit tests:** `npm test` (or `npx vitest run`)
- **Watch mode:** `npx vitest`
- **Type-check:** `npx tsc --noEmit`
- **Lint & format check:** `npm run lint` / `npx prettier --check .`
- **E2E tests:** `npm run test:e2e` (builds extension, launches Chromium with `--load-extension`, runs Playwright specs)

---

## 3. Fixture Sanitization Rules (Mandatory)
Before saving any DOM snapshot or API JSON into `tests/fixtures/`:
1. Remove all real Salesforce Org IDs (`00D...`), User IDs (`005...`), and real Record IDs; replace with valid-format synthetic IDs (e.g., `001000000000001AAA`).
2. Remove all real names, emails, phone numbers, addresses, and custom record field values; replace with neutral synthetic placeholders.
3. Never commit `sid` cookies, `Authorization` headers, refresh tokens, or real org subdomains if private.
4. Keep component tag names, structure, shadow roots, and Salesforce API response keys intact so parsers are tested against realistic shapes.

---

## 4. Required Edge-Case Coverage
- **Naming (`naming.ts`):** `c-my-component` -> `myComponent` (`namespace: 'c'`), managed package `pkg-widget-card` -> `pkg/widgetCard`, multi-hyphen names, single-word suffixes.
- **Categorization (`categorize.ts`):** `c-`, `lightning-`, `force-`, `flexipage-`, `records-`, `forcegenerated-`, `runtime_`, managed packages, unknown prefixes, Aura elements (`data-aura-class`, `data-aura-rendered-by`).
- **DOM Scanner (`scanner.ts`):** Nested open `shadowRoot` trees, slotted elements, deduplication, max depth guard, empty/non-Lightning DOM.
- **URL Parser (`url.ts`):** Standard record page, custom object (`__c`) record page, Setup page, App Builder page, List View, Home page, Sandbox URL, non-Salesforce URL.
- **Messaging (`messages.ts`):** Valid/invalid payloads for every message type; malformed input rejection without `any`.
- **Salesforce APIs (`client.ts`, `uiApi.ts`, `tooling.ts`, `cache.ts`):** `401`, `403`, `404`, network failure, cache hit/miss/expiry/clear.

---

## 5. Live Org Verification & Credentials
- E2E tests against a Salesforce Developer Edition org require credentials provided solely through local environment variables (e.g., `.env`, excluded from git via `.gitignore`). Never commit credentials.
- DOM scanning must be verified against both **Lightning Locker** and **Lightning Web Security (LWS)** orgs.
- A phase is only complete when all checks pass and its exit checklist in `docs/TASKS.md` is ticked.
