---
description: End-of-phase gate run before concluding a phase and requesting user approval.
---

# Phase Checkpoint Workflow

Run this workflow at the end of every phase (Phases 0–6) before moving on:

1. **Run automated checks:**
   - Phase 0 (no feature code): verify required files exist, are non-empty, and `git status` / `git log` are clean.
   - Phases 1–6: run ESLint, Prettier check, TypeScript type-check (`tsc --noEmit`), unit tests (`npm test` / Vitest), and any phase-required E2E checks.
2. **Walk the phase exit checklist item by item:**
   - Check every deliverable and exit criterion in `SPEC.md` Section 5 and `docs/TASKS.md` for the current phase.
   - Do not mark an item complete unless directly verified.
3. **Update project docs:**
   - Ensure `docs/TASKS.md` reflects exact completion state for the phase.
   - Record any deviations, trade-offs, or setup decisions in `docs/DECISIONS.md`.
   - Ensure any newly discovered or verified Salesforce behaviors are logged in `docs/SALESFORCE-NOTES.md`.
4. **Write a short checkpoint report:**
   - **Done:** concise summary of verified deliverables and check results.
   - **Deviations:** any differences from `SPEC.md` (or "None").
   - **Open questions / blockers:** any unresolved Salesforce assumptions or prerequisites needed for the next phase.
5. **Stop and wait for approval:**
   - Do NOT begin the next phase until the user explicitly approves.
