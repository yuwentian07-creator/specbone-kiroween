# Requirements — specbone-core (the skeleton itself)

## Overview

The SpecBone skeleton itself: it distills the "spec → steering → hooks → PBT" build discipline into a forkable directory scaffold plus template files. This spec covers only the skeleton itself — not the two apps' features (those get their own specs).

## Requirements

### Requirement 1: Scaffold Structure

**User story**: As a developer forking the skeleton, I want a ready-made directory layout and templates, so I can start my first app by the rules right out of the box.

#### Acceptance Criteria

1. WHEN a developer clones the repo, THE SYSTEM SHALL present the complete directory layout defined in structure.md (the root `.kiro` with its steering trio, spec template, hooks, notes; and two app folders under `apps/`, each carrying its own `.kiro`).
2. WHEN a developer wants to start a new app, THE SYSTEM SHALL provide a copyable spec template (the requirements/design/tasks trio) and an app folder skeleton — copy, rename, and work can start.
3. IF a developer inspects `.gitignore`, THEN it SHALL NOT contain `.kiro` or any rule that would ignore `.kiro` content.

### Requirement 2: Shared Hooks

**User story**: As a skeleton user, I want two automated gatekeeper hooks, so that spec changes get tests run and evidence completeness gets checked before a commit.

#### Acceptance Criteria

1. WHEN a spec file of any app is modified, THE SYSTEM SHALL trigger a hook that prompts for / runs that app's tests.
2. WHEN a developer is about to commit, THE SYSTEM SHALL provide a `.kiro` completeness self-check hook that clearly reports which item is missing across the root and both apps' steering/specs/hooks.

### Requirement 3: PBT Discipline

**User story**: As a skeleton user, I want a property-based testing discipline I can copy verbatim, so every app lands at least one core property.

#### Acceptance Criteria

1. THE SYSTEM SHALL keep a "Correctness Properties" section in the spec template's design, and SHALL state each app's required property in the tech steering.
2. WHEN a developer writes a new spec from the template, THE SYSTEM SHALL require them to answer two questions — "what is the input space, what are the invariants" (template fields may not be delivered empty).

### Requirement 4: Documentation Hub (root README)

**User story**: As a judge/developer opening the repo for the first time, I want to understand from the root README what the skeleton is, how to use it, and how the two apps grew out of it.

#### Acceptance Criteria

1. THE README SHALL contain: the skeleton's one-sentence definition, the usage flow (fork → write spec → build → hooks/PBT gatekeeping), introductions and entry points for both apps, and a growth timeline (key commit milestones for the skeleton and both apps).
2. IF a reader reads only the README, THEN they SHALL be able to restate the skeleton's process (manual verification).

## Not-Doing List

- No scaffold-generator CLI (copying the directory is the generation method).
- No shared code library across apps, no package management or release pipeline.
