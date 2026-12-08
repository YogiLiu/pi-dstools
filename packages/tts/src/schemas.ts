import { StringEnum } from "@earendil-works/pi-ai";
import { Type } from "typebox";

import {
  DEFAULT_TTS_FILTER_MARKDOWN,
  DEFAULT_TTS_FORMAT,
  DEFAULT_TTS_VOICE,
  TTS_FORMATS,
  TTS_VOICES,
} from "./constants";

export const DS_TTS_PARAMS = Type.Object({
  text: Type.String({
    description:
      "Text to read aloud. Must be non-empty; DeepSeek limits the request to 10,000 billing characters and a 64 KiB body.",
    minLength: 1,
  }),
  voice_id: Type.Optional(
    StringEnum(TTS_VOICES, {
      description: "Voice. stella is female (default); tide is male.",
      default: DEFAULT_TTS_VOICE,
    }),
  ),
  format: Type.Optional(
    StringEnum(TTS_FORMATS, {
      description:
        "Audio format. wav (default) returns audio/wav; pcm returns 24 kHz 16-bit signed mono audio/pcm.",
      default: DEFAULT_TTS_FORMAT,
    }),
  ),
  filter_markdown: Type.Optional(
    Type.Boolean({
      description: "Strip Markdown formatting from the text before reading. Defaults to true.",
      default: DEFAULT_TTS_FILTER_MARKDOWN,
    }),
  ),
  output_path: Type.Optional(
    Type.String({
      description:
        "Local path for the audio file. Relative paths resolve against the current working directory and a leading @ is normalized. If omitted, a temporary file is used. Existing files are not overwritten.",
      minLength: 1,
    }),
  ),
});

export const DS_TTS_OUTPUT_SCHEMA = Type.Object({
  path: Type.String(),
  filename: Type.String(),
  format: StringEnum(TTS_FORMATS),
  voiceId: StringEnum(TTS_VOICES),
  byteCount: Type.Integer({ minimum: 0 }),
  textLength: Type.Integer({ minimum: 0 }),
});
