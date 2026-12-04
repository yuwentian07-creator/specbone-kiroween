# Tasks — specbone-core

> 状态：已确认（2026-11-23 定案，案三主攻）
> 施工者：Kiro 本体（CLI）。本文件即 Kiro 开工第一单的任务来源，逐条勾。

- [x] 1. 按 structure.md 核对脚手架目录，缺项补齐（目录与占位文件，不写应用代码）
  - 对应：需求 1 / 验收 1.1
- [x] 2. 核对 spec 模板三件套可复制可用：现场复制一份临时 spec 验证字段完整后删除
  - 对应：需求 1 / 验收 1.2；需求 3 / 验收 3.2
- [x] 3. 核对 `.gitignore` 不含 `.kiro` 相关忽略规则，并把核查结果写进 iteration-log
  - 对应：需求 1 / 验收 1.3
- [ ] 4. 落地两条 hook 并各触发一次验证：改一份应用 spec 触发测试 hook；手动跑完整性自检 hook
  - 对应：需求 2 / 验收 2.1、2.2
  - 现状（2026-12-04）：spec-change hook 已迁到 v1 并实触发（PostFileSave 注入了 prompt，证据见 iteration-log 与会话报告）；但应用尚无 tests.html，「跑测试」部分未验。完整性自检 hook 是 userTriggered，v1 无对应类型，保留旧格式，本会话无法触发，未验。
- [x] 5. 补齐根 README 的骨架说明与使用流程两节（两应用简介待应用成形后回填）
  - 对应：需求 4 / 验收 4.1（部分）
- [x] 6. 在 iteration-log 记骨架 v1.0 落地一行，根 README 顶部标注版本
  - 对应：structure.md 版本规范
