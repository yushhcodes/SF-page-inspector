---
name: extension-messaging
description: >-
  Use when adding, modifying, or debugging typed cross-context messages between
  the side panel, background service worker, and content script
  (src/lib/messages.ts and entrypoint message listeners).
---

# Extension Messaging Skill

Use this skill whenever adding or changing communication across Chrome extension contexts (side panel, background service worker, content script).

## Messaging Contract (from SPEC.md Section 9)
All cross-context communication uses typed messages defined in one place: `src/lib/messages.ts`.

| Message Type | From -> To | Payload | Response |
| --- | --- | --- | --- |
| `GET_COMPONENTS` | panel -> content | none | list of components |
| `COMPONENTS_UPDATED` | content -> panel | list of components | none (notification) |
| `HIGHLIGHT` | panel -> content | component id | none / ack |
| `CLEAR_HIGHLIGHT` | panel -> content | none | none / ack |
| `GET_PAGE_CONTEXT` | panel -> background | tab URL | object, record type, layout, flexipage info |
| `CLEAR_CACHE` | panel -> background | none | `{ ok: true }` |

## Mandatory Rules
- Every message is part of a **discriminated union** keyed on `type` (e.g., `ExtensionMessage`).
- Every request/response handler **validates incoming payloads** at runtime (type-guard / narrow from `unknown`, never blindly cast with `as`).
- Every request returns either a **typed success result** or a **typed error result** (e.g., `{ ok: true; data: T } | { ok: false; error: AppError }`).
- **No `any`** anywhere in message definitions, validators, or handlers.

## How to Add or Change a Message Type Safely
1. **Define types in `src/lib/messages.ts`:**
   - Add the new request/event interface with a unique `type` literal and strictly typed payload.
   - Add its response shape to the response mapping / union.
2. **Write a runtime validator / type guard in `src/lib/messages.ts`:**
   - Validate `unknown` input: check `typeof msg === 'object' && msg !== null`, verify `type`, and validate every payload field.
   - Reject malformed payloads with a typed validation error rather than throwing raw exceptions or trusting senders.
3. **Write unit tests first (`tests/unit/messages.test.ts`):**
   - Test valid payloads pass narrowing.
   - Test missing fields, wrong types, `null`, and unknown `type` values fail validation cleanly.
4. **Update sender and receiver entrypoints:**
   - Ensure `chrome.runtime.sendMessage` / `chrome.tabs.sendMessage` callers handle `chrome.runtime.lastError` / disconnected tabs gracefully and parse the response through a typed guard.
5. **Document any contract additions** in `docs/ARCHITECTURE.md`.
