---
description: Standard workflow for implementing any single task from docs/TASKS.md.
---

# New Feature Workflow

Follow this sequence for every task in `docs/TASKS.md`:

1. **Read the task & context:**
   - Locate the task in `docs/TASKS.md` and confirm it belongs to the current active phase.
   - Restate the task and list the exact files you expect to create or modify.
   - Check `.agent/skills/` for any relevant domain skill and read it first.
2. **Write a short plan:**
   - Outline types, pure functions (`src/lib/`), entrypoint wiring (`src/entrypoints/`), and edge cases before editing code.
3. **Write failing tests (TDD where applicable):**
   - Add unit tests in `tests/unit/` (using sanitized fixtures in `tests/fixtures/` when parsing DOM or Salesforce JSON) and verify they fail for the expected reason.
4. **Implement:**
   - Write clean, modular, strict TypeScript (`no any`, named exports, isolated browser APIs, read-only Salesforce calls).
5. **Lint, type-check, and test:**
   - Run formatter/linter (Prettier + ESLint), TypeScript compiler check (`tsc --noEmit`), and unit tests (`vitest`). Confirm everything passes cleanly.
6. **Update docs:**
   - Tick the completed item in `docs/TASKS.md`.
   - Record any design, dependency, or permission choice in `docs/DECISIONS.md`.
   - Record any verified or unverified Salesforce behavior in `docs/SALESFORCE-NOTES.md`.
7. **Commit:**
   - Stage changes and create a small, focused Conventional Commit (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
