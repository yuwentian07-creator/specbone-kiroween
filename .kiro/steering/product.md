# SpecBone — Product Steering

## Product Definition

SpecBone is a minimal skeleton template for "AI-built" development: a working discipline of spec → steering → hooks → PBT, plus a ready-to-fork directory scaffold. The product itself is the methodology — anyone who forks this skeleton should be able to grow a structurally consistent, maintainable app within a day by following the same process.

The skeleton proves itself on the spot by growing two apps (a hard requirement of the Kiroween 2026 · Skeleton Crew category):

- `apps/echo-memo/` — *EchoMemo*: a voice review tool (recording → transcription → daily review page).
- `apps/pixel-patch/` — *PixelPatch*: an idle farming mini-game (planting/growth/harvest + offline earnings).

## Skeleton Design Principles (hard constraints — every one must actually bite)

1. **Minimal first**: the skeleton only keeps rules that both apps have validated; a rule that serves a single app belongs in that app's own steering and must never be promoted to a skeleton rule.
2. **Every steering rule must be checkable**: if you cannot write down how to check it, it does not go into steering. There are only three kinds of checks: grep-verifiable, test-verifiable, demo-verifiable.
3. **Spec first, code second**: no feature gets built before its spec exists (requirements → design → tasks); when spec and implementation disagree, fix the spec first, then the code, and leave a trace in the commit.
4. **Evidence is the product**: `/.kiro` is not a by-product of the build — it is the deliverable itself. No commit may leave `.kiro` incomplete (see the completeness self-check in hooks).
5. **Zero build, zero backend**: the skeleton and both apps are purely static (a single HTML/CSS/JS file or a few files), opened in a browser and they run; data lives only locally (localStorage / IndexedDB) — no servers, no account systems.
6. **Feature-cutting discipline**: anything beyond each spec's MVP list does not get built; to add a feature, amend the spec first and record the reason in the iteration log.

## Target Users and Success Criteria

- Users: developers building indie products with AI coding tools.
- Success criteria: a forker who never reads the source — only the root README and this steering — can explain the skeleton's process and can start the first spec of a new app from the spec template.

## Non-Goals

- Not a general framework/runtime codebase (the skeleton is discipline plus scaffold, not an SDK).
- No shared business code between the two apps; beyond the design language the two apps share zero code — sharing would prove the skeleton's rules have a hole.
