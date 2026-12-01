# Rule 01: Coding Standards

## Tech Stack (Fixed)
- **Framework:** WXT (Vite-based), Chrome Manifest V3
- **Language:** TypeScript in strict mode
- **UI:** Preact (or React only if the WXT template requires it), Chrome Side Panel
- **Styling:** Plain CSS with CSS variables; light and dark themes via `prefers-color-scheme`
- **Storage:** `chrome.storage.local` (settings and metadata cache only)
- **Tests:** Vitest (unit) + Playwright (E2E)
- **Lint/Format:** ESLint + Prettier
- **Package manager:** `npm`

Do not add other runtime dependencies without recording the reason and alternatives in `docs/DECISIONS.md`.

## TypeScript & Code Structure
- `tsconfig.json` must enable `"strict": true`.
- **No `any`** anywhere in source or test files. Prefer `unknown` with explicit type guards/narrowing.
- Keep **pure functions** in `src/lib/`. Isolate Chrome extension and browser APIs (`chrome.*`, `window`, `document` where avoidable) at the edges in `src/entrypoints/` or behind thin injected interfaces.
- Keep files small with a single clear responsibility.
- Use **named exports** everywhere; no default exports except where WXT or a framework entrypoint explicitly requires one.
- All cross-context messaging must use the discriminated union types and runtime validators in `src/lib/messages.ts`.

## Error Handling & Hygiene
- Represent errors as typed values (discriminated result objects) or thrown typed error classes — never silent `catch` blocks or swallowed failures.
- No dead code, no commented-out code blocks, and no `TODO` comments without a corresponding entry in `docs/TASKS.md`.
- Preserve existing comments and docstrings unrelated to a change.

## Formatting, Linting & Commits
- Run Prettier and ESLint (and TypeScript type-check) before every commit.
- Use **Conventional Commits**: `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`.
