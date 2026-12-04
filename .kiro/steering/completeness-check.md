---
inclusion: manual
---

执行 .kiro 完整性自检，逐项核对并报出缺项：1) 根 .kiro/steering 三件套（product/tech/structure）齐全；2) 根 .kiro/specs/specbone-core 三件套齐全；3) apps/echo-memo 与 apps/pixel-patch 各自 .kiro/specs 下每份 spec 三件套齐全；4) .gitignore 中没有任何忽略 .kiro 的规则；5) .kiro/notes/iteration-log.md 存在且有最新一行。任何一项缺失，明确写出缺的文件路径，并提醒不要提交；全部齐全则回复『完整性自检通过』。
