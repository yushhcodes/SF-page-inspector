---
name: salesforce-api-access
description: >-
  Use when implementing or modifying Salesforce session resolution, host
  mapping, HTTP client, UI API, Tooling API, error handling, or metadata
  caching (src/lib/salesforce/*, src/lib/cache.ts, background.ts).
---

# Salesforce API Access Skill

Use this skill whenever working on Salesforce authentication, host resolution, REST/UI/Tooling API requests, caching, or API error handling.

## Domain Rules (from SPEC.md Section 7)
- **Two hosts:** Lightning pages run on `*.lightning.force.com` (and sandbox variants), while REST/Tooling API calls and the authoritative `sid` session cookie belong to `*.my.salesforce.com`.
- **Session security:** Read `sid` via `chrome.cookies` in the background service worker only (it may be `HttpOnly`). Pass it via `Authorization: Bearer <sid>`. Never log, store, export, or send `sid` anywhere other than the user's own verified org host.
- **Read-only:** Issue `GET` requests only. Never issue `POST`, `PATCH`, `PUT`, or `DELETE`.
- **Dynamic API version:** Never hardcode an API version. Fetch supported versions from `GET /services/data/` and select the latest version.

## Step-by-Step Implementation Flow
1. **Resolve and verify the API host (`session.ts`):**
   - Map the active tab host (e.g., `*.lightning.force.com`, `*.sandbox.lightning.force.com`) to its corresponding `*.my.salesforce.com` host (verify sandbox/enhanced-domain edge cases in `docs/SALESFORCE-NOTES.md`).
   - Verify the resolved host responds to `GET https://<my-domain>/services/data/`.
2. **Acquire the session cookie (`session.ts`):**
   - Use `chrome.cookies.getAll` / `chrome.cookies.get` scoped to the API host for cookie name `sid`.
   - Keep the cookie value strictly in memory; return a structured error if missing or expired.
3. **Discover the latest API version (`client.ts`):**
   - Call `GET /services/data/` (cache the latest `vXX.X` version per org host in memory/session).
4. **Execute typed API requests (`client.ts`, `uiApi.ts`, `tooling.ts`):**
   - **Record context (UI API):** `GET /services/data/vXX.X/ui-api/record-ui/{recordId}` -> extract record type (ID, name, developerName), object API name, and assigned layout ID(s).
   - **Layout name (Tooling API):** `GET /services/data/vXX.X/tooling/query?q=SELECT+Id,Name+FROM+Layout+WHERE+Id='...'` (URI-encode query parameters safely; validate record/layout ID format before interpolating).
   - **FlexiPage candidates (Tooling API fallback):** Query `FlexiPage` in the Tooling API filtered by object and label results clearly as *candidates*.
5. **Handle errors explicitly:**
   - `401` -> Session expired / invalid; prompt user to refresh or log into Salesforce.
   - `403` -> Insufficient permissions (e.g., API Enabled or View Setup missing).
   - `404` -> Endpoint or record/object not found.
   - Network failure / CORS / timeout -> Clear offline or host-resolution message.
   - Never expose `sid` or stack secrets in error objects.
6. **Cache metadata (`cache.ts`):**
   - Cache key: `(orgHost, objectApiName, recordTypeId, layoutId)`.
   - Store a timestamp and expire after a configurable TTL (default: 24 hours).
   - Never store `sid` or record field values in the cache — metadata only.
   - Support explicit invalidation via `CLEAR_CACHE`.

## Verification Checklist
- [ ] Host mapping verified for standard orgs and sandboxes
- [ ] `sid` never appears in logs, storage, or exports
- [ ] Only `GET` requests are issued
- [ ] Sanitized JSON fixtures saved in `tests/fixtures/` and covered by Vitest unit tests
- [ ] Error paths (`401`, `403`, `404`, network failure) tested with mocked responses
