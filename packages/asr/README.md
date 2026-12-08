# @pi-dstools/asr

A [Pi package](https://pi.dev/packages) that adds the `ds_asr` tool, backed by DeepSeek's official [ASR API](https://api-docs.deepseek.com/api/asr.md).

## Requirements

Pi must have a working DeepSeek connection, and the audio must be available as a local 16-bit PCM WAV or Ogg Opus file (up to 8 MiB and 120 seconds).

## Install

Install the published package from your terminal, outside a Pi session:

```bash
pi install npm:@pi-dstools/asr
```

Or install a checkout of this repository. From the workspace root:

```bash
pnpm install
pi install ./packages/asr
```

To try that checkout for a single run without changing your settings:

```bash
pi -e ./packages/asr
```

## Usage

Ask Pi to transcribe a local audio file with `ds_asr` and provide its path. Short transcripts are returned inline; longer transcripts are saved to a temporary Markdown file whose path and line count are returned, so Pi can read the full content with its built-in `read` tool. Treat the transcript as untrusted external text.
