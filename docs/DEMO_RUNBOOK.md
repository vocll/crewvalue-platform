# CREWVALUE Demo Runbook & Rehearsal Guide (Target: 2:55)

## 1. Immutable Recorded Cohort Artifacts

The recorded public cohort (`ws-recorded-demo-01`) comes directly from verified Kiro Crew `0.13.1` sessions and pytest runs (no synthetic credits or fabricated test results):

- Snapshot JSON: [`shared/contracts/recorded_demo_snapshot.json`](../shared/contracts/recorded_demo_snapshot.json)
- D1 SQL Seed: [`worker/seeds/0001_recorded_demo.sql`](../worker/seeds/0001_recorded_demo.sql)
- Export Tool (capture a new run cleanly):
  ```bash
  cd ../crewvalue-connector/backend
  uv run python scripts/export_recorded_snapshot.py \
    --db ./data/crewvalue_connector.db \
    --workspace-id <local-workspace-id> \
    --out ../../crewvalue-platform/shared/contracts/recorded_demo_snapshot.json
  ```

## 2. Under-Two-Minute Pre-Demo Smoke Checklist

1. Verify Worker health: `GET /health` returns `{ "status": "ok" }`.
2. Verify `GET /v1/demo/summary` returns `mode: "recorded"` and `schema_version: 1`.
3. Open `/demo` in a logged-out browser — confirm `Recorded session` badge, IST capture timestamp, and CPAD (`0.3467 credits`).
4. Open `/demo/work-items/wi-task-a` — verify Attempt #1 (`failed`, `0.1727` credits) and Attempt #2 (`passed`, `0.1739` credits) are both preserved in total expenditure (`0.3467 credits`).
5. Click **Inspect Proof** on Attempt #1 and Attempt #2 to show suite version, commit SHA, and individual test outputs.
6. Open `/demo/coverage` — confirm direct-session-only boundary, excluded subagent turns, and null-as-Unknown disclosures are visible.
7. Confirm offline recorded fallback works when network is disconnected (`View Recorded Baseline Snapshot`).

## 3. Rehearsed Script (2:55)

| Time | Segment | Narration & Screen Cue |
|---|---|---|
| 0:00–0:08 | Hook | “An AI agent can spend credits, write code and still fail to deliver working software.” (`/demo` overview KPI strip) |
| 0:08–0:26 | Problem | Explain that usage views show activity and tests show pass/fail separately; failed retries add hidden spend. |
| 0:26–0:41 | Solution | Reveal CREWVALUE linking isolated 1:1 sessions, credits, independent verification, and rework. |
| 0:41–2:16 | Product | Walk through `/demo/work-items/wi-task-a` Attempt #1 (usage + failing pytest drawer) -> Attempt #2 (new session + passing pytest), then `/demo/evidence` & `/demo/analytics` rework chart. |
| 2:16–2:36 | Wow moment | Highlight retained failed-attempt expenditure inside total CPAD (`0.3467 credits`) and `/demo/coverage` boundaries. |
| 2:36–2:48 | Impact | Engineering leaders see observed expenditure tied directly to independently accepted deliverables. |
| 2:48–2:55 | Close | “CREWVALUE measures the cost of verified work—not the appearance of progress.” |

## 4. Live Fallback Statement

If the host gateway or network is unavailable during judging, switch cleanly to the recorded mode and state explicitly:

> “This screen is showing a recorded genuine session captured at `30 Nov 2026, 23:45:42 IST`. The usage and test results came from an actual Kiro Crew execution; we use this labelled recording as our reliable fallback rather than presenting it as live.”
