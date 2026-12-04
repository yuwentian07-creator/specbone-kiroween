# Design — patch-loop

## Approach Overview

Field state is a 4×4 array; cell states: empty / growing (cropId, plantedAt, maturesAt) / mature. Rendering uses a CSS pixel grid plus emoji-free inline SVG/color-block pixel art (emoji must never be used as crop art). Growth is always decided by timestamp comparison (now ≥ maturesAt), never by timer counting — the same time basis patch-offline shares.

## Data

- Runtime state is persisted by patch-save; this module only defines the state shape: `{coins, plots[16], updatedAt}`.

## Correctness Properties (PBT)

- Coin conservation: under any sequence of operations, coins = initial + Σ harvest sell prices − Σ planting costs, and always ≥ 0.
- Stage monotonicity: any cell's stage only moves forward with time (the one exception: returning to empty after harvest is the only step back).

## Error Handling and Degradation

- Corrupted state data is handled by patch-save's recovery strategy; this module does not guess on its own.
