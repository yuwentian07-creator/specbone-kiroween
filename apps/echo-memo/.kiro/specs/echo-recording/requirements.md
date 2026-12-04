# Requirements — echo-recording (Recording)

## Overview

EchoMemo's recording entry point: the user presses/clicks in the browser to record a voice memo; recordings are stored locally, can be played back, and can be deleted. This spec covers only recording capture and local storage — not transcription or review generation.

## Requirements

### Requirement 1: Recording Capture

**User story**: As a daily-review user, I want to record a voice memo in one tap, so I can keep material without typing.

#### Acceptance Criteria

1. WHEN the user clicks the record button, THE SYSTEM SHALL request microphone permission and, once granted, start recording, with the UI showing the recording state and elapsed time.
2. WHEN the user clicks again, THE SYSTEM SHALL stop recording and save the clip locally (IndexedDB, key prefix `echomemo:`), and the entry SHALL appear in the list immediately.
3. IF microphone permission is denied or the device does not support `MediaRecorder`, THEN THE SYSTEM SHALL clearly state the reason and offer the "type a text memo instead" fallback entry — never a silent failure.
4. WHEN a single recording reaches 5 minutes, THE SYSTEM SHALL stop and save automatically, and the UI SHALL note that the per-clip limit was reached.

### Requirement 2: Recording Management

**User story**: As a user, I want to play back and delete my recordings, so I can confirm and clean up.

#### Acceptance Criteria

1. WHEN the user clicks a recording, THE SYSTEM SHALL play that audio back.
2. WHEN the user deletes a recording, THE SYSTEM SHALL, after a second confirmation, remove it from local storage, and the transcript linked to it SHALL be deleted along with it (transcription belongs to echo-transcription; this spec only defines the linked-deletion obligation).

## Not-Doing List

- No cloud sync, no audio editing/noise reduction, no merging of multiple clips.
