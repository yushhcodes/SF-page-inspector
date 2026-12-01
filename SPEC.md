# SF Page Inspector: Antigravity Build Spec

*A complete, phase-by-phase instruction document for building a Chrome extension that shows the anatomy of any Salesforce Lightning page.*

---

## 0. How to use this document

1. Open an empty folder in Antigravity as the workspace.
2. Paste the **Kickoff Prompt** (Section 12) into the Agent Manager.
3. The agent must complete **Phase 0 (Foundation)** first: create all rules, skills, workflows and project docs. **No feature code is written in Phase 0.**
4. Review Phase 0 output, then let the agent continue phase by phase. Each phase ends with a checkpoint where the agent stops and reports.

The agent must treat this document as the source of truth. If something here conflicts with its own assumptions, this document wins. If something here is unclear or likely outdated (for example a Salesforce API detail), the agent must verify it, note the result in `docs/DECISIONS.md`, and continue.

---

## 1. Product brief

**Name:** SF Page Inspector **Type:** Chrome extension (Manifest V3) with a side panel UI. **Problem:** Admins and developers cannot easily see what a Lightning page is made of. Salesforce Inspector shows field API names, but nothing shows the page anatomy.

**What it shows for the current Salesforce page:**

| Item | Description |
| --- | --- |
| Components | Every LWC, Aura and standard Salesforce component on the page, with names, category and count |
| Record type | Name, developer name and ID of the current record’s record type |
| Page layout | Name of the page layout assigned for this record type and profile |
| Lightning record page (FlexiPage) | Name of the Lightning page, if it can be determined reliably (see Section 8) |
| Context | Object API name, record ID, page type, org host |

**Key distinction to show in the UI:** the *Lightning Record Page (FlexiPage)* controls which components appear; the *page layout* controls fields, related lists and buttons. Both are shown, clearly labelled.

**Target users:** Salesforce admins, developers, consultants. **Non-goals for v1:** editing metadata, writing to the org, Firefox/Safari support, `@api` property inspection, Apex call tracing.

---

## 2. Tech stack (fixed)

| Layer | Choice |
| --- | --- |
| Extension framework | **WXT** (Vite-based), Chrome Manifest V3 |
| Language | **TypeScript** in strict mode |
| UI | **Preact** (or React if WXT template requires it), side panel |
| Styling | Plain CSS with CSS variables; light and dark via `prefers-color-scheme` |
| Storage | `chrome.storage.local` (settings, cache) |
| Unit tests | **Vitest** |
| E2E tests | **Playwright** (loads the unpacked extension) |
| Lint/format | ESLint + Prettier |
| Package manager | npm |

Do not add other runtime dependencies without recording the reason in `docs/DECISIONS.md`.

---

## 3. Architecture overview

Three runtime contexts, one shared library:

1. **Content script** (runs in the Salesforce page): scans the DOM including open shadow roots, observes mutations, draws highlight overlays. It cannot see component JavaScript state (isolated world) and does not need to for v1.
2. **Background service worker:** resolves the session, calls Salesforce APIs, caches results, detects SPA navigation.
3. **Side panel:** the UI. Talks to the background and the content script through typed messages.
4. **Shared lib (`src/lib`)**: pure functions and typed clients with no browser-context assumptions where possible, so they are unit-testable.

**Data flow:**

```
Side panel  ──request──▶  Background  ──REST/UI/Tooling API──▶  Salesforce
    ▲                         │
    │                         └──cache──▶ chrome.storage.local
    └──component list────  Content script (DOM scan on the active tab)
```

---

## 4. Target file structure

```
sf-page-inspector/
├── AGENTS.md
├── README.md
├── package.json
├── tsconfig.json
├── wxt.config.ts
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
    ├── fixtures/          # saved DOM snippets and API JSON
    └── e2e/
```

> Antigravity note: workspace rules, skills and workflows are expected under `.agent/`. If the installed version uses a different folder name or format, the agent must adapt the location, keep the content, and record the change in `docs/DECISIONS.md`. `AGENTS.md` at the root is the cross-tool fallback and must always exist.

---

## 5. Phase plan

Each phase has deliverables and an **exit checklist**. The agent stops at the end of each phase, runs the `phase-checkpoint` workflow, and reports before continuing.

### Phase 0: Foundation (docs, rules, skills, workflows) — NO FEATURE CODE

**Deliverables**

- `AGENTS.md` and all six files in `.agent/rules/`
- All four skills in `.agent/skills/`
- All three workflows in `.agent/workflows/`
- All six files in `docs/`, filled in from this document (not left as stubs)
- `README.md` with project summary and setup steps
- Empty folder skeleton from Section 4 (placeholder `.gitkeep` where needed)
- `git init` and a first commit

**Exit checklist**

