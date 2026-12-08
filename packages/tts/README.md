# @pi-dstools/tts

A [Pi package](https://pi.dev/packages) that adds the `ds_tts` tool, backed by DeepSeek's official [TTS API](https://api-docs.deepseek.com/api/tts.md).

## Requirements

Pi must have a working DeepSeek connection.

## Install

Install the published package from your terminal, outside a Pi session:

```bash
pi install npm:@pi-dstools/tts
```

Or install a checkout of this repository. From the workspace root:

```bash
pnpm install
pi install ./packages/tts
```

To try that checkout for a single run without changing your settings:

```bash
pi -e ./packages/tts
```

## Usage

Ask Pi to read text aloud with `ds_tts`. The audio is saved to a local file whose path Pi returns; provide `output_path` to choose where it is saved. You can also choose a voice, `wav` or `pcm` output, and whether Markdown is filtered from the text.
