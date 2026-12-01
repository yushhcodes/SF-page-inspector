# Rule 02: Extension Security & Privacy

## Minimal Permissions
- Allowed Chrome permissions: `cookies`, `sidePanel`, `storage`, `activeTab`, `scripting`.
- Allowed host permissions: Salesforce domains only (`*.salesforce.com`, `*.force.com`, `*.my.salesforce.com`, `*.lightning.force.com`, `*.salesforce-setup.com`, and `*.sandbox.*` variants as needed).
- Any additional permission or host pattern requires an explicit entry in `docs/DECISIONS.md` explaining why it is necessary.

## Read-Only Guarantee
- The extension is strictly **read-only**.
- Never issue `POST`, `PATCH`, `PUT`, or `DELETE` requests against Salesforce. Only `GET` requests are permitted.
- Never modify Salesforce metadata, records, or DOM application state (highlight overlays must be non-destructive).

## Session & Secret Handling
- The Salesforce `sid` cookie (retrieved via `chrome.cookies` in the background service worker) must remain **in memory only** for the duration of an API request.
- Never store `sid` in `chrome.storage`, `localStorage`, or state snapshots.
- Never log `sid` to the console, include it in error messages, embed it in fixtures, or transmit it to any third party.
- Only transmit `sid` as a `Bearer` token to the user's own verified Salesforce org host (`*.my.salesforce.com`).

## Network, Code Execution & Telemetry
- No remote code execution, no `eval`, no `new Function`, no inline unsafe scripts.
- No external network requests except to the user's own Salesforce org.
- No analytics, tracking, or telemetry in v1.

## Exports & Rendering Safety
- Page exports (JSON and Markdown) must contain **metadata only** (component names, categories, namespaces, object API name, record type name, layout name, FlexiPage name/candidates). Never include session tokens, cookies, or record field values.
- All text rendered in the side panel UI or overlays must be safely escaped via Preact JSX text nodes; never use `innerHTML` or `dangerouslySetInnerHTML` with page-derived strings.
