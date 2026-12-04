# Tasks — specbone-core

> Status: confirmed (settled 2026-11-23, plan C as the main effort)
> Builder: Kiro itself (CLI). This file is the task source for Kiro's first job — check items off one by one.

- [x] 1. Verify the scaffold directories against structure.md and fill in anything missing (directories and placeholder files; no app code)
  - Covers: Requirement 1 / Acceptance 1.1
- [x] 2. Verify the spec template trio is copyable and usable: copy a temporary spec on the spot, verify its fields are complete, then delete it
  - Covers: Requirement 1 / Acceptance 1.2; Requirement 3 / Acceptance 3.2
- [x] 3. Verify `.gitignore` contains no `.kiro`-related ignore rules, and write the check result into the iteration log
  - Covers: Requirement 1 / Acceptance 1.3
- [x] 4. Land both hooks and trigger each once to verify: edit an app spec to trigger the test hook; run the completeness self-check hook manually
  - Covers: Requirement 2 / Acceptance 2.1, 2.2
  - Final account (2026-12-04): (1) The spec-change hook (v1, PostFileSave) was genuinely triggered in-session: a file-write tool appended a comment line to `apps/echo-memo/.kiro/specs/echo-review/tasks.md`, the hook instruction was delivered, it determined the file belongs to echo-memo, and ran `node apps/echo-memo/tests-node.js` at the repo root — result "19 passed / 0 failed / 2 skipped (21 total)" (the skipped items are the IndexedDB storage layer and the UI, since the Node environment has no indexedDB/DOM and needs the browser tests.html plus a manual demo); the comment was then reverted, and the revert write triggered the hook again but the tests were not re-run. (2) The completeness self-check was executed in-session against the checklist in the equivalent `.kiro/steering/completeness-check.md` — all five items passed. (3) Not tested: the legacy `kiro-completeness-check.kiro.hook` (userTriggered) itself can only be triggered by clicking in the IDE panel; the CLI has no entry point, so that hook file itself has never actually been click-run.
- [x] 5. Complete the root README's skeleton overview and usage-flow sections (the two app introductions to be backfilled once the apps take shape)
  - Covers: Requirement 4 / Acceptance 4.1 (partial)
- [x] 6. Record one iteration-log line for skeleton v1.0 landing, and mark the version at the top of the root README
  - Covers: the versioning rules in structure.md