- [ ] Every file listed above exists and is non-empty
- [ ] `docs/TASKS.md` lists every task of Phases 1–6 as unchecked items
- [ ] `docs/SALESFORCE-NOTES.md` lists each unverified Salesforce assumption as an open question
- [ ] Agent has summarized the rules back in five lines to confirm understanding

### Phase 1: Scaffold and DOM scanner

- Initialize WXT + TypeScript + Preact project; manifest with minimal permissions.
- Side panel opens from the toolbar icon on Salesforce domains only.
- Implement `scanner.ts` (shadow-DOM-aware), `naming.ts`, `categorize.ts` with unit tests using saved DOM fixtures.
- Side panel shows a raw list of components for the active tab.
- **Exit:** unit tests pass, component list renders on a real Lightning record page.

### Phase 2: Session, record context and record type

- Implement `url.ts` (parse object, record ID, page type from Lightning URLs).
- Implement `session.ts` and `client.ts` (see Section 7).
- Implement `uiApi.ts`: fetch the record, extract record type.
- `PageHeader` shows object, record ID, record type, org host.
- **Exit:** header correct on Account, Contact, Opportunity and one custom object.

### Phase 3: Page layout name

- Read the layout ID from the UI API response, resolve its name via the Tooling API (`tooling.ts`).
- Cache results by `(org, object, recordTypeId, layoutId)`.
- **Exit:** layout name correct for two different record types of the same object.

### Phase 4: Categorize, search, filter, highlight, export

- Categories: Custom LWC (`c-`), Managed package, Standard Salesforce LWC, Aura, Other.
- Search box, category filter chips, counts, duplicates collapsed with a count badge.
- Hover a row in the panel to outline the element on the page; click to scroll to it.
- Copy component name; export the page report as JSON and Markdown.
- Live updates through `MutationObserver` with debouncing; handle SPA navigation.
- **Exit:** list updates correctly when navigating between records without a reload.

### Phase 5: FlexiPage (Lightning record page) spike and implementation

- Run the `flexipage-spike` skill first. Document findings in `docs/SALESFORCE-NOTES.md`.
- Implement the best reliable approach. If the exact name cannot be determined, show **candidates** clearly labelled as such, never present a guess as fact.
- **Exit:** documented method with its confidence level, shown honestly in the UI.

### Phase 6: Hardening and release prep

- Error states: not logged in, session expired, API version mismatch, insufficient permissions, non-Salesforce tab.
- Empty and loading states, accessibility pass (keyboard, contrast, labels).
- E2E tests with Playwright; `release-check` workflow; Chrome Web Store assets checklist and privacy statement draft.
- **Exit:** all checks green, README updated, version 0.1.0 tagged.

---

## 6. Domain rules for DOM scanning

These go into `.agent/rules/03-salesforce-domain.md` and the `salesforce-dom-scanning` skill.

- Lightning pages are rendered with **shadow DOM**. Recurse into every element’s `shadowRoot` when it is open. Also walk slotted content.
- A component is any element whose tag name contains a hyphen (custom element).
- **Naming convention:** `c-my-component` maps to `myComponent` (kebab to camelCase, drop the `c-` namespace prefix and keep the namespace as a field). Managed packages appear as `namespace-component-name` and map to `namespace/componentName`.
- **Categories by tag prefix:**
  - `c-` → custom LWC in the org’s default namespace
  - `lightning-` → base Lightning components
  - `force-`, `flexipage-`, `records-`, `forcegenerated-`, `runtime_` → standard Salesforce platform
  - other `<ns>-` → managed package component (verify and record in notes)
- **Aura** components are not custom elements. Detect them through attributes such as `data-aura-class` and `data-aura-rendered-by`, and label them Aura.
- Never rely on CSS class names or internal DOM structure that Salesforce can change without notice. Prefer tag names and documented attributes, and keep all such assumptions in one module (`scanner.ts`) so a DOM change needs one fix.
- Test against both **Lightning Locker** and **Lightning Web Security** orgs.
- The scanner must be fast on large pages: no layout thrashing, debounce mutation handling (around 250 ms), cap recursion depth sensibly.

---

## 7. Domain rules for Salesforce API access

These go into the `salesforce-api-access` skill.

