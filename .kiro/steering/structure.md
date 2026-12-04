# SpecBone — Structure Steering

## Directory Rules (repo root)

```
.
├── .kiro/                  # Skeleton-level evidence: steering / specs / hooks / notes
│   ├── steering/           # product.md / tech.md / structure.md
│   ├── specs/
│   │   ├── _template/      # Spec template (requirements/design/tasks trio)
│   │   └── specbone-core/  # The skeleton's own spec
│   ├── hooks/              # Skeleton-level agent hooks
│   └── notes/              # Iteration log (problems the skeleton exposed while building the two apps, and the fixes)
├── apps/
│   ├── echo-memo/          # App A: standalone folder, carries its own .kiro sub-evidence
│   └── pixel-patch/        # App B: standalone folder, carries its own .kiro sub-evidence
├── README.md               # Documentation hub: skeleton guide + both app entry points + growth timeline
└── LICENSE
```

## Per-App Rules

- Each app folder must be self-contained: `index.html` opens and runs, and its own `.kiro/specs/` records the whole process of growing out of the skeleton.
- App specs are named `<app-shortname>-<feature>`, e.g. `echo-recording`, `patch-offline`.
- An app must not reference local files outside its own folder (the design language is re-implemented per app, not shared by file).

## .kiro Evidence Rules

- The root `/.kiro` and every app's `apps/<app>/.kiro` must be fully committed; `.gitignore` may only ignore `node_modules`, temporary exports, and OS files.
- A spec only counts as established when its trio is complete (requirements.md / design.md / tasks.md); a half-finished spec is marked `Status: draft` at the top of its tasks.md.
- Hooks are committed as v1-schema `.kiro/hooks/<kebab-case>.json` files (`version` + `hooks[]` + `trigger`/`matcher`/`action`), with filenames describing trigger and action, e.g. `spec-change-run-tests.json`. The v1 schema has no manual trigger type, so the legacy `userTriggered` hook is kept in the old `.kiro.hook` format (e.g. `kiro-completeness-check.kiro.hook`).
- Companion file: `.kiro/steering/completeness-check.md` (`inclusion: manual`) carries the above legacy hook's prompt verbatim, for environments such as the CLI that cannot click a userTriggered hook; invoke it by typing `#completeness-check` in chat (IDE) or by having the agent read that file and execute its checklist.
- Every skeleton change must add one line to `.kiro/notes/iteration-log.md`: date, the app and scenario that exposed the problem, what changed, version number.

## Naming and Versioning

- The skeleton version lives at the top of the root README (`SpecBone vX.Y`); a substantive change to a skeleton-level spec/steering bumps Y, a structural change bumps X.
- File names are always kebab-case; documentation is written in English, and code identifiers are in English.
