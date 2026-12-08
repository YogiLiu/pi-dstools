<div align="center">

# pi-dstools

_由 DeepSeek 驱动的 Pi 扩展_

[![Quality](https://img.shields.io/github/actions/workflow/status/YogiLiu/pi-dstools/quality.yml?branch=main&label=Quality&style=flat-square&logo=githubactions&logoColor=white)](https://github.com/YogiLiu/pi-dstools/actions/workflows/quality.yml)
[![License](https://img.shields.io/badge/License-BSD--3--Clause-blue?style=flat-square&logo=opensourceinitiative&logoColor=white)](LICENSE)

[English](README.md) | 简体中文

[软件包](#软件包) • [环境要求](#环境要求) • [安装](#安装) • [使用](#使用)

</div>

基于 DeepSeek API 的 [Pi](https://pi.dev) 软件包集合。按需安装即可为 Pi 增加新工具，当前可用的软件包见[软件包](#软件包)。

## 软件包

| 软件包                                                                                                                                                                                                               | 提供内容                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| [![npm version (@pi-dstools/full)](https://img.shields.io/npm/v/%40pi-dstools%2Ffull?label=%40pi-dstools%2Ffull&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/full)         | 一个包内提供全部 DeepSeek 工具 |
| [![npm version (@pi-dstools/web)](https://img.shields.io/npm/v/%40pi-dstools%2Fweb?label=%40pi-dstools%2Fweb&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/web)             | 一个包内提供网页搜索与页面抓取 |
| [![npm version (@pi-dstools/search)](https://img.shields.io/npm/v/%40pi-dstools%2Fsearch?label=%40pi-dstools%2Fsearch&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/search) | 查找最新信息、来源与引用       |
| [![npm version (@pi-dstools/fetch)](https://img.shields.io/npm/v/%40pi-dstools%2Ffetch?label=%40pi-dstools%2Ffetch&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/fetch)     | 读取 HTTP 或 HTTPS 页面的内容  |
| [![npm version (@pi-dstools/ocr)](https://img.shields.io/npm/v/%40pi-dstools%2Focr?label=%40pi-dstools%2Focr&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/ocr)             | 识别本地文档与图片中的文字     |
| [![npm version (@pi-dstools/tts)](https://img.shields.io/npm/v/%40pi-dstools%2Ftts?label=%40pi-dstools%2Ftts&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/tts)             | 将文字合成为语音音频           |
| [![npm version (@pi-dstools/asr)](https://img.shields.io/npm/v/%40pi-dstools%2Fasr?label=%40pi-dstools%2Fasr&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/asr)             | 将本地音频文件转写为文字       |

## 环境要求

- 已安装 [Pi](https://pi.dev)，且 DeepSeek 连接可用：已在 Pi 中为 DeepSeek 配置 API key，并使用 DeepSeek 官方端点。
- Node.js 版本见根 [`package.json`](package.json) 中的 `engines`。各包的额外要求见对应的 README。

> [!IMPORTANT]
> 自定义或自建的 DeepSeek base URL 不受支持。

## 安装

在终端中、Pi 会话之外执行 `pi install`：

```bash
pi install npm:@pi-dstools/full
pi install npm:@pi-dstools/web
pi install npm:@pi-dstools/search
pi install npm:@pi-dstools/fetch
pi install npm:@pi-dstools/ocr
pi install npm:@pi-dstools/tts
pi install npm:@pi-dstools/asr
```

从本地仓库检出安装的方法见各软件包的 README。

## 使用

安装完成后，直接用自然语言向 Pi 提出需求，Pi 会自行选择相应工具。例如：

```text
最新的 Vitest 版本有哪些变更？搜索网页并给出来源。
帮我总结这个页面：https://example.com/docs/getting-started
用 OCR 提取 ./report.pdf 中的文字。
把这段话朗读出来并保存为 speech.wav。
把 ./speech.wav 转写为文字。
```

当前可用的工具：

- `ds_search`：查找最新信息、来源与引用，需要时读取页面全文。
- `ds_fetch`：读取你提供的 HTTP 或 HTTPS 页面内容。
- `ds_ocr`：识别本地 PDF、Word、PowerPoint 或图片文件中的文字。
- `ds_tts`：将文字合成为语音，保存为本地 WAV 或 PCM 音频文件。
- `ds_asr`：将本地 WAV 或 Ogg Opus 音频文件转写为文字。

运行 `pi config` 可分别启用或禁用各个工具。
