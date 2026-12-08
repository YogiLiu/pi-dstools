import { displayText, markdownLinkText } from "@pi-dstools/deepseek";

import type { TtsToolDetails } from "./types";

export function formatTtsForTui(details: TtsToolDetails): string {
  const path = displayText(details.path).trim();
  const heading = markdownLinkText(path.length > 0 ? path : "Audio unavailable");
  const metadata = `Format: ${displayText(details.format)} | Voice: ${displayText(details.voiceId)} | Bytes: ${details.byteCount}`;
  return [heading, metadata].join("\n");
}
