# Design — patch-loop

## 方案概述

田地状态是一个 4×4 数组，格子状态：empty / growing（cropId、plantedAt、maturesAt）/ mature。
渲染用 CSS 像素格＋emoji-free 的内联 SVG/色块像素图（不许用 emoji 当作物图）。
生长判定一律用时间戳比较（now ≥ maturesAt），不靠定时器计数——与 patch-offline 共用同一时间口径。

## 数据

- 运行时状态由 patch-save 负责持久化；本模块只定义状态形状：`{coins, plots[16], updatedAt}`。

## 正确性性质（PBT）

- 金币守恒：任意操作序列下，coins = 初始 + Σ收获售价 − Σ播种成本，恒 ≥ 0。
- 阶段单调：任意格子的阶段只随时间前进（empty 例外：收获后回 empty 是唯一回退）。

## 错误处理与降级

- 状态数据损坏时按 patch-save 的恢复策略处理，本模块不自行猜测。
