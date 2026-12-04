# 回声备忘 EchoMemo

SpecBone 骨架长出的应用 A：语音复盘工具。

- 做什么：浏览器里录语音备忘 → 自动转成文字 → 睡前一键整理成一页复盘（今日三件事＋明日一件事），按日翻页。
- 形态：纯静态单页（`index.html`＋`style.css`＋`app.js`＋`echo-core.js`，浏览器打开即跑），数据只存本地（IndexedDB / localStorage），无账号无后端。
- 从骨架长出来的过程：见本目录 `.kiro/specs/`（echo-recording / echo-transcription / echo-review 三份 spec）。
- 状态：已施工（13 条任务全部完成）。
- 测试：浏览器打开 `tests.html`；纯逻辑部分也可 `node tests-node.js`（IndexedDB 版 property 与 UI 只能在浏览器里跑）。
- 浏览器演示清单（需真实麦克风，自动测试覆盖不到）：录一段 → 看 interim 与停止后的条目 → 回放 → 编辑文字并看「最后修改」→ 拒绝麦克风权限看文字备忘降级 → 生成复盘并改选明日一件事 → 翻到前一天 → 删除（二次确认）。
- 语音识别依赖浏览器内置 SpeechRecognition（Chrome/Edge 常有，且可能走厂商云端）；不可用时界面会明示并走手动补录。
