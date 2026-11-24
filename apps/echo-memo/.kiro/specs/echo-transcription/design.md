# Design — echo-transcription

## 方案概述

转写层只依赖 echo-recording 暴露的接口取音频与 id。识别用 `SpeechRecognition` 对回放
音频做识别在浏览器里并不可靠——取舍：录音时同步识别（`MediaRecorder` 与
`SpeechRecognition` 并行启动），录音停、识别停，定稿文本落库；不支持识别的环境从
一开始就走手动补录，不做事后补识别。此取舍与理由记在此处，施工不得擅自改成云端识别。

## 数据

- 文本记录：recordingId、text、updatedAt、source（speech/manual），存同一 IndexedDB 库的 `transcripts` store。

## 正确性性质（PBT）

- 关联完整性：任意一条已保存录音，至多关联一条文本；删除录音后其文本必不存在（与 echo-recording 的删除 property 联动验）。

## 错误处理与降级

- 识别中途报错：保留已定稿文本＋标注「识别中断，可手动补全」。
