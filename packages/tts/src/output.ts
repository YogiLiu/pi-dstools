import { displayText } from "@pi-dstools/deepseek";

import { DEFAULT_TTS_FORMAT, DEFAULT_TTS_VOICE } from "./constants";
import type {
  DeepSeekTtsResponse,
  NormalizedTtsRequest,
  PreparedTtsOutput,
  TtsToolDetails,
} from "./types";

export const EMPTY_STRUCTURED_CONTENT: DeepSeekTtsResponse = {
  path: "",
  filename: "",
  format: DEFAULT_TTS_FORMAT,
  voiceId: DEFAULT_TTS_VOICE,
  byteCount: 0,
  textLength: 0,
};

export function prepareTtsOutput(
  request: NormalizedTtsRequest,
  response: DeepSeekTtsResponse,
): PreparedTtsOutput {
  const contentText = [
    "---",
    `Audio: ${displayText(response.path)}`,
    `Format: ${displayText(response.format)}`,
    `Voice: ${displayText(response.voiceId)}`,
    `Bytes: ${response.byteCount}`,
    `Text Characters: ${response.textLength}`,
    "---",
    "",
    "Audio saved to the path above. It is binary audio; do not read it as text. Tell the user the path and use the built-in bash tool only if they ask to move or play the file.",
  ].join("\n");
  return {
    contentText,
    details: {
      text: request.text,
      path: response.path,
      format: response.format,
      voiceId: response.voiceId,
      byteCount: response.byteCount,
    },
    structuredContent: response,
  };
}

export function createErrorDetails(text: string, message: string): TtsToolDetails {
  return {
    text,
    path: "",
    format: DEFAULT_TTS_FORMAT,
    voiceId: DEFAULT_TTS_VOICE,
    byteCount: 0,
    error: message,
  };
}
