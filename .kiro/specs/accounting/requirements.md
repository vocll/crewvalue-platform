# Requirements — Deterministic Accounting Engine

## Summary
Compute deterministic observed direct-session expenditure per attempt, per work item, and per cohort (CPAD) without hiding failed attempts or masking missing telemetry as zero.

## Functional Requirements
1. **Attempt Expenditure (`attempt_observed_expenditure`)**
   - Sum unique valid direct-session `usage_turns` for the attempt (preferring `credits`, preserving exact precision).
   - Distinguish `complete`, `partial`, `unavailable`, and `empty` collection statuses.
   - Never convert `empty` or `unavailable` to `0` spend.
2. **Work-Item Expenditure (`work_item_observed_expenditure`)**
   - Aggregate observed expenditure across ALL measured attempts for the work item, including failed and abandoned attempts.
   - Expose coverage completeness alongside total value, unit (`credits`), and explanatory reason.
3. **Cohort CPAD (`cohort_cpad`)**
   - Numerator: sum of observed direct-session expenditure across the reporting cohort.
   - Denominator: count of work items with an independently passed `acceptance_runs` record for the final submitted commit/version.
   - When accepted deliverables = `0`, return `value = null` (`N/A` in UI), never division by zero.
   - When any attempt in the cohort has incomplete/unavailable usage coverage, mark cohort coverage incomplete.
