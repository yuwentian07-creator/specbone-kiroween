# Requirements — patch-save (Save Data)

## Overview

PixelPatch's local save: state is automatically stored in localStorage and restored on open; a corrupted save has a clear recovery strategy. This spec covers persistence and recovery — not gameplay logic.

## Requirements

### Requirement 1: Automatic Save and Restore

**User story**: As a player, I want my progress to still be there when I close the page and reopen it, so I can play in spare moments.

#### Acceptance Criteria

1. WHEN any player state changes (planting/harvest/settlement), THE SYSTEM SHALL immediately write the complete state to localStorage (key `pixelpatch:save`) and update `updatedAt`.
2. WHEN the player opens the game and a valid save exists, THE SYSTEM SHALL restore coins and field state, then run the patch-offline settlement.
3. WHEN no save exists, THE SYSTEM SHALL start from the initial state (20 coins, all plots empty) and write the first save.

### Requirement 2: Corruption Recovery

**User story**: As a player, I want a corrupted save to never white-screen me, so I can at least start a new game.

#### Acceptance Criteria

1. IF the save JSON fails to parse or key fields are missing, THEN THE SYSTEM SHALL back the corrupt save up to `pixelpatch:save.corrupt`, start from the initial state, and clearly state "save corrupted — restarted (old save backed up)" — no white screen.

## Not-Doing List

- No cloud saves, no multiple save slots, no manual export/import (first version).