- **Two hosts.** The page runs on `*.lightning.force.com`, while API calls and the session cookie belong to `*.my.salesforce.com`. Resolve the API host from the page host and verify it by calling `/services/data/` on it.
- **Session.** The background worker reads the `sid` cookie with the `chrome.cookies` API (the cookie may be HttpOnly, which page JavaScript cannot read but the extension API can). Use it as a Bearer token on API requests. Never log, persist or transmit it anywhere except the user’s own org.
- **API version.** Fetch the latest from `/services/data/` and use it. Do not hardcode a version.
- **UI API** for record context: `GET /services/data/vXX.X/ui-api/record-ui/{recordId}` (record, object info, layouts, and record type information are in the response). Verify the exact response shape against a real org and save a fixture to `tests/fixtures/`.
- **Tooling API** for names: `GET /services/data/vXX.X/tooling/query?q=SELECT+Id,Name+FROM+Layout+WHERE+Id='...'`.
- **FlexiPage candidates (fallback):** query `FlexiPage` in the Tooling API filtered by the object, and show results as *candidates*.
- **Errors.** Handle 401 (session expired), 403 (no permission), 404, and network failure explicitly with user-readable messages.
- **Cache** by org host plus object plus record type plus layout ID. Store a timestamp and expire after a configurable time (default 24 hours). Provide a “clear cache” button.
- The extension is **read-only**. It must never issue POST, PATCH, PUT or DELETE against Salesforce.

---

## 8. FlexiPage spike (Phase 5) — how to approach it

This is the least certain feature. The `flexipage-spike` skill instructs the agent to:

1. Inspect the live DOM of a record page for any attribute or element exposing the Lightning page API name or template.
2. Inspect network responses on page load (via a temporary debugging build) for the page definition and its name.
3. Test Tooling API queries on `FlexiPage` and any assignment-related objects available.
4. Record each approach in `docs/SALESFORCE-NOTES.md` as: **method, result, confidence (high / medium / low), limitations**.
5. Choose the highest-confidence method. If none is exact, ship the *candidates* approach, labelled honestly.

The agent must not present a guessed FlexiPage name as definite.

---

## 9. Messaging contract

All cross-context communication uses typed messages defined once in `src/lib/messages.ts`.

| Message | From → To | Payload | Response |
| --- | --- | --- | --- |
| `GET_COMPONENTS` | panel → content | none | list of components |
| `COMPONENTS_UPDATED` | content → panel | list of components | none |
| `HIGHLIGHT` | panel → content | component id | none |
| `CLEAR_HIGHLIGHT` | panel → content | none | none |
| `GET_PAGE_CONTEXT` | panel → background | tab URL | object, record type, layout, flexipage info |
| `CLEAR_CACHE` | panel → background | none | ok |

Rules: every message has a discriminated union type, handlers validate the payload, and every response is either a success value or a typed error. No `any`.

---

## 10. Phase 0 file contents

The agent creates each of these files, using the content below as the starting point and expanding where useful.

### `AGENTS.md`

```markdown
# SF Page Inspector: Agent Guide

Build a Chrome MV3 extension (WXT, TypeScript, Preact) that shows the anatomy of a Salesforce Lightning page: components, record type, page layout, FlexiPage.

## Read first, in order
1. docs/PRD.md  2. docs/ARCHITECTURE.md  3. docs/SALESFORCE-NOTES.md  4. docs/TASKS.md

## Non-negotiables
- Read-only: never write to a Salesforce org.
- Minimal permissions. Never log or leak the session id.
- TypeScript strict, no `any`.
- Work phase by phase. Stop at each phase checkpoint and report.
- Never present a guess as a fact in the UI.
- Update docs/TASKS.md and docs/DECISIONS.md as you work.
```

### `.agent/rules/00-project-overview.md`

Summarize the product, users, non-goals and the three runtime contexts (copy Sections 1 and 3). State that this document’s phases are the build order.

### `.agent/rules/01-coding-standards.md`

- TypeScript `strict: true`; no `any`; prefer `unknown` plus narrowing.
- Pure functions in `src/lib`; browser APIs isolated at the edges (entrypoints).
- Small files, one responsibility each; named exports; no default exports except where WXT requires.
- Errors are typed values or thrown typed errors, never silent failures.
- No dead code, no commented-out blocks, no TODOs without a task entry in `docs/TASKS.md`.
- Format with Prettier, lint with ESLint before every commit.
- Conventional commit messages (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).

### `.agent/rules/02-extension-security.md`

- Permissions allowed: `cookies`, `sidePanel`, `storage`, `activeTab`, `scripting`, plus host permissions only for Salesforce domains (`*.salesforce.com`, `*.force.com`, `*.my.salesforce.com`, `*.lightning.force.com`, `*.salesforce-setup.com`, `*.sandbox.*` variants as needed). Any addition requires a note in `docs/DECISIONS.md`.
- The session cookie is used in memory only: never stored, logged, exported or sent to any third party.
- No remote code, no `eval`, no external network requests except to the user’s own Salesforce org.
- No analytics or telemetry in v1.
- Exports must not contain session data or record field values, only metadata such as component names, record type name and layout name.
- All output rendered in the UI is escaped; never use `innerHTML` with page-derived strings.

### `.agent/rules/03-salesforce-domain.md`

Copy Sections 6, 7 and 8 of this document.

### `.agent/rules/04-testing.md`

