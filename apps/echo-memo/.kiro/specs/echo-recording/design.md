# Design — echo-recording

## Approach Overview

`MediaRecorder` captures webm/ogg audio; the `Blob` is stored in IndexedDB (database `echomemo`, store `recordings`; record: id, createdAt, durationMs, blob, nullable transcriptId). Listing and playback use `URL.createObjectURL`. Fallback path: with no permission/support, the record button is hidden and a text-memo input is shown, writing the same kind of storage record (empty blob, source=manual).

## Interfaces and Module Boundaries

- Exposed: `listRecordings(date)`, `saveRecording(blob)`, `deleteRecording(id)`, `getAudioURL(id)`.
- The transcription module links only via transcriptId; it never reads this module's store directly.

## Correctness Properties (PBT)

- Save–read consistency: a recording of any duration (0.1s–300s), once saved and read back by id, has a duration error ≤ 1s and an identical byte count.
- Deletion completeness: after deletion, neither the list nor IndexedDB contains that id.

## Error Handling and Degradation

- The three failures — permission denied, device unsupported, storage quota exceeded — each get their own clear copy and next-step guidance.
