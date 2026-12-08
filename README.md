<div align="center">

# pi-dstools

_Pi extensions powered by DeepSeek_

[![Quality](https://img.shields.io/github/actions/workflow/status/YogiLiu/pi-dstools/quality.yml?branch=main&label=Quality&style=flat-square&logo=githubactions&logoColor=white)](https://github.com/YogiLiu/pi-dstools/actions/workflows/quality.yml)
[![License](https://img.shields.io/badge/License-BSD--3--Clause-blue?style=flat-square&logo=opensourceinitiative&logoColor=white)](LICENSE)

English | [简体中文](README.zh-CN.md)

[Packages](#packages) • [Requirements](#requirements) • [Installation](#installation) • [Usage](#usage)

</div>

A collection of [Pi](https://pi.dev) packages backed by DeepSeek's APIs. Install the ones you need to give Pi new tools; [Packages](#packages) lists what is available today.

## Packages

| Package                                                                                                                                                                                                              | What it adds                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| [![npm version (@pi-dstools/full)](https://img.shields.io/npm/v/%40pi-dstools%2Ffull?label=%40pi-dstools%2Ffull&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/full)         | All DeepSeek tools in one package               |
| [![npm version (@pi-dstools/web)](https://img.shields.io/npm/v/%40pi-dstools%2Fweb?label=%40pi-dstools%2Fweb&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/web)             | Web search and page fetching in one package     |
| [![npm version (@pi-dstools/search)](https://img.shields.io/npm/v/%40pi-dstools%2Fsearch?label=%40pi-dstools%2Fsearch&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/search) | Find current information, sources and citations |
| [![npm version (@pi-dstools/fetch)](https://img.shields.io/npm/v/%40pi-dstools%2Ffetch?label=%40pi-dstools%2Ffetch&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/fetch)     | Read the content of an HTTP or HTTPS page       |
| [![npm version (@pi-dstools/ocr)](https://img.shields.io/npm/v/%40pi-dstools%2Focr?label=%40pi-dstools%2Focr&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/ocr)             | Recognize text in local documents and images    |
| [![npm version (@pi-dstools/tts)](https://img.shields.io/npm/v/%40pi-dstools%2Ftts?label=%40pi-dstools%2Ftts&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/tts)             | Convert text into speech audio                  |
| [![npm version (@pi-dstools/asr)](https://img.shields.io/npm/v/%40pi-dstools%2Fasr?label=%40pi-dstools%2Fasr&style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@pi-dstools/asr)             | Transcribe local audio files into text          |

## Requirements

- A [Pi](https://pi.dev) installation with a working DeepSeek connection: an API key configured in Pi for DeepSeek, using DeepSeek's official endpoint.
- Node.js version as pinned by `engines` in the root [`package.json`](package.json). Each package's README lists its own requirements.

> [!IMPORTANT]
> Custom or self-hosted DeepSeek base URLs are not supported.

## Installation

Run `pi install` from your terminal, outside a Pi session:

```bash
pi install npm:@pi-dstools/full
pi install npm:@pi-dstools/web
pi install npm:@pi-dstools/search
pi install npm:@pi-dstools/fetch
pi install npm:@pi-dstools/ocr
pi install npm:@pi-dstools/tts
pi install npm:@pi-dstools/asr
```

Instructions for installing a local checkout are in each package's README.

## Usage

Once installed, ask Pi in natural language; it picks the relevant tools on its own. For example:

```text
What changed in the latest Vitest release? Search the web and cite your sources.
Summarize this page for me: https://example.com/docs/getting-started
Extract the text from ./report.pdf with OCR.
Read this paragraph aloud and save it as speech.wav.
Transcribe ./speech.wav into text.
```

Currently available tools:

- `ds_search` — find current information, sources and citations, and read full pages when needed.
- `ds_fetch` — read the content of an HTTP or HTTPS page you provide.
- `ds_ocr` — recognize text in local PDF, Word, PowerPoint, or image files.
- `ds_tts` — convert text into speech audio saved to a local WAV or PCM file.
- `ds_asr` — transcribe a local WAV or Ogg Opus audio file into text.

Run `pi config` to enable or disable tools individually.
