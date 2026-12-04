# Tasks — patch-offline

> Status: build complete

- [x] 1. Pure-function settle(state, now) implementation (per-plot stage advancement, coins untouched)
  - Covers: Requirement 1 / Acceptance 1.1, 1.2
- [x] 2. The two boundary branches: clock rollback and extremely long offline durations
  - Covers: Requirement 1 / Acceptance 1.3, 1.4
- [x] 3. Return summary UI (one-line notice, only when something newly ripened)
  - Covers: Requirement 2 / Acceptance 2.1
- [x] 4. PBT: full-range time inputs + idempotence properties landed as tests and passing
  - Covers: design's "Correctness Properties"
