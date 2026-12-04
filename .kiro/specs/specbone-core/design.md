# Design — specbone-core

## Approach Overview

The skeleton itself is the file collection — no runtime code is written: the steering trio defines the rules, the spec template defines the output format, the two hooks define the gate points, and notes/iteration-log defines how changes leave a trace. Implementation = write this set of files completely per structure.md and pass the self-check; the two apps' build processes then validate the skeleton, and problems they expose are fixed back into the skeleton per the iteration-log rules, with a version bump.

## Components and Responsibilities

| Component | File | Responsibility |
|---|---|---|
| steering | `.kiro/steering/product.md` | Product boundary, design principles, feature-cutting discipline |
| steering | `.kiro/steering/tech.md` | Tech contract, PBT rules, prohibitions |
| steering | `.kiro/steering/structure.md` | Directory rules, evidence rules, naming and versioning |
| template | `.kiro/specs/_template/` | The starting trio for a new spec |
| hooks | `.kiro/hooks/spec-change-run-tests.json` | Spec change → run the corresponding app's tests |
| hooks | `.kiro/hooks/kiro-completeness-check.kiro.hook` | `.kiro` completeness self-check before commit |
| log | `.kiro/notes/iteration-log.md` | Trace of skeleton changes |

## Correctness Properties (self-referential PBT)

- Completeness invariant: at any moment, the `.kiro` file set of the root and both apps in `git ls-files` ⊇ the minimum set defined in structure.md; the completeness self-check hook is this invariant's checker.
- Template usability: a new spec copied from `_template` has no missing fields in its trio (verified by human + grep).

## Error Handling

- When the self-check finds a missing item, the hook outputs the missing-item list and blocks "just commit it anyway"; the fix path is simply to add the files on the list.
