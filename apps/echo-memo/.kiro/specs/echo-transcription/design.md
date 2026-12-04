# Design — echo-transcription

## Approach Overview

The transcription layer only uses the interfaces echo-recording exposes to obtain audio and ids. Running `SpeechRecognition` over played-back audio is unreliable in browsers — the trade-off: recognize simultaneously while recording (`MediaRecorder` and `SpeechRecognition` start in parallel); when recording stops, recognition stops, and the final text is stored. Environments without recognition go straight to manual entry from the start; there is no after-the-fact re-recognition. This trade-off and its reasoning are recorded here; the build must not quietly switch it to cloud recognition.

## Data

- Text record: recordingId, text, updatedAt, source (speech/manual), stored in the `transcripts` store of the same IndexedDB database.

## Correctness Properties (PBT)

- Linkage integrity: any saved recording is linked to at most one text; after a recording is deleted, its text must not exist (verified jointly with echo-recording's deletion property).

## Error Handling and Degradation

- Recognition errors midway: keep the already-finalized text and mark it "recognition interrupted — can be completed manually."
