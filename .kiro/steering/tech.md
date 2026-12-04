# SpecBone — Tech Steering

## Tech Stack Contract

- **Form**: pure static web. Each app is an `index.html` that opens directly in a browser (it may split out a few same-directory `.js`/`.css` files) — no build step, no bundler, no framework runtime.
- **Language**: vanilla HTML/CSS/JavaScript (ES2022). No npm dependencies; if a third-party library is truly needed, it may only be a single-file CDN include, and the app's spec design must state the reason and the fallback plan.
- **Storage**: browser-local storage only. Key-value data and simple state use `localStorage`; binary data such as recordings uses `IndexedDB`. Every storage key must carry the app prefix (`echomemo:` / `pixelpatch:`).
- **Audio (EchoMemo)**: recording uses `MediaRecorder`; transcription prefers the browser's built-in `webkitSpeechRecognition`/`SpeechRecognition`, and when unavailable it degrades to a "type it in manually" path — the degradation must be shown in the UI, never a silent failure.
- **Time (PixelPatch)**: offline earnings are always computed from the difference between the last save timestamp and the current time; timers must never be used to fake offline earnings; if the system clock moves backwards, earnings count as 0 (see the PBT rules).

## Quality Rules

- **PBT (property-based testing)**: each app must land at least one core property as a runnable test:
  - EchoMemo: the review template's output structure is constant (any number of entries for the day → the output always contains the "three things / tomorrow's one thing" structure, with placeholder lines filling gaps instead of crashing).
  - PixelPatch: offline earnings, for any offline duration (0 seconds to 365 days, including clock rollback), are always ≥ 0, always ≤ the theoretical cap, and never overflow.
- **Test form**: a zero-dependency single-file test page (`tests.html`) or a Node script, runnable before commit via a hook trigger or one manual click/command; a failing test blocks the commit.
- **Error handling**: every user-visible failure must have a clear message and a recovery path; no white screens, no silent failures.

## Design Language (shared by both apps — language only, never code)

- Paper-toned background + ink-colored text + one vermilion accent; serif headings, sans-serif body; generously rounded controls, plenty of whitespace.
- Under the same language the two apps take different moods: EchoMemo leans journal-like, PixelPatch leans pixel-pastoral.

## Prohibitions

- Never add `.kiro` to `.gitignore` (a hard category requirement, self-checked by a hook).
- No backends, accounts, remote databases, or analytics SDKs.
- The two apps must never import each other's code.
