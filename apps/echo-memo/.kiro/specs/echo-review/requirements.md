# Requirements — echo-review (Review Generation)

## Overview

Using the review template from the skeleton steering, it turns all of one day's text memos into a single review page: "today's three things + tomorrow's one thing," browsable day by day. The template is pure local rule-based organization and depends on no AI API — a deliberate trade-off: it works offline, and its results are stable and testable.

## Requirements

### Requirement 1: Review Generation

**User story**: As a user, I want to turn today's scattered memos into one review page with a single tap before bed, so I can look back quickly and set tomorrow's most important thing.

#### Acceptance Criteria

1. WHEN the user clicks "Generate review" for a day, THE SYSTEM SHALL gather all of that day's text memos and output a review page per the template: today's three things (the first three key points of the day's entries in time order) and tomorrow's one thing (chosen by the user from the entries, or typed in manually).
2. IF the day has fewer than three entries, THEN THE SYSTEM SHALL fill the structure with placeholder lines and note "only N entries recorded today" — no errors, no missing structure.
3. IF the day has no entries at all, THEN THE SYSTEM SHALL generate an empty review page (with the date and guidance copy) — no crash.
4. WHEN the user re-selects "tomorrow's one thing" or edits the review text, THE SYSTEM SHALL save the change, and reopening that day shows the edited version.

### Requirement 2: Day-by-Day Browsing

**User story**: As a user, I want to page through past reviews, so I can see the continuity.

#### Acceptance Criteria

1. THE SYSTEM SHALL offer calendar / previous-next-day browsing of historical reviews, with dates matching generation time, and data stored only locally (key prefix `echomemo:review:`).

## Not-Doing List

- No AI summarization/polishing, no weekly/monthly report aggregation, no sharing/export.
