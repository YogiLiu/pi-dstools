import {
  displayContent,
  displayText,
  markdownLinkText,
  markdownLinkUrl,
  splitContentLines,
} from "@pi-dstools/deepseek";

import type {
  AuthorityLabel,
  DeepSeekSearchResult,
  QualityLabel,
  SearchResultDetails,
  TuiFormatOptions,
} from "./types";

const SUMMARY_INDENT = "  ";
const MIN_FENCE_LENGTH = 4;

function metadataFallback(value: string | null): string {
  const text = value === null ? "" : displayText(value);
  return text.trim().length > 0 ? text : "unknown";
}

function fenceLength(body: string): number {
  let longest = 0;
  for (const match of body.matchAll(/`+/gu)) {
    longest = Math.max(longest, match[0].length);
  }
  return Math.max(MIN_FENCE_LENGTH, longest + 1);
}

function summaryBlock(summary: string): string[] {
  const body = displayContent(summary);
  const fence = "`".repeat(fenceLength(body));
  const lines = splitContentLines(body).map((line) =>
    line.length === 0 ? "" : `${SUMMARY_INDENT}${line}`,
  );
  return [`${SUMMARY_INDENT}${fence}text`, ...lines, `${SUMMARY_INDENT}${fence}`];
}

function formatRecord(record: SearchResultDetails): string {
  const lines = [
    `# ${record.index}. ${displayText(record.title)}`,
    `- **Site**: ${metadataFallback(record.siteName)} / ${displayText(record.url)}`,
    `- **Date**: ${metadataFallback(record.date)}`,
    `- **Quality**: ${record.quality}`,
    `- **Authority**: ${record.authority}`,
    `- **Summary**:`,
    ...summaryBlock(record.summary),
  ];
  if (record.pageContentPath !== undefined) {
    const lineCount =
      record.pageContentLines === undefined ? "" : ` (${record.pageContentLines} lines)`;
    lines.push(`- **Page Content**: ${displayText(record.pageContentPath)}${lineCount}`);
  }
  return lines.join("\n");
}

export function qualityLabel(score: number): QualityLabel {
  return score >= 1.5 ? "high" : "low";
}

export function authorityLabel(authority: number): AuthorityLabel {
  return authority >= 3 ? "high" : "low";
}

export function formatResultsForModel(records: readonly SearchResultDetails[]): string {
  if (records.length === 0) return "No results found.";

  return records.map((record) => formatRecord(record)).join("\n\n");
}

export function formatResultsForTui(
  records: readonly SearchResultDetails[],
  options: TuiFormatOptions = {},
): string {
  if (records.length === 0) return "No results found.";

  const limit =
    options.maxResults !== undefined && options.maxResults > 0
      ? options.maxResults
      : records.length;
  const visible = records.slice(0, limit);
  const lines = visible.flatMap((record) => [
    `${record.index}. [${markdownLinkText(record.title)}](${markdownLinkUrl(record.url)})`,
    `   ${displayText(metadataFallback(record.siteName))} / ${displayText(metadataFallback(record.date))}`,
    displayText(record.snippet),
    "",
  ]);
  if (lines.at(-1) === "") lines.pop();

  const hidden = records.length - visible.length;
  if (hidden > 0) {
    lines.push("", `... ${hidden} more results (expand to view all)`);
  }
  return lines.join("\n");
}

export function toResultDetails(result: DeepSeekSearchResult, index: number): SearchResultDetails {
  return {
    index: index + 1,
    title: result.title,
    siteName: result.site_name,
    url: result.url,
    date: result.date,
    snippet: result.snippet,
    summary: result.summary,
    quality: qualityLabel(result.rerank_score),
    authority: authorityLabel(result.authority),
  };
}
