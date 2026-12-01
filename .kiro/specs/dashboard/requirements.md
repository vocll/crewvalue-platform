# Requirements — Hosted CREWVALUE Public Dashboard

## Summary
Provide an unauthenticated, read-only hosted dashboard under `/demo` powered by `GET /v1/demo/summary` so judges and engineering teams can inspect verified-work economics, failed-attempt rework retention, independent acceptance evidence, and measurement coverage limitations.

## Routes
- `/demo` — Overview (observed direct-session credits, CPAD or `N/A`, accepted deliverables, failed attempts/rework, coverage notice, recent activity, mode badge + timestamp)
- `/demo/runs` — Runs list (goal, status, timestamps, work-item/attempt/accepted counts)
- `/demo/work-items` — Work-item list (title, definition of done, status, attempt count, observed expenditure, coverage state)
- `/demo/work-items/:id` — Work-item detail (attempt sequence, usage per attempt, failed & passed acceptance runs, rework history, accepted commit SHA)
- `/demo/analytics` — Analytics (core metrics + prioritised SHOULD HAVE charts when data supports them)
- `/demo/evidence` — Acceptance evidence (suite version, commit SHA, timestamps, pass/fail, test identifiers & sanitised summaries)
- `/demo/coverage` — Measurement coverage (direct-session boundary, excluded subagent turns, unstamped history caveat, unknown vs zero, session counts, freshness timestamp)

## UX & Accessibility Requirements
- Canonical design system (Deep Forest `#15251F`, Evergreen `#315E4B`, Lime `#D9EF73`, Canvas `#F5F6F0`, Space Grotesk + Inter) applied before pages.
- Full UI states on every route: matching skeleton loaders, designed empty states, human-readable error states with retry, toast feedback, and custom 404.
- Responsive across mobile (`<640px`), tablet (`640–1024px`), and desktop (`>1024px`).
- All timestamps formatted in `Asia/Kolkata` with explicit `credits` units and `Unknown` / `Not available` for nulls.
