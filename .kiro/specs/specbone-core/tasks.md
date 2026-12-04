# Tasks — specbone-core

> 状态：已确认（2026-11-23 定案，案三主攻）
> 施工者：Kiro 本体（CLI）。本文件即 Kiro 开工第一单的任务来源，逐条勾。

- [x] 1. 按 structure.md 核对脚手架目录，缺项补齐（目录与占位文件，不写应用代码）
  - 对应：需求 1 / 验收 1.1
- [x] 2. 核对 spec 模板三件套可复制可用：现场复制一份临时 spec 验证字段完整后删除
  - 对应：需求 1 / 验收 1.2；需求 3 / 验收 3.2
- [x] 3. 核对 `.gitignore` 不含 `.kiro` 相关忽略规则，并把核查结果写进 iteration-log
  - 对应：需求 1 / 验收 1.3
- [x] 4. 落地两条 hook 并各触发一次验证：改一份应用 spec 触发测试 hook；手动跑完整性自检 hook
  - 对应：需求 2 / 验收 2.1、2.2
  - 最终口径（2026-12-04）：① spec-change hook（v1，PostFileSave）已在会话内实触发：用文件写入工具给 `apps/echo-memo/.kiro/specs/echo-review/tasks.md` 追加一行注释，hook 指令送达，按指示判定归属 echo-memo 并在仓库根跑 `node apps/echo-memo/tests-node.js`，结果「通过 19 / 失败 0 / 跳过 2（共 21 项）」（跳过项为 IndexedDB 存储层与 UI，Node 环境无 indexedDB/DOM，需浏览器 tests.html 与手动演示）；随后撤回注释，撤回写入又触发了 hook，未重跑。② 完整性自检已用等价的 `.kiro/steering/completeness-check.md` 在会话内按清单执行，五项均通过。③ 未实测：遗留 `kiro-completeness-check.kiro.hook`（userTriggered）本体只能在 IDE 面板点击触发，CLI 无入口，该 hook 文件本身从未被实际点击运行。
- [x] 5. 补齐根 README 的骨架说明与使用流程两节（两应用简介待应用成形后回填）
  - 对应：需求 4 / 验收 4.1（部分）
- [x] 6. 在 iteration-log 记骨架 v1.0 落地一行，根 README 顶部标注版本
  - 对应：structure.md 版本规范
