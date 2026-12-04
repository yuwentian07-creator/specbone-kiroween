# Requirements — patch-offline (Offline Earnings)

## Overview

When the player closes the page and comes back, settlement is based on the time away: crops planted keep growing to maturity while offline (and stop at maturity — no auto-harvest). This spec defines that time settlement; it is the most bug-prone spot in the whole game, so it gets its own spec with PBT.

## Requirements

### Requirement 1: Offline Growth Settlement

**User story**: As a player, I want my crops to be grown when I come back to the game, so the idle feel holds up.

#### Acceptance Criteria

1. WHEN the player reopens the game, THE SYSTEM SHALL use the difference between the saved `updatedAt` and the current time to advance each plot's stage: plots whose offline duration reaches the maturity point become mature; the rest stop at the proportional stage.
2. THE SYSTEM SHALL only advance stages — no auto-harvest, no extra coins (offline earnings mean "ready to harvest when you're back," not coins from thin air).
3. IF the current time is earlier than the saved time (system clock rollback), THEN THE SYSTEM SHALL settle with an offline duration of 0 — no negative durations, no stage regressions, no errors.
4. IF the offline duration is extremely long (> 365 days), THEN THE SYSTEM SHALL settle normally to fully mature — no overflow, no freeze.

### Requirement 2: Visible Settlement

**User story**: As a player, I want to see "what happened while you were away" when I return, so it feels rewarding.

#### Acceptance Criteria

1. WHEN offline settlement ripens at least one plot, THE SYSTEM SHALL show a one-line summary (e.g. "While you were away for 3 hours, 5 radish plots ripened"); when nothing changed, it does not disturb the player.

## Not-Doing List

- No offline auto-harvest/auto-planting; no offline penalties (no withering).
