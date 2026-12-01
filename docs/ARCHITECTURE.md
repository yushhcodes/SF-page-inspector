# Architecture: SF Page Inspector

## 1. Fixed Tech Stack
| Layer | Choice |
| --- | --- |
| Extension framework | **WXT** (Vite-based), Chrome Manifest V3 |
| Language | **TypeScript** (`strict: true`, no `any`) |
| UI | **Preact** (or React only if required by WXT template), Chrome Side Panel |
| Styling | Plain CSS with CSS variables; light & dark themes via `prefers-color-scheme` |
| Storage | `chrome.storage.local` (settings and metadata cache only) |
| Unit tests | **Vitest** |
| E2E tests | **Playwright** (loads unpacked extension) |
| Lint / Format | ESLint + Prettier |
| Package manager | `npm` |

No additional runtime dependencies may be added without recording the justification and alternatives in `docs/DECISIONS.md`.

---

## 2. Runtime Contexts & Data Flow

SF Page Inspector separates browser integration from pure domain logic across three Chrome extension runtime contexts and one shared library:

1. **Content Script (`src/entrypoints/content.ts`)**
   - Runs in the Salesforce Lightning tab (isolated world).
   - Walks DOM and open `shadowRoot` trees + slotted content (`scanner.ts`), observes DOM mutations with debouncing (~250 ms), and renders non-destructive highlight overlays (`highlight.ts`).
   - Cannot inspect component JS state in the page world (and does not need to for v1).
2. **Background Service Worker (`src/entrypoints/background.ts`)**
   - Reads the `sid` cookie in memory via `chrome.cookies` (`session.ts`).
   - Resolves `*.lightning.force.com` -> `*.my.salesforce.com`, discovers the latest API version, and issues read-only `GET` requests to UI API (`uiApi.ts`) and Tooling API (`tooling.ts`).
   - Caches metadata in `chrome.storage.local` (`cache.ts`) and detects Lightning SPA URL/tab navigation.
3. **Side Panel UI (`src/entrypoints/sidepanel/`)**
   - Preact UI rendering `PageHeader`, `FilterBar`, `ComponentList`, `ComponentRow`, and `ExportButton`.
   - Talks exclusively to the background worker and active tab's content script via typed messages.
4. **Shared Library (`src/lib/`)**
   - Pure TypeScript modules with no direct browser-context assumptions wherever possible so they can be unit-tested cleanly in Vitest.

```text
Side panel  ──request──▶  Background  ──REST/UI/Tooling API──▶  Salesforce
    ▲                         │
    │                         └──cache──▶ chrome.storage.local
    └──component list────  Content script (DOM scan on the active tab)
```

```mermaid
flowchart LR
    SP["Side Panel (Preact UI)"] -->|"GET_PAGE_CONTEXT / CLEAR_CACHE"| BG["Background Service Worker"]
    SP -->|"GET_COMPONENTS / HIGHLIGHT / CLEAR_HIGHLIGHT"| CS["Content Script (Isolated World)"]
    CS -->|"COMPONENTS_UPDATED"| SP
    BG -->|"GET (Bearer sid)"| SF["Salesforce (*.my.salesforce.com)"]
    BG <-->|"Metadata Cache (No sid)"| ST["chrome.storage.local"]
    CS -->|"Open Shadow DOM Scan & Overlay"| DOM["Lightning Page DOM"]
```

---

## 3. Target Directory Structure

```text
PageLens/ (sf-page-inspector)
├── AGENTS.md
├── README.md
├── SPEC.md
├── package.json                  # Phase 1
├── tsconfig.json                 # Phase 1
├── wxt.config.ts                 # Phase 1
├── .agent/
│   ├── rules/
│   │   ├── 00-project-overview.md
│   │   ├── 01-coding-standards.md
│   │   ├── 02-extension-security.md
│   │   ├── 03-salesforce-domain.md
│   │   ├── 04-testing.md
│   │   └── 05-workflow-and-docs.md
│   ├── skills/
│   │   ├── salesforce-dom-scanning/SKILL.md
│   │   ├── salesforce-api-access/SKILL.md
│   │   ├── extension-messaging/SKILL.md
│   │   └── flexipage-spike/SKILL.md
│   └── workflows/
│       ├── new-feature.md
│       ├── phase-checkpoint.md
│       └── release-check.md
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── SALESFORCE-NOTES.md
│   ├── TASKS.md
│   ├── DECISIONS.md
│   └── TESTING.md
├── src/
│   ├── entrypoints/
│   │   ├── background.ts
│   │   ├── content.ts
│   │   └── sidepanel/
│   │       ├── index.html
│   │       ├── main.tsx
│   │       ├── App.tsx
│   │       └── components/
│   │           ├── PageHeader.tsx
│   │           ├── ComponentList.tsx
│   │           ├── ComponentRow.tsx
│   │           ├── FilterBar.tsx
│   │           └── ExportButton.tsx
│   ├── lib/
│   │   ├── salesforce/
│   │   │   ├── client.ts
│   │   │   ├── session.ts
│   │   │   ├── uiApi.ts
│   │   │   └── tooling.ts
│   │   ├── dom/
│   │   │   ├── scanner.ts
│   │   │   ├── categorize.ts
│   │   │   ├── naming.ts
│   │   │   └── highlight.ts
│   │   ├── url.ts
│   │   ├── messages.ts
│   │   └── cache.ts
│   ├── types/index.ts
│   └── assets/
└── tests/
    ├── unit/
    ├── fixtures/
    └── e2e/
```

---

## 4. Cross-Context Messaging Contract (`src/lib/messages.ts`)

All cross-context communication is defined via discriminated unions in `src/lib/messages.ts`. Handlers validate unknown incoming payloads with type guards and always return a typed success or typed error response (`never any`).

| Message | From -> To | Payload | Response |
| --- | --- | --- | --- |
| `GET_COMPONENTS` | panel -> content | none | list of scanned components |
| `COMPONENTS_UPDATED` | content -> panel | list of scanned components | none (push event) |
| `HIGHLIGHT` | panel -> content | component id | acknowledgement / error |
| `CLEAR_HIGHLIGHT` | panel -> content | none | acknowledgement / error |
| `GET_PAGE_CONTEXT` | panel -> background | tab URL | object, record type, layout, flexipage info |
| `CLEAR_CACHE` | panel -> background | none | `{ ok: true }` / error |

---

## 5. Security Boundaries
- **Allowed permissions:** `cookies`, `sidePanel`, `storage`, `activeTab`, `scripting`, and Salesforce host patterns only.
- **In-memory session:** `sid` is never persisted to `chrome.storage.local`, logged, or included in exports.
- **Read-only:** HTTP client enforces `GET`-only semantics.
- **Safe rendering:** All page-derived strings are rendered via Preact text escaping; `innerHTML` is prohibited for untrusted strings.
