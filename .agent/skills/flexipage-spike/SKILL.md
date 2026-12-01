---
name: flexipage-spike
description: >-
  Use in Phase 5 when investigating how to detect the active Lightning Record
  Page (FlexiPage) name or candidates on a Salesforce Lightning page and
  recording findings in docs/SALESFORCE-NOTES.md.
---

# FlexiPage Spike Skill (Phase 5)

Detecting the active Lightning Record Page (`FlexiPage`) reliably is the least certain part of the spec. Follow this structured spike before writing production FlexiPage resolution code.

## Investigation Steps (from SPEC.md Section 8)
1. **Inspect live DOM:**
   - Examine a Lightning record page DOM (including open shadow roots and attributes on `flexipage-*` / `one-record-home-flexipage2` / wrapper elements) for any attribute or element exposing the FlexiPage API name, ID, or template.
2. **Inspect network responses (temporary debug build only):**
   - Observe network payloads during Lightning record page load (e.g., UI API / Aura actions / page definition payloads) to check whether the active FlexiPage developer name or ID is returned cleanly and deterministically.
   - Do not ship debugging instrumentation or interceptors in production.
3. **Test Tooling API queries:**
   - Query `FlexiPage` and any assignment-related Tooling/Metadata objects accessible via `GET /tooling/query` (e.g., filtering by `EntityDefinitionId` / `SobjectType`, `Type = 'RecordPage'`, or checking `FlexiPage` / `CustomApplication` / `ActionOverride` visibility for non-admin vs admin users).
4. **Evaluate and record every approach in `docs/SALESFORCE-NOTES.md`:**
   - Document each tested approach using the template below.
5. **Choose the highest-confidence method:**
   - If an exact method has **high** confidence across standard/custom objects and permissions, implement it with clear fallback behavior.
   - If no method reliably identifies the single active FlexiPage, implement the **candidates** approach (list matching FlexiPages for the object, clearly labelled in the UI as *Candidates — exact assignment could not be confirmed*).
   - **Never present a guessed FlexiPage name as a definite fact.**

## Findings Recording Template (for `docs/SALESFORCE-NOTES.md`)

```markdown
### FlexiPage Method: <Short Name>
- **Method:** <DOM attribute / Network payload / Tooling API query details>
- **Result:** <What was observed on Account/Contact/Custom Object>
- **Confidence:** `high` | `medium` | `low`
- **Limitations:** <Permissions required, LWS/Locker impact, overrides, caching/SPA issues>
- **Decision:** <Adopted / Fallback / Rejected and why>
```
