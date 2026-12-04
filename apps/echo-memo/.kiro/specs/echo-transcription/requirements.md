# Requirements — echo-transcription (Transcription)

## Overview

Turns echo-recording's recordings into editable text memos. The browser's built-in speech recognition is preferred; when unavailable, the user types the text in manually. This spec covers only "audio → text" and editing/saving that text — not review generation.

## Requirements

### Requirement 1: Transcription

**User story**: As a user, I want to see a transcript as soon as I finish recording, so the review can use text directly.

#### Acceptance Criteria

1. WHEN a recording has been saved and the browser supports `SpeechRecognition`, THE SYSTEM SHALL automatically start transcription for that clip and show interim results live; when finished, it SHALL save the final text linked to the recording.
2. IF the browser does not support speech recognition or recognition errors out, THEN THE SYSTEM SHALL mark that entry "needs manual entry" and provide a text box; text the user types is saved with the same linkage.
3. WHEN the user leaves the page while transcription is in progress, THE SYSTEM SHALL keep the already-finalized portion — nothing is lost.

### Requirement 2: Text Editing

**User story**: As a user, I want to fix mistakes in the transcript, so the review content is accurate.

#### Acceptance Criteria

1. WHEN the user edits a text entry and saves, THE SYSTEM SHALL update the linked text, and review generation (echo-review) always reads the latest text.
2. THE SYSTEM SHALL keep each text's last-modified time and display it on the entry.

## Not-Doing List

- No cloud recognition APIs, no speaker diarization, no mixed-language recognition optimization (recognition language follows the browser/user setting).
