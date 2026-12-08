import { displayContent, displayText, markdownLinkText } from "@pi-dstools/deepseek";

import type { AsrToolDetails } from "./types";

export function formatAsrForTui(details: AsrToolDetails): string {
  const filename = displayText(details.filename).trim();
  const heading = markdownLinkText(filename.length > 0 ? filename : "Untitled audio");
  const metadata = `Duration: ${details.durationMs} ms | Request: ${displayText(details.requestId)}`;
  if (details.contentPath !== undefined) {
    return [heading, metadata, markdownLinkText(displayText(details.contentPath))].join("\n");
  }
  const body =
    details.summary.trim().length === 0 ? "Transcript is empty." : displayContent(details.summary);
  return [heading, metadata, body].join("\n");
}