- Every function in `src/lib` has unit tests; parsers use saved fixtures from `tests/fixtures/`.
- Fixtures are sanitized: no real record data, names or IDs.
- Naming, categorization and URL parsing need edge-case tests (managed packages, namespaces, Aura, Setup pages, App Builder pages, list views, home pages).
- E2E runs against a Developer Edition org; credentials come from environment variables and are never committed.
- A phase is not complete until tests pass and the exit checklist is ticked.

### `.agent/rules/05-workflow-and-docs.md`

- Before coding a task: restate the task, list the files you will touch, check for an existing skill or workflow.
- After each task: tick it in `docs/TASKS.md`, log any decision or deviation in `docs/DECISIONS.md`.
- Record every Salesforce behaviour you verify (or fail to verify) in `docs/SALESFORCE-NOTES.md`.
- Ask the user when blocked by credentials, org access or an ambiguous requirement; do not invent answers.
- Make small commits per task.

### Skills (`.agent/skills/<name>/SKILL.md`)

Each file begins with front matter (`name`, `description` of when to use it), followed by the steps below.

| Skill | Use when | Content |
| --- | --- | --- |
| `salesforce-dom-scanning` | Working on scanner, naming, categorize, highlight | Section 6 plus a checklist: test on Locker and LWS, handle Aura, handle shadow roots, debounce |
| `salesforce-api-access` | Working on session, client, UI API, Tooling API | Section 7 plus step-by-step: resolve host, get session, get API version, call, handle errors, cache |
| `extension-messaging` | Adding or changing any cross-context communication | Section 9 plus how to add a message type safely with tests |
| `flexipage-spike` | Phase 5 | Section 8 plus a template for recording findings |

### Workflows (`.agent/workflows/<name>.md`)

| Workflow | Steps |
| --- | --- |
| `new-feature` | 1) Read the task in `docs/TASKS.md`. 2) Write a short plan. 3) Write failing tests. 4) Implement. 5) Lint, type-check, test. 6) Update docs. 7) Commit. |
| `phase-checkpoint` | 1) Run lint, type-check, unit tests. 2) Walk the phase exit checklist item by item. 3) Update `docs/TASKS.md` and `docs/DECISIONS.md`. 4) Write a short report: done, deviations, open questions. 5) **Stop and wait for approval.** |
| `release-check` | 1) Production build. 2) Permissions audit against `02-extension-security.md`. 3) Test on a clean Chrome profile. 4) Verify no session data in logs or exports. 5) Version bump and changelog. |

### Project docs

| File | Content |
| --- | --- |
| `docs/PRD.md` | Sections 1, 5 (phase goals) and a user-story list |
| `docs/ARCHITECTURE.md` | Sections 2, 3, 4, 9 with a diagram |
| `docs/SALESFORCE-NOTES.md` | Sections 6–8 plus an **Open Questions** table: question, how to verify, status, finding |
| `docs/TASKS.md` | Every task of Phases 1–6 as checkboxes, grouped by phase |
| `docs/DECISIONS.md` | Running log: date, decision, reason, alternatives |
| `docs/TESTING.md` | Test strategy, how to run unit and E2E tests, fixture rules |

---

## 11. Definition of done (whole project)

- Opening the side panel on a Lightning record page shows: object, record type, layout name, FlexiPage (exact or labelled candidates), and a searchable, filterable component list.
- The list updates when the user navigates to another record.
- Hover highlights the element on the page.
- Works on a Developer Edition org and a sandbox, on standard and custom objects.
- Read-only, minimal permissions, no secrets leaked, all tests green.
- README explains install (unpacked), usage and limitations.

---

## 12. Kickoff prompt (paste into Antigravity)

```text
You are building the SF Page Inspector Chrome extension. The attached document is the full spec and the source of truth.

Do Phase 0 only:
1. Create AGENTS.md, all rules in .agent/rules/, all skills in .agent/skills/, all workflows in .agent/workflows/, and all docs in docs/, using Sections 10 and 4 of the spec. Fill them with real content, no empty stubs.
2. Create the folder skeleton, README.md, and run git init with a first commit.
3. Populate docs/TASKS.md with every task from Phases 1 to 6 as unchecked items.
4. List every Salesforce assumption in the spec as an open question in docs/SALESFORCE-NOTES.md.
5. Do NOT write any feature code.

When finished, run the phase-checkpoint workflow, summarize the rules back to me in five lines, and wait for my approval before starting Phase 1.
```

---

## 13. What you need ready before Phase 2

- A free **Salesforce Developer Edition** org (or a scratch org) with sample Accounts, Contacts and Opportunities.
- At least two record types on one object, with different page layouts assigned.
- A custom Lightning record page for that object, so the FlexiPage spike has something to detect.
- Chrome installed, with the extension loaded unpacked for testing.
