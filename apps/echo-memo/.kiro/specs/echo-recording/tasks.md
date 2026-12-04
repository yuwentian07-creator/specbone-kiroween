# Tasks — echo-recording

> Status: build complete

- [x] 1. Recording UI and state machine (idle / recording / saved), including the 5-minute auto-stop
  - Covers: Requirement 1 / Acceptance 1.1, 1.4
- [x] 2. IndexedDB storage layer (save/list/delete/getURL) with the `echomemo:` prefix
  - Covers: Requirement 1 / Acceptance 1.2; Requirement 2
- [x] 3. Fallback path: switch to the text-memo entry when permission is denied or recording is unsupported
  - Covers: Requirement 1 / Acceptance 1.3
- [x] 4. Playback and deletion (with second confirmation and a reserved interface for linked transcript deletion)
  - Covers: Requirement 2 / Acceptance 2.1, 2.2
- [x] 5. PBT: land the save–read consistency and deletion completeness properties as tests and get them passing
  - Covers: design's "Correctness Properties"
