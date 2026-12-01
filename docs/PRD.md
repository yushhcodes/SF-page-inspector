# Product Requirements Document (PRD): SF Page Inspector

## 1. Product Brief
- **Name:** SF Page Inspector
- **Type:** Chrome extension (Manifest V3) with a side panel UI
- **Problem:** Salesforce admins and developers cannot easily see what a Lightning page is made of. Tools such as Salesforce Inspector expose field API names, but nothing clearly shows the full page anatomy in one place.

### What It Shows for the Current Salesforce Page
| Item | Description |
| --- | --- |
| **Components** | Every LWC, Aura, and standard Salesforce component on the page, with names, namespace/category, and instance count |
| **Record type** | Name, developer name, and ID of the current record's record type |
| **Page layout** | Name of the page layout assigned for this record type and profile |
| **Lightning record page (FlexiPage)** | Name of the Lightning page if determinable reliably; otherwise clearly labelled *candidates* |
| **Context** | Object API name, record ID, page type, and org host |

**Key distinction in the UI:**
- The **Lightning Record Page (FlexiPage)** controls which components appear and where they are placed.
- The **Page Layout** controls fields, related lists, and classic buttons.
Both must be displayed and clearly labelled so users understand which metadata artifact governs each part of the page.

### Target Users
- Salesforce Administrators
- Salesforce Developers
- Salesforce Consultants

### Non-Goals for v1
- Editing metadata or writing anything to a Salesforce org (strictly read-only)
- Firefox or Safari browser support
- `@api` property or runtime JS state inspection
- Apex call tracing
- Analytics or telemetry

---

## 2. User Stories (v1)

1. **Inspect active page anatomy:** As a Salesforce admin, I want to open a Chrome side panel on any Lightning page and see the object API name, record ID, org host, record type, page layout, and FlexiPage (or candidates) at a glance so I know what configuration controls the page.
2. **See all rendered components:** As a Salesforce developer, I want to see a list of every LWC, managed package component, base/platform component, and Aura component on the page (including inside shadow DOM) with duplicates collapsed and counted.
3. **Filter and search components:** As a consultant, I want to filter components by category (`Custom LWC`, `Managed Package`, `Standard Salesforce`, `Aura`, `Other`) and search by name so I can locate a specific component quickly on dense pages.
4. **Locate a component visually:** As an admin or developer, I want to hover a component row to highlight it on the Salesforce page and click it to scroll it into view so I can match metadata names to UI regions.
5. **Handle SPA navigation:** As a user clicking between records or tabs in Lightning Experience, I want the side panel context and component list to refresh automatically without manual page reloads.
6. **Copy and export anatomy:** As a developer documenting or debugging a page, I want to copy individual component names and export the full page anatomy as JSON or Markdown (without leaking session tokens or record field values).
7. **Clear errors & honest uncertainty:** As a user on a non-Salesforce tab, expired session, restricted profile, or ambiguous FlexiPage assignment, I want clear, actionable messages and honest candidate labels rather than silent failures or guesses.

---

## 3. Release Phases & Goals

### Phase 0: Foundation (Docs, Rules, Skills, Workflows) — NO FEATURE CODE
- Establish `AGENTS.md`, `.agent/rules/`, `.agent/skills/`, `.agent/workflows/`, `docs/`, `README.md`, folder skeleton, and initial git commit.

### Phase 1: Scaffold and DOM Scanner
- Initialize WXT + TypeScript + Preact project with minimal MV3 permissions.
- Side panel opens from toolbar icon on Salesforce domains only.
- Implement shadow-DOM-aware `scanner.ts`, `naming.ts`, `categorize.ts` with unit tests using sanitized DOM fixtures.
- Render a raw component list for the active tab in the side panel.

### Phase 2: Session, Record Context, and Record Type
- Implement `url.ts`, `session.ts`, `client.ts`, and `uiApi.ts`.
- Display object API name, record ID, record type, and org host in `PageHeader` (verified on Account, Contact, Opportunity, and a custom object).

### Phase 3: Page Layout Name
- Extract layout ID from UI API response and resolve layout name via Tooling API (`tooling.ts`).
- Cache metadata by `(orgHost, objectApiName, recordTypeId, layoutId)` and verify across two different record types on the same object.

### Phase 4: Categorize, Search, Filter, Highlight, Export
- Full categorization, search bar, category filter chips, duplicate collapsing with count badges.
- Hover-to-highlight and click-to-scroll overlays on the page.
- Copy component name; JSON and Markdown exports.
- Debounced `MutationObserver` updates and Lightning SPA navigation handling.

### Phase 5: FlexiPage Spike and Implementation
- Execute `flexipage-spike` skill and record findings/confidence in `docs/SALESFORCE-NOTES.md`.
- Implement highest-confidence FlexiPage detection or honestly labelled *candidates* fallback.

### Phase 6: Hardening and Release Prep
- Complete error/empty/loading states and accessibility pass.
- Playwright E2E tests, `release-check` workflow, permissions & privacy audit, README update, and `0.1.0` tag.
