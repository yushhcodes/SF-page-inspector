# Rule 00: Project Overview & Build Order

## Product Summary
- **Name:** SF Page Inspector
- **Type:** Chrome extension (Manifest V3) with a side panel UI
- **Problem:** Admins and developers cannot easily inspect what a Salesforce Lightning page is made of. Existing tools expose field API names, but nothing clearly shows the full page anatomy.
- **What it shows for the current Salesforce page:**
  - **Components:** Every LWC, Aura, and standard Salesforce component on the page, with names, category, and count.
  - **Record type:** Name, developer name, and ID of the current record's record type.
  - **Page layout:** Name of the page layout assigned for this record type and profile.
  - **Lightning record page (FlexiPage):** Name of the Lightning page, if it can be determined reliably (otherwise clearly labelled candidates).
  - **Context:** Object API name, record ID, page type, org host.
- **Key UI distinction:** The *Lightning Record Page (FlexiPage)* controls which components appear; the *page layout* controls fields, related lists, and buttons. Both must be shown and clearly labelled.

## Target Users & Non-Goals (v1)
- **Target users:** Salesforce admins, developers, and consultants.
- **Non-goals for v1:** Editing metadata, writing to the org, Firefox/Safari support, `@api` property inspection, Apex call tracing.

## Architecture Overview
Three runtime contexts plus one shared library:
1. **Content script (`src/entrypoints/content.ts`):** Runs in the Salesforce page (isolated world). Scans the DOM including open shadow roots, observes mutations, and draws highlight overlays. Cannot see component JavaScript state and does not need to for v1.
2. **Background service worker (`src/entrypoints/background.ts`):** Resolves the session, calls Salesforce APIs, caches results, and detects SPA navigation.
3. **Side panel (`src/entrypoints/sidepanel/`):** The Preact UI. Communicates with the background worker and content script exclusively through typed messages.
4. **Shared library (`src/lib/`):** Pure functions and typed clients with no browser-context assumptions where possible, so they remain unit-testable.

## Build Order (Mandatory)
The phases defined in `SPEC.md` (Section 5) and tracked in `docs/TASKS.md` are the strict build order:
- **Phase 0:** Foundation (docs, rules, skills, workflows, skeleton, git init) — NO feature code.
- **Phase 1:** Scaffold and DOM scanner.
- **Phase 2:** Session, record context, and record type.
- **Phase 3:** Page layout name.
- **Phase 4:** Categorize, search, filter, highlight, export, live updates.
- **Phase 5:** FlexiPage spike and implementation.
- **Phase 6:** Hardening and release prep.

Never skip ahead. Complete each phase's exit checklist, run the `phase-checkpoint` workflow, and wait for user approval before starting the next phase.
