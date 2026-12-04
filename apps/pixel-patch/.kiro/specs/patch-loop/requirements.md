# Requirements — patch-loop (Farming Loop)

## Overview

PixelPatch's core loop: plant → grow → harvest → coins → plant again. One 4×4 field, pixel-art presentation, playable standalone. This spec covers only the while-you're-here loop — not offline earnings (patch-offline) or saving (patch-save).

## Requirements

### Requirement 1: Planting and Growth

**User story**: As a player, I want to tap an empty plot to plant a seed and watch it grow, so I get that idle-farming anticipation.

#### Acceptance Criteria

1. WHEN the player clicks an empty plot and coins ≥ the seed price, THE SYSTEM SHALL deduct the coins, plant the crop, and show the seedling-stage pixel art.
2. THE SYSTEM SHALL move each crop through three stages over a fixed duration — seedling → growing → mature (first crop: radish, matures in 60 seconds) — and the picture SHALL update as stages change.
3. IF coins are insufficient, THEN THE SYSTEM SHALL show a not-enough-coins notice — no deduction, no planting.

### Requirement 2: Harvest

**User story**: As a player, I want to tap a mature crop to harvest it for coins, so the loop keeps rolling.

#### Acceptance Criteria

1. WHEN the player clicks a mature crop, THE SYSTEM SHALL harvest it, increase coins by that crop's sell price, and return the plot to empty.
2. WHEN the player clicks an immature crop, THE SYSTEM SHALL show the remaining time to maturity — no early harvest.

## Not-Doing List

- Only one crop in the first version; no watering/fertilizing/weather/pests; no shop or multi-field unlocks (extend via a new spec once the loop is proven).
