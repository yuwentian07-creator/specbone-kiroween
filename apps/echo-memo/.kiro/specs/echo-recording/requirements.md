# Requirements — echo-recording（录音）

## 概述

EchoMemo 的录音入口：用户在浏览器里按住/点击录一段语音备忘，录音存本地，可回放、可删除。本 spec 只管录音的采集与本地保存，不管转写与复盘生成。

## 需求

### 需求 1：录音采集

**用户故事**：作为每日复盘的用户，我想要一键录下语音备忘，以便不用打字就能留素材。

#### 验收标准

1. WHEN 用户点击录音按钮，THE SYSTEM SHALL 请求麦克风权限并在授权后开始录音，界面显示录音中状态与时长。
2. WHEN 用户再次点击，THE SYSTEM SHALL 停止录音并把该段录音存入本地（IndexedDB，key 前缀 `echomemo:`），列表中立刻出现该条。
3. IF 麦克风权限被拒或设备不支持 `MediaRecorder`，THEN THE SYSTEM SHALL 明示原因并提供「手动输入文字备忘」的降级入口，不许静默失败。
4. WHEN 单段录音达到 5 分钟，THE SYSTEM SHALL 自动停止并保存，界面提示已达单段上限。

### 需求 2：录音管理

**用户故事**：作为用户，我想要回放和删除自己的录音，以便确认与清理。

#### 验收标准

1. WHEN 用户点击某条录音，THE SYSTEM SHALL 回放该段音频。
2. WHEN 用户删除某条录音，THE SYSTEM SHALL 二次确认后从本地存储移除，该条关联的转写文本一并删除（转写归 echo-transcription，本 spec 只定义联动删除义务）。

## 不做清单

- 不做云端同步、不做录音剪辑/降噪、不做多段合并。
