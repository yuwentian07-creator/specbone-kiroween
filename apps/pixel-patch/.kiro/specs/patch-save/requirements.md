# Requirements — patch-save（存档）

## 概述

PixelPatch 的本地存档：状态自动存 localStorage、打开即恢复；存档损坏时有明确恢复策略。本 spec 管持久化与恢复，不管玩法逻辑。

## 需求

### 需求 1：自动存档与恢复

**用户故事**：作为玩家，我想要关掉页面再打开进度还在，以便随时碎片时间玩。

#### 验收标准

1. WHEN 玩家状态发生任何变化（播种/收获/结算），THE SYSTEM SHALL 在变化后立即把完整状态写入 localStorage（key `pixelpatch:save`），并更新 `updatedAt`。
2. WHEN 玩家打开游戏且存在合法存档，THE SYSTEM SHALL 恢复金币与田地状态，再走 patch-offline 结算。
3. WHEN 不存在存档，THE SYSTEM SHALL 以初始状态开局（金币 20、田地全空）并写入首份存档。

### 需求 2：损坏恢复

**用户故事**：作为玩家，我想要存档坏了也别白屏，以便至少能重开一局。

#### 验收标准

1. IF 存档 JSON 解析失败或关键字段缺失，THEN THE SYSTEM SHALL 备份坏档到 `pixelpatch:save.corrupt`、以初始状态开局并明示「存档损坏，已重新开始（旧档已备份）」，不许白屏。

## 不做清单

- 不做云存档、不做多存档槽、不做手动导出/导入（首版）。
