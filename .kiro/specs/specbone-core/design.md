# Design — specbone-core

## 方案概述

骨架本体就是文件集合本身，不写运行时代码：steering 三件套定义规范，spec 模板定义
产出格式，两条 hook 定义守门点，notes/iteration-log 定义回改留痕方式。实现 = 按
structure.md 把这批文件写齐并自检通过；后续两个应用的施工过程负责验证骨架，
暴露的问题按 iteration-log 规则回改骨架并升版本。

## 组成与职责

| 部件 | 文件 | 职责 |
|---|---|---|
| steering | `.kiro/steering/product.md` | 产品边界、设计原则、砍功能纪律 |
| steering | `.kiro/steering/tech.md` | 技术契约、PBT 口径、禁止项 |
| steering | `.kiro/steering/structure.md` | 目录规范、证据规范、命名与版本 |
| 模板 | `.kiro/specs/_template/` | 新 spec 的三件套起点 |
| hooks | `.kiro/hooks/spec-change-run-tests.kiro.hook` | spec 变更 → 跑对应应用测试 |
| hooks | `.kiro/hooks/kiro-completeness-check.kiro.hook` | 提交前 `.kiro` 完整性自检 |
| 日志 | `.kiro/notes/iteration-log.md` | 骨架回改留痕 |

## 正确性性质（PBT 口径自指）

- 完整性不变量：任意时刻 `git ls-files` 中根与两应用的 `.kiro` 文件集 ⊇ structure.md
  规定的最小集；完整性自检 hook 即此不变量的检查器。
- 模板可用性：从 `_template` 复制出的新 spec，三件套字段无缺项（人工＋grep 双验）。

## 错误处理

- 自检发现缺项时，hook 输出缺项清单并阻止「就这么提交」，修复路径就是按清单补文件。
