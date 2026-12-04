# SpecBone — 结构 steering

## 目录规范（仓库根）

```
.
├── .kiro/                  # 骨架级证据：steering / specs / hooks / notes
│   ├── steering/           # product.md / tech.md / structure.md
│   ├── specs/
│   │   ├── _template/      # spec 模板（requirements/design/tasks 三件套）
│   │   └── specbone-core/  # 骨架本体 spec
│   ├── hooks/              # 骨架级 agent hooks
│   └── notes/              # 迭代日志（骨架在两应用施工中暴露的问题与回改）
├── apps/
│   ├── echo-memo/          # 应用 A：独立文件夹，自带 .kiro 子证据
│   └── pixel-patch/        # 应用 B：独立文件夹，自带 .kiro 子证据
├── README.md               # 文档站：骨架说明＋两应用入口＋生长时间线
└── LICENSE
```

## 应用内部规范

- 每个应用文件夹必须自包含：`index.html` 打开即跑，自己的 `.kiro/specs/` 记录它从骨架长出来的全过程。
- 应用的 spec 命名：`<应用短名>-<功能>`，如 `echo-recording`、`patch-offline`。
- 应用不得引用应用文件夹之外的本地文件（设计语言靠各自实现，不靠共享文件）。

## .kiro 证据规范

- 根 `/.kiro` 与每个应用的 `apps/<app>/.kiro` 都必须完整入库，`.gitignore` 只许忽略 `node_modules`、临时导出与系统文件。
- 每份 spec 三件套齐全（requirements.md / design.md / tasks.md）才算成立；半成品 spec 在 tasks.md 顶部标注 `状态：草稿`。
- hooks 以 v1 schema 的 `.kiro/hooks/<kebab-case>.json` 入库（`version` + `hooks[]` + `trigger`/`matcher`/`action`），文件名描述触发与动作，如 `spec-change-run-tests.json`。v1 无手动触发类型，遗留的 `userTriggered` hook 保留 `.kiro.hook` 旧格式文件（如 `kiro-completeness-check.kiro.hook`）。
- 补件：`.kiro/steering/completeness-check.md`（`inclusion: manual`）逐字搬自上述旧 hook 的 prompt，供 CLI 等无法点 userTriggered 的环境使用；调用方式：对话中输入 `#completeness-check`（IDE）或让 agent 读取该文件并按清单执行。
- 骨架每次回改必须在 `.kiro/notes/iteration-log.md` 记一行：日期、暴露问题的应用与场景、改了什么、版本号。

## 命名与版本

- 骨架版本记在根 README 顶部（`SpecBone vX.Y`）；骨架级 spec/steering 的实质变更升 Y，结构变更升 X。
- 文件名一律 kebab-case；文档语言中文为主，代码标识符英文。
