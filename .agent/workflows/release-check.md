---
description: Pre-release verification checklist for packaging and shipping SF Page Inspector.
---

# Release Check Workflow

Run this workflow in Phase 6 before tagging a release:

1. **Production build:**
   - Run a clean production build (`npm run build` / WXT zip & build) and confirm zero errors or warnings.
2. **Permissions & security audit:**
   - Inspect generated `manifest.json` against `.agent/rules/02-extension-security.md`:
     - Only allowed permissions (`cookies`, `sidePanel`, `storage`, `activeTab`, `scripting`).
     - Only Salesforce host permissions.
     - Verify zero `POST`/`PATCH`/`PUT`/`DELETE` calls in codebase.
     - Verify no `eval`, remote code, analytics, or `innerHTML` with page-derived strings.
3. **Test on a clean Chrome profile:**
   - Load the unpacked production build in a fresh Chrome profile.
   - Verify non-Salesforce tabs, unauthenticated state, standard/custom objects, record type switch, layout resolution, FlexiPage display, highlighting, and SPA navigation.
4. **Verify no session data in logs or exports:**
   - Inspect console output, `chrome.storage.local` contents, JSON export, and Markdown export to confirm `sid`, cookies, and record field values never appear.
5. **Version bump and changelog:**
   - Update version in `package.json` / extension config (e.g., `0.1.0`), update `README.md` (install, usage, limitations), document release notes, and tag the release commit.
