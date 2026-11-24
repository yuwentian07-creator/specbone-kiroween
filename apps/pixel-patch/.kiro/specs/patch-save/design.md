# Design — patch-save

## 方案概述

单一存档对象 `{version, coins, plots[16], updatedAt}` 整体序列化写 localStorage。
读档走三段校验：JSON 可解析 → version 匹配 → 关键字段类型正确；任一段失败走损坏恢复路径。
version 首版为 1，结构变更时升 version 并在本文件补迁移说明（首版无迁移）。

## 正确性性质（PBT）

- 往返一致性：任意合法状态对象 save → load 后与原对象深度相等（时间戳字段除外，updatedAt 允许被刷新）。
- 损坏不崩：任意字节串写入存档 key 后 load，必走恢复路径并产出初始状态，不抛异常。

## 错误处理与降级

- localStorage 配额/不可用（隐私模式）：提示「本设备无法保存进度」，游戏可玩但不承诺持久化。
