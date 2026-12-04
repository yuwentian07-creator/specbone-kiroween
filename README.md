# SpecBone · 骨架工场

**SpecBone v1.2** — 一副给「AI 施工」用的极简骨架模板：spec → steering → hooks → PBT。

> Kiroween 2026 · Skeleton Crew 类目作品。骨架本身就是产品：它沉淀一套让 AI 编程
> 工具按同一规范长出应用的方法，并当场用自己长出两个完全不同的应用自证 versatility。

## 这副骨架是什么

每次让 AI 从零搭项目，结构都各长各的、不可维护。SpecBone 把施工规范固定下来：

- **steering 三件套**（`.kiro/steering/`）：product（边界与纪律）、tech（技术契约）、structure（目录与证据规范）——每条规则都必须可检查，不写空话。
- **spec 模板**（`.kiro/specs/_template/`）：requirements → design → tasks 三件套，功能先有 spec 才许施工。
- **hooks 守门**（`.kiro/hooks/`）：spec 一改就跑对应应用的测试；提交前手动触发 `/.kiro` 证据完整性自检（IDE 点 hook；CLI 里用手动 steering `.kiro/steering/completeness-check.md`）。
- **PBT 规范**：每个应用至少一条核心 property 落成可跑的测试（见各应用 spec 的 design）。

## 怎么用（fork → 长出你的应用）

1. Fork 本仓库，删掉 `apps/` 下两个示例应用（或留着当参照）。
2. 读 `.kiro/steering/` 三件套，按你的产品改 product.md 的边界部分（tech/structure 尽量别动，那是骨架的本钱）。
3. 复制 `.kiro/specs/_template/` 起你的第一份 spec，先写 requirements 的验收标准，再写 design，最后拆 tasks。
4. 让你的 AI 编程工具（我们用 Kiro）按 tasks 逐条施工；spec 与实现冲突时先改 spec。
5. 提交前跑一遍完整性自检 hook；骨架规范有改动时在 `.kiro/notes/iteration-log.md` 记一行。

## 用这副骨架长出的两个应用

| 应用 | 是什么 | 入口 | 它的 spec |
|---|---|---|---|
| 回声备忘 EchoMemo（已施工） | 语音复盘工具：录音 → 转写 → 每日复盘页。浏览器里录音（5 分钟自动停），录音时并行语音识别，不支持时降级手动补录；睡前一键整理成「今日三件事＋明日一件事」，可编辑、按日翻页。数据只存本地（IndexedDB / localStorage），零后端。 | `apps/echo-memo/index.html` | echo-recording / echo-transcription / echo-review |
| 像素农场 PixelPatch（已施工） | 挂机种田小游戏：4×4 像素田地，播种 → 幼苗/成长/成熟 → 收获换金币；关掉页面再回来，作物按存档时间戳与当前时间的差继续长好（不自动收获，回来自己收），回来时一行小结提示「离开的 N 小时里，M 块萝卜熟了」。系统时间回拨按 0 结算，存档损坏会备份旧档并明示重开。数据只存本地 localStorage，零后端。 | `apps/pixel-patch/index.html` | patch-loop / patch-offline / patch-save |

两个应用共用骨架的设计语言（纸感＋墨色），但零代码共享——共享即说明骨架规范有漏。

## 生长时间线

| 日期 | 节点 |
|---|---|
| 2026-11-23 | 定案 Skeleton Crew；骨架 v1.0 先行文件落地（steering＋模板＋specbone-core spec＋两应用 spec），Kiro CLI 就位 |
| （施工中回填） | 骨架 v1 实现、EchoMemo 最小闭环、PixelPatch 最小闭环、各自的骨架回改记录见 `.kiro/notes/iteration-log.md` |

## License

MIT，见 `LICENSE`。
