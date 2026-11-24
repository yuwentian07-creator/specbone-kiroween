# Design — patch-offline

## 方案概述

结算函数是纯函数 `settle(state, now)`：逐格用 `plantedAt/maturesAt` 与 now 比较定阶段，
返回新状态与「本次新成熟格数」。纯函数、无副作用、无内部时钟——这是它能被 PBT 穷举验的前提。
页面加载时调用一次，结算后立刻经 patch-save 落盘并更新 `updatedAt`。

## 正确性性质（PBT，骨架 tech steering 指定的本应用必备 property）

- 对任意存档状态与任意 now（now < updatedAt、= updatedAt、+1 秒、+365 天、+10 年）：
  settle 不抛异常；结果中每格阶段单调不减（相对存档时）；金币字段不变；
  作物成熟判定与在线口径（patch-loop 的 now ≥ maturesAt）完全一致。
- 幂等：settle(settle(state, now), now) 与 settle(state, now) 结果一致。

## 错误处理与降级

- 时间戳字段缺失/非法时按「新存档」处理并在控制台与 iteration-log 留痕，不静默吞。
