# Design — patch-offline

## Approach Overview

The settlement function is a pure function `settle(state, now)`: for each plot it compares `plantedAt/maturesAt` against now to set the stage, and returns the new state plus "the number of plots newly ripened this time." Pure, side-effect-free, with no internal clock — the precondition for exhaustive PBT verification. It is called once at page load; right after settling, patch-save persists the result and updates `updatedAt`.

## Correctness Properties (PBT — this app's required property, designated by the skeleton tech steering)

- For any saved state and any now (now < updatedAt, = updatedAt, +1 second, +365 days, +10 years): settle never throws; every plot's stage in the result is monotonically non-decreasing (relative to the saved state); the coins field is unchanged; crop maturity decisions match the online basis exactly (patch-loop's now ≥ maturesAt).
- Idempotence: settle(settle(state, now), now) gives the same result as settle(state, now).

## Error Handling and Degradation

- Missing/invalid timestamp fields are treated as "a fresh save," with a trace left in the console and the iteration log — never silently swallowed.
