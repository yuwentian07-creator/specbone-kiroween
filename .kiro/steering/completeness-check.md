---
inclusion: manual
---

Run the .kiro completeness self-check. Verify each item and report anything missing: 1) the root .kiro/steering trio (product/tech/structure) is complete; 2) the root .kiro/specs/specbone-core trio is complete; 3) under apps/echo-memo and apps/pixel-patch, every spec in each app's .kiro/specs has its complete trio; 4) .gitignore contains no rule that ignores .kiro; 5) .kiro/notes/iteration-log.md exists and has a latest line. If anything is missing, state the missing file paths explicitly and warn not to commit; if everything is complete, reply "Completeness check passed."
