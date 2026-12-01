# Rule 03: Salesforce Domain Rules

## 1. DOM Scanning Rules
- Lightning pages are rendered with **shadow DOM**. Recurse into every element's `shadowRoot` when it is open. Also walk slotted content (`HTMLSlotElement.assignedElements()` / light DOM children).
- A component is any element whose tag name contains a hyphen (custom element).
- **Naming convention:**
  - `c-my-component` maps to `myComponent` (kebab-case to camelCase, drop the `c-` namespace prefix and keep `c` as the namespace field).
  - Managed packages appear as `namespace-component-name` and map to `namespace/componentName`.
- **Categories by tag prefix:**
  - `c-` → Custom LWC in the org's default namespace
  - `lightning-` → Base Lightning components
  - `force-`, `flexipage-`, `records-`, `forcegenerated-`, `runtime_` → Standard Salesforce platform
  - other `<ns>-` → Managed package component (verify against real orgs and record in `docs/SALESFORCE-NOTES.md`)
- **Aura components** are not custom elements. Detect them through attributes such as `data-aura-class` and `data-aura-rendered-by`, and label them `Aura`.
- Never rely on CSS class names or internal DOM structure that Salesforce can change without notice. Prefer tag names and documented attributes, and keep all such assumptions isolated in `src/lib/dom/scanner.ts` so a DOM change requires only one fix.
- Test against both **Lightning Locker** and **Lightning Web Security (LWS)** orgs.
- Keep the scanner fast on large pages: avoid layout thrashing (do not interleave DOM reads and writes), debounce mutation handling (~250 ms), and cap recursion depth sensibly.

## 2. Salesforce API Access Rules
- **Two hosts:** The Lightning UI runs on `*.lightning.force.com`, while REST/Tooling API calls and the `sid` session cookie belong to `*.my.salesforce.com`. Resolve the API host from the page host and verify it by calling `/services/data/` on it.
- **Session:** The background worker reads the `sid` cookie using `chrome.cookies` (it may be `HttpOnly`, so page JS cannot read it, whereas the extension API can). Send it as `Authorization: Bearer <sid>` on API requests. Never log, persist, or transmit it anywhere except to the user's own org.
- **API version:** Fetch the latest supported version dynamically from `GET /services/data/` and use it. Do not hardcode an API version.
- **UI API for record context:** `GET /services/data/vXX.X/ui-api/record-ui/{recordId}` (record, object info, layouts, and record type information are in the response). Verify the exact response shape against a real org and save a sanitized fixture to `tests/fixtures/`.
- **Tooling API for names:** `GET /services/data/vXX.X/tooling/query?q=SELECT+Id,Name+FROM+Layout+WHERE+Id='...'`.
- **FlexiPage candidates (fallback):** Query `FlexiPage` in the Tooling API filtered by the object (`EntityDefinitionId` / `SobjectType` — verify exact field in `SALESFORCE-NOTES.md`), and show results clearly labelled as *candidates*.
- **Errors:** Handle `401` (session expired), `403` (no permission), `404` (not found), and network failures explicitly with user-readable messages.
- **Cache:** Key by `(orgHost, objectApiName, recordTypeId, layoutId)`. Store a timestamp and expire after a configurable TTL (default 24 hours). Provide a "Clear cache" button in the UI.
- **Read-only:** Never issue `POST`, `PATCH`, `PUT`, or `DELETE` against Salesforce.

## 3. FlexiPage Spike Rules (Phase 5)
This is the least certain feature. Follow `.agent/skills/flexipage-spike/SKILL.md`:
1. Inspect the live DOM of a record page for any attribute or element exposing the Lightning page API name or template.
2. Inspect network responses on page load (using a temporary debugging build) for the page definition and its name.
3. Test Tooling API queries on `FlexiPage` and any assignment-related objects available.
4. Record each approach in `docs/SALESFORCE-NOTES.md` as: **method, result, confidence (`high` / `medium` / `low`), limitations**.
5. Choose the highest-confidence method. If none is exact, ship the *candidates* approach, labelled honestly.
6. Never present a guessed FlexiPage name as definite.
