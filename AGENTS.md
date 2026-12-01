# SF Page Inspector: Agent Guide

Build a Chrome MV3 extension (WXT, TypeScript, Preact) that shows the anatomy of a Salesforce Lightning page: components, record type, page layout, and Lightning record page (FlexiPage).

`SPEC.md` at the repository root is the source of truth. If anything conflicts with your own assumptions, `SPEC.md` wins.

## Read first, in order
1. `docs/PRD.md`
2. `docs/ARCHITECTURE.md`
3. `docs/SALESFORCE-NOTES.md`
4. `docs/TASKS.md`

Also check `docs/DECISIONS.md` and `docs/TESTING.md`, plus workspace rules in `.agent/rules/`, skills in `.agent/skills/`, and workflows in `.agent/workflows/`.

## Non-negotiables
- **Read-only:** never write to a Salesforce org (never issue `POST`, `PATCH`, `PUT`, or `DELETE`).
- **Minimal permissions:** only approved permissions and Salesforce host patterns. Never log, store, export, or leak the `sid` session cookie.
- **TypeScript strict:** `strict: true`, no `any`. Use `unknown` with narrowing.
- **Work phase by phase:** follow Phases 0–6 in order. Stop at each phase checkpoint, run `.agent/workflows/phase-checkpoint.md`, and wait for approval.
- **Honest UI:** never present a guess as a fact in the UI (label uncertain FlexiPage results as *candidates*).
- **Keep docs current:** update `docs/TASKS.md`, `docs/DECISIONS.md`, and `docs/SALESFORCE-NOTES.md` as you work.
