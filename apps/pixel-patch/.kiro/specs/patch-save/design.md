# Design — patch-save

## Approach Overview

A single save object `{version, coins, plots[16], updatedAt}` is serialized as a whole into localStorage. Loading runs a three-stage validation: JSON parses → version matches → key field types are correct; failure at any stage takes the corruption-recovery path. The first version is version 1; when the structure changes, bump the version and add migration notes to this file (the first version has no migration).

## Correctness Properties (PBT)

- Round-trip consistency: any valid state object, after save → load, is deep-equal to the original (timestamp fields excepted — updatedAt may be refreshed).
- Corruption never crashes: writing any byte string into the save key and then loading always takes the recovery path and produces the initial state, never throws.

## Error Handling and Degradation

- localStorage over quota / unavailable (private mode): show "this device cannot save progress" — the game stays playable but persistence is not promised.
