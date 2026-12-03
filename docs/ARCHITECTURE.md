# Architecture: SF Page Inspector

## 1. Fixed Tech Stack

| Layer               | Choice                                                                          |
| ------------------- | ------------------------------------------------------------------------------- |
| Extension framework | **WXT** (Vite-based), Chrome Manifest V3                                  |
| Language            | **TypeScript** (`strict: true`, no `any`)                             |
| UI                  | **Preact** (or React only if required by WXT template), Chrome Side Panel |
| Styling             | Plain CSS with CSS variables; light & dark themes via `prefers-color-scheme`  |
| Storage             | `chrome.storage.local` (settings and metadata cache only)                     |
| Unit tests          | **Vitest**                                                                |
| E2E tests           | **Playwright** (loads unpacked extension)                                 |
| Lint / Format       | ESLint + Prettier                                                               |
| Package manager     | `npm`                                                                         |

No additional runtime dependencies may be added without recording the justification and alternatives in `docs/DECISIONS.md`.

---

## 2. Runtime Contexts & Data Flow

SF Page Inspector separates browser integration from pure domain logic across three Chrome extension runtime contexts and one shared library:

1. **Content Script (`src/entrypoints/content.tsx`)**
   - Runs in the Salesforce Lightning tab (isolated world).
   - Walks DOM and open `shadowRoot` trees + slotted content (`scanner.ts`), observes DOM mutations with debouncing (~250 ms), renders non-destructive highlight overlays (`highlight.ts` at `z-index: 2147483647`), and mounts the floating inspector UI (`src/ui/InspectorApp.tsx`) inside an isolated Shadow DOM host (`data-sfpi-ui="true"`, `z-index: 2147483646`) one layer above Salesforce without reducing viewport size.
   - Cannot inspect component JS state in the page world (and does not need to for v1).
2. **Background Service Worker (`src/entrypoints/background.ts`)**
   - Enables the toolbar action only on Salesforce domains and toggles the floating overlay via `TOGGLE_OVERLAY` (`chrome.action.onClicked`), pushing `PAGE_URL_CHANGED` on SPA navigation.
   - Reads the `sid` cookie in memory via `chrome.cookies` (`session.ts`).
   - Resolves `*.lightning.force.com` -> `*.my.salesforce.com`, discovers the latest API version, and issues read-only `GET` requests to UI API (`uiApi.ts`) and Tooling API (`tooling.ts`).
   - Caches metadata in `chrome.storage.local` (`cache.ts`) and detects Lightning SPA URL/tab navigation.
3. **Shared UI (`src/ui/`) & Side Panel Fallback (`src/entrypoints/sidepanel/`)**
   - Preact UI rendering `InspectorApp`, `PageHeader`, `FilterBar`, `ComponentList`, `ComponentRow`, and `ExportMenu`, styled via `src/ui/inspector.css` (`prefers-color-scheme` light/dark).
   - Talks to the background worker via typed messages (`GET_PAGE_CONTEXT`, `CLEAR_CACHE`) and scans/highlights directly in-process in overlay mode (or via tab messages in standalone sidepanel mode).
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
│   │   ├── content.tsx
│   │   └── sidepanel/
│   │       ├── index.html
│   │       ├── main.tsx
│   │       └── App.tsx
│   ├── ui/
│   │   ├── InspectorApp.tsx
│   │   ├── inspector.css
│   │   └── components/
│   │       ├── ComponentDetailCard.tsx
│   │       ├── ComponentList.tsx
│   │       ├── ComponentRow.tsx
│   │       ├── CopyButton.tsx
│   │       ├── ExportMenu.tsx
│   │       ├── FilterBar.tsx
│   │       ├── Icons.tsx
│   │       └── PageHeader.tsx
│   ├── lib/
│   │   ├── salesforce/
│   │   │   ├── client.ts
│   │   │   ├── quickActions.ts
│   │   │   ├── session.ts
│   │   │   ├── uiApi.ts
│   │   │   └── tooling.ts
│   │   ├── dom/
│   │   │   ├── scanner.ts
│   │   │   ├── categorize.ts
│   │   │   ├── naming.ts
│   │   │   └── highlight.ts
│   │   ├── export.ts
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

| Message                | From -> To          | Payload                    | Response                                    |
| ---------------------- | ------------------- | -------------------------- | ------------------------------------------- |
| `GET_COMPONENTS`     | panel -> content    | none                       | list of scanned components                  |
| `COMPONENTS_UPDATED` | content -> panel    | list of scanned components | none (push event)                           |
| `HIGHLIGHT`          | panel -> content    | component id               | acknowledgement / error                     |
| `CLEAR_HIGHLIGHT`    | panel -> content    | none                       | acknowledgement / error                     |
| `GET_PAGE_CONTEXT`   | panel/overlay -> background | tab URL                    | object, record type, layout, flexipage info |
| `CLEAR_CACHE`        | panel/overlay -> background | none                       | `{ ok: true }` / error                    |
| `TOGGLE_OVERLAY`     | background -> content       | none                       | `{ ok: true }` / error                    |
| `PAGE_URL_CHANGED`   | background -> content       | `{ url: string }`          | `{ ok: true }` / error                    |
| `SET_INSPECT_MODE`   | panel -> content            | `{ enabled: boolean }`     | `{ ok: true }` / error                    |
| `COMPONENT_IDENTIFIED` | content -> panel          | `{ component, inspectCancelled? }` | none (push event)                  |

---

## 5. Security Boundaries

- **Allowed permissions:** `cookies`, `sidePanel`, `storage`, `activeTab`, `scripting`, and Salesforce host patterns only.
- **In-memory session:** `sid` is never persisted to `chrome.storage.local`, logged, or included in exports.
- **Read-only:** HTTP client enforces `GET`-only semantics.
- **Safe rendering:** All page-derived strings are rendered via Preact text escaping; `innerHTML` is prohibited for untrusted strings.
