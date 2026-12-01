# Branch & Commit Conventions

- `main`: Always deployable and verified against unit/integration checks.
- Feature work: `feat/<task-id>-<short-slug>` (e.g., `feat/t16-worker-scaffold`).
- Bug fixes: `fix/<task-id>-<short-slug>`.
- Keep commits atomic and verify `git diff --check` and secret hygiene before pushing.
