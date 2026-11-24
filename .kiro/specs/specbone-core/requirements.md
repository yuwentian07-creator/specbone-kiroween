# Requirements — specbone-core（骨架本体）

## 概述

SpecBone 骨架本体：把「spec → steering → hooks → PBT」的施工规范沉淀成一套可 fork 的
目录脚手架＋模板文件。本 spec 只管骨架自身，不含两个应用的功能（各自 spec 另立）。

## 需求

### 需求 1：脚手架结构

**用户故事**：作为 fork 骨架的开发者，我想要一套现成的目录与模板，以便开箱就按规范起第一个应用。

#### 验收标准

1. WHEN 开发者 clone 仓库，THE SYSTEM SHALL 呈现 structure.md 规定的完整目录（根 `.kiro` 三件套 steering、spec 模板、hooks、notes；`apps/` 下两个应用文件夹各带自己的 `.kiro`）。
2. WHEN 开发者要起新应用，THE SYSTEM SHALL 提供可复制的 spec 模板（requirements/design/tasks 三件套）与应用文件夹骨架，复制后改名即可开工。
3. IF 开发者检查 `.gitignore`，THEN 其中 SHALL 不出现 `.kiro` 或任何会忽略 `.kiro` 内容的规则。

### 需求 2：通用 hooks

**用户故事**：作为骨架使用者，我想要两条自动化守门 hook，以便 spec 变更有人跑测试、提交前有人查证据完整性。

#### 验收标准

1. WHEN 任一应用的 spec 文件被修改，THE SYSTEM SHALL 触发 hook 提示/执行该应用的测试。
2. WHEN 开发者准备提交，THE SYSTEM SHALL 提供 `.kiro` 完整性自检 hook：根与两应用的 steering/specs/hooks 缺项时明确报出缺哪一项。

### 需求 3：PBT 规范

**用户故事**：作为骨架使用者，我想要一份可照抄的 property-based testing 规范，以便每个应用至少落一条核心 property。

#### 验收标准

1. THE SYSTEM SHALL 在 spec 模板的 design 中留有「正确性性质」节，并在 tech steering 中给出两应用各自的必备 property 口径。
2. WHEN 开发者按模板写新 spec，THE SYSTEM SHALL 使其必须回答「输入空间是什么、不变量是什么」两个问题（模板字段不可为空项交付）。

### 需求 4：文档站（根 README）

**用户故事**：作为第一次打开仓库的评审/开发者，我想要在根 README 就看懂骨架是什么、怎么用、两个应用如何从骨架长出来。

#### 验收标准

1. THE README SHALL 包含：骨架一句话定义、使用流程（fork → 写 spec → 施工 → hooks/PBT 守门）、两应用简介与入口、生长时间线（骨架与两应用的关键 commit 节点）。
2. IF 读者只读 README，THEN 其 SHALL 能复述骨架流程（人工验收）。

## 不做清单

- 不做脚手架生成器 CLI（复制目录即是生成方式）。
- 不做多应用共享代码库、不做包管理与版本发布流水线。
