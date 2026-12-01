# Design — Deterministic Accounting Engine

## Data Structures
- `MeasurementResult`: `{ value: Decimal | None, unit: "credits", coverage_status: "complete" | "partial" | "unavailable" | "empty", reason: str, measured_attempts: int, total_attempts: int, accepted_deliverables: int }`
- Pure deterministic functions in `crewvalue-connector/backend/app/services/accounting.py` using `decimal.Decimal` (no intermediate rounding; round only at display formatting).

## Invariants Verified by Automated Tests (`T29`)
1. 1:1 attempt-to-session mapping.
2. Accepted work item requires `acceptance_run_id`, `suite_version`, and `commit_sha`.
3. Duplicate ingestion does not double-count turns.
4. Failed-attempt expenditure remains in work-item and cohort totals.
5. Null/missing values stay `None` (`unknown`), never `0`.
6. Agent self-report never flips work-item status to accepted.
7. Subagent turns are excluded from direct-session sums.
8. Zero accepted deliverables returns `N/A` (`None`), not `ZeroDivisionError`.
