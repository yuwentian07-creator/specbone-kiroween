# SpecBone 骨架迭代日志

> 规则：骨架（steering / spec 模板 / hooks / 结构规范）每次实质回改记一行：
> 日期、暴露问题的应用与场景、改了什么、骨架版本。没有回改的日子不记。

| 日期 | 暴露场景 | 回改内容 | 版本 |
|---|---|---|---|
| 2026-11-23 | 定案启动（尚无应用施工） | 骨架 v1.0 先行文件落地：steering 三件套、spec 模板、specbone-core spec、两条 hook、两应用 spec 先行 | v1.0 |
| 2026-12-04 | 骨架 v1.0 落地核查（specbone-core 任务 1–3，尚无应用施工） | 核对脚手架目录齐全；`_template` 临时复制验证三件套字段完整后已删除；核查 `.gitignore` 无任何 `.kiro` 忽略规则（`git check-ignore .kiro` 无命中，仅有说明性注释行提及 `.kiro`） | v1.0 |
| 2026-12-04 | 骨架 v1.0 落地（specbone-core 任务 5–6；任务 4 待定） | 两条 hook 静态核查（JSON 合法、触发条件正确；spec-change 实际触发未能验证，见会话报告）；根 README 两节与仓库现状对齐（完整性自检改述为「手动触发」）；骨架 v1.0 正式落地 | v1.0 |
| 2026-12-04 | specbone-core 任务 4 hook 验证（尚无应用施工） | 依官方文档（kiro.dev/docs/hooks、IDE 1.0 hooks 迁移页）确认现行格式为 `.kiro/hooks/*.json` v1 schema；`spec-change-run-tests` 迁为 `.json`（fileEdited→PostFileSave，glob→regex，prompt 逐字保留）并经 fs_append 编辑 echo-review/tasks.md 实触发（已撤回探针）；`kiro-completeness-check` 为 userTriggered，v1 无等价类型，保留旧格式且未能触发；任务 4 仍未勾；structure.md hooks 条款同步 | v1.1 |
| 2026-12-04 | 上一单遗留：完整性自检 hook 为 userTriggered，CLI 会话调不动 | 新增 `.kiro/steering/completeness-check.md`（`inclusion: manual`，正文逐字取自旧 hook 的 then.prompt）；旧 hook 保留不动；structure.md hooks 条款下补一行说明 | v1.2 |
| 2026-12-04 | EchoMemo 落地（echo-recording / echo-transcription / echo-review 共 13 条任务） | `apps/echo-memo/` 施工完成：index.html＋style.css＋app.js＋echo-core.js，测试 tests.html（浏览器）与 tests-node.js（Node 跑纯逻辑）；骨架规范本身无需改动，spec 未改（仅勾选 tasks）；存储层抽出后端接口以便纯逻辑进 Node 跑 | v1.2 |
| 2026-12-04 | PixelPatch 落地（patch-loop / patch-offline / patch-save 共 10 条任务） | `apps/pixel-patch/` 施工完成：index.html＋style.css＋app.js＋pixel-core.js，测试 tests.html（浏览器）与 tests-node.js（Node 跑纯逻辑）；骨架规范与 spec 均未改（仅勾选 tasks、状态行改「已施工完成」，EchoMemo 三份同步）；幂等 property 抓到 settle 在 365 天钳制下 updatedAt 重复推进的真 bug，已在实现里修（钳制只限计入时长，updatedAt 推进到 now） | v1.2 |
| 2026-12-04 | specbone-core 任务 4 关闭，骨架收尾 | spec-change hook 在 echo-memo 上实触发并真跑 `node apps/echo-memo/tests-node.js`（19 通过/0 失败/2 跳过）；完整性自检以 steering 等价版执行五项通过；遗留 userTriggered hook 本体未实测（仅 IDE 面板可点）；specbone-core tasks 6 条全部勾完；未改 hook/steering 内容 | v1.3 |
