# Design — echo-recording

## 方案概述

`MediaRecorder` 采集 webm/ogg 音频，`Blob` 存 IndexedDB（库名 `echomemo`，store `recordings`，
记录：id、createdAt、durationMs、blob、transcriptId 可空）。列表与回放用 `URL.createObjectURL`。
降级路径：无权限/不支持时隐藏录音按钮，显示文字备忘输入框，走同一条存储记录（blob 为空、source=manual）。

## 接口与模块边界

- 对外暴露：`listRecordings(date)`、`saveRecording(blob)`、`deleteRecording(id)`、`getAudioURL(id)`。
- 转写模块只经 transcriptId 关联，不直接读本模块的 store。

## 正确性性质（PBT）

- 保存-读取一致性：任意时长（0.1s–300s）的录音保存后按 id 读回，时长误差 ≤1s、字节数一致。
- 删除完备性：删除后 list 与 IndexedDB 均查不到该 id。

## 错误处理与降级

- 权限拒绝、设备不支持、存储配额不足三种失败各自有明确文案与下一步指引。
