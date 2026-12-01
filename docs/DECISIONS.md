# Architecture & Design Decisions Log

Record every architectural, dependency, permission, tooling, or spec-deviation decision here with date, decision, reason, and alternatives considered.

---

| Date | Decision | Reason | Alternatives Considered |
| --- | --- | --- | --- |
| 2026-12-01 | Keep workspace root folder named `PageLens` while naming the extension product `SF Page Inspector` | Workspace directory `/home/ayushtiwari/Desktop/PageLens` already exists with `SPEC.md`; renaming the enclosing workspace directory is unnecessary and would disrupt active workspace paths. | Rename workspace folder to `sf-page-inspector`. |
| 2026-12-01 | Store workspace rules, skills, and workflows under `.agent/` | Antigravity natively discovers `.agent/` customizations (`rules/`, `skills/`, `workflows/`) and matches `SPEC.md` Section 4. `AGENTS.md` at the repo root serves as the cross-tool fallback. | Use `.agents/` instead of `.agent/`. |
| 2026-12-01 | Add a root `.gitignore` in Phase 0 alongside `git init` | Ensures future build outputs (`.wxt/`, `.output/`, `dist/`), `node_modules/`, and `.env` credentials (per `.agent/rules/04-testing.md`) are never accidentally committed. | Defer `.gitignore` until Phase 1 scaffold. |
| 2026-12-01 | Defer `package.json`, `tsconfig.json`, `wxt.config.ts`, and all `.ts`/`.tsx` files until Phase 1, using `.gitkeep` in skeleton directories | `SPEC.md` Section 5 Phase 0 explicitly forbids writing feature code and specifies creating an empty folder skeleton with `.gitkeep` placeholders. | Create empty `.ts` stub files in Phase 0. |
