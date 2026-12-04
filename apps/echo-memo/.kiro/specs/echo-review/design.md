# Design — echo-review

## Approach Overview

The review template is a deterministic rule: take the day's text entries → sort by time → use each entry's first sentence as a key-point line, take the first three → "today's three things"; "tomorrow's one thing" defaults to the one item the user starred in the last entry (entries can be given a ★ while editing), and is left blank to fill when nothing is starred. The template structure is hard-coded as a code constant, so any input produces the same structure — the precondition for the PBT check.

## Data

- Review record: date, items[3], tomorrow, editedByUser, updatedAt; stored in localStorage at `echomemo:review:<date>`.

## Correctness Properties (PBT — this app's required property, designated by the skeleton tech steering)

- Constant output structure: for any set of entries (0 to arbitrarily many, any text including empty strings and very long text), the generated result always contains exactly the "three things + tomorrow's one thing" structure, the three things are always 3 lines (placeholders when short), and it never throws.

## Error Handling and Degradation

- Storage write failure (quota): show a notice and keep the current page in memory — no silent loss.
