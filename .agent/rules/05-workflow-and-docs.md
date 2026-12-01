# Rule 05: Workflow & Documentation Discipline

## Before Coding Any Task
1. Restate the task clearly in your own words.
2. List the exact files you will create or touch.
3. Check `.agent/skills/` and `.agent/workflows/` for an applicable skill or workflow and read it before proceeding.

## During and After Each Task
- Tick completed tasks in `docs/TASKS.md` promptly after verifying they pass.
- Log every architectural, dependency, permission, or design decision (plus alternatives considered) in `docs/DECISIONS.md`.
- Record every Salesforce behavior you verify — or fail to verify — in `docs/SALESFORCE-NOTES.md`, updating the Open Questions table status and findings.
- When blocked by missing credentials, lack of org access, or an ambiguous requirement, **stop and ask the user** — do not invent answers or fake verification.
- Make small, focused commits per task using conventional commit prefixes (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).

## Phase Checkpoints
- Stop at the end of every phase (Phases 0–6).
- Run `.agent/workflows/phase-checkpoint.md`.
- Present the checkpoint report and wait for explicit user approval before starting the next phase.
