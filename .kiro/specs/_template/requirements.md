# Requirements — <spec name>

> How to use this template: copy this trio into a new spec folder and replace every placeholder. Write requirements in EARS style (WHEN/IF … THE SYSTEM SHALL …) — one requirement per verifiable behavior, no implementation details.

## Overview

<What problem this feature solves, who it is for, the one-sentence boundary.>

## Requirements

### Requirement 1: <name>

**User story**: As a <role>, I want <capability>, so that <benefit>.

#### Acceptance Criteria

1. WHEN <trigger>, THE SYSTEM SHALL <observable behavior>.
2. IF <exception/edge condition>, THEN THE SYSTEM SHALL <degradation or messaging behavior>.

### Requirement 2: <name>

(Continue in the same format. Requirements beyond the MVP must not appear here.)

## Non-Functional Requirements

- Hard metrics for performance/compatibility/accessibility etc. If you cannot put a number on it, do not write it.

## Not-Doing List

- Adjacent features explicitly excluded (so scope does not quietly grow during the build).
