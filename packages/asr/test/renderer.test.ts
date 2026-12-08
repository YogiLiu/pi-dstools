import { join } from "node:path";

import { markdownLinkText } from "@pi-dstools/deepseek";
import { Markdown, setCapabilityOverrides, Text } from "@earendil-works/pi-tui";
import { describe, expect, it } from "vitest";

import { formatAsrForTui } from "../src/format";
import { EMPTY_STRUCTURED_CONTENT, createErrorDetails } from "../src/output";
import { createDsAsrTool } from "../src/tool";
import {
  hostCast,
  makeAsrResponse,
  makeDetails,
  plainTheme,
  renderCall,
  renderResult,
  renderText,
} from "./helpers";

const CONTENT_PATH = join("/tmp", "pi-dstools", "asr", "uuid", "transcript.md");

function formatsFilenameMetadataPathsAndContent() {
  const details = makeDetails({
    filename: "A [bold] \\ speech.wav",
    requestId: "asr-2",
    durationMs: 0,
    contentPath: CONTENT_PATH,
    summary: "ignored",
  });
  expect(formatAsrForTui(details)).toBe(
    [
      "A \\[bold\\] \\\\ speech.wav",
      "Duration: 0 ms | Request: asr-2",
      markdownLinkText(CONTENT_PATH),
    ].join("\n"),
  );
  expect(
    formatAsrForTui(makeDetails({ filename: "", requestId: "", durationMs: 0, summary: "" })),
  ).toBe(["Untitled audio", "Duration: 0 ms | Request: ", "Transcript is empty."].join("\n"));
  const sanitized = formatAsrForTui(
    makeDetails({ filename: "T\u0001itle", summary: "S\u0003ummary" }),
  );
  expect(sanitized).toContain("T itle");
  expect(sanitized).toContain("S ummary");
}

function rendersCallComponent() {
  const tool = createDsAsrTool();
  const component = renderCall(tool, { path: "/workspace/speech.wav" }, plainTheme());
  expect(component).toBeInstanceOf(Text);
  expect(renderText(component)).toContain('ds_asr "/workspace/speech.wav"');

  const longPath = `/workspace/${"x".repeat(100)}.wav`;
  const truncated = renderCall(tool, { path: longPath }, plainTheme());
  expect(renderText(truncated)).toContain(`"${longPath.slice(0, 77)}..."`);

  const malformed = renderCall(tool, hostCast({ path: 42 }), plainTheme());
  expect(renderText(malformed)).toContain('ds_asr ""');
}

function rendersFinalMarkdownStates() {
  setCapabilityOverrides({ hyperlinks: false });
  const tool = createDsAsrTool();
  const fileResult = {
    content: [{ type: "text", text: "ignored" }],
    details: makeDetails({ contentPath: CONTENT_PATH, summary: "ignored" }),
    structuredContent: makeAsrResponse(),
  };
  const fileComponent = renderResult(
    tool,
    fileResult,
    { expanded: false, isPartial: false },
    plainTheme(),
  );
  expect(fileComponent).toBeInstanceOf(Markdown);
  expect(renderText(fileComponent)).toContain("speech.wav");
  expect(renderText(fileComponent)).toContain(CONTENT_PATH);
  expect(renderText(fileComponent)).not.toContain("ignored");

  const inlineResult = {
    content: [{ type: "text", text: "ignored" }],
    details: makeDetails({ summary: "Hello" }),
    structuredContent: makeAsrResponse(),
  };
  const inlineComponent = renderResult(
    tool,
    inlineResult,
    { expanded: true, isPartial: false },
    plainTheme(),
  );
  expect(inlineComponent).toBeInstanceOf(Markdown);
  expect(renderText(inlineComponent)).toContain("Hello");
}

function rendersErrorAndMalformedDetails() {
  const tool = createDsAsrTool();
  const error = renderResult(
    tool,
    {
      content: [],
      details: createErrorDetails("bad.wav", "failed"),
      structuredContent: EMPTY_STRUCTURED_CONTENT,
      isError: true,
    },
    { expanded: false, isPartial: false },
    plainTheme(),
  );
  expect(error).toBeInstanceOf(Text);
  expect(renderText(error)).toContain("Error: failed");

  const malformed = renderResult(
    tool,
    {
      content: [],
      details: hostCast({ unexpected: true }),
      structuredContent: makeAsrResponse(),
    },
    { expanded: false, isPartial: false },
    plainTheme(),
  );
  expect(malformed).toBeInstanceOf(Text);
  expect(renderText(malformed)).toContain("Error: No ASR details available.");
}

function rendersPartialStates() {
  const tool = createDsAsrTool();
  const retry = renderResult(
    tool,
    {
      content: [],
      details: makeDetails({ summary: "", retry: { attempt: 1, maxRetries: 2, status: 429 } }),
      structuredContent: EMPTY_STRUCTURED_CONTENT,
    },
    { expanded: false, isPartial: true },
    plainTheme(),
  );
  expect(renderText(retry)).toContain("Retrying (1/2) after HTTP 429...");

  const partial = renderResult(
    tool,
    { content: [], details: makeDetails(), structuredContent: EMPTY_STRUCTURED_CONTENT },
    { expanded: false, isPartial: true },
    plainTheme(),
  );
  expect(renderText(partial)).toContain("Transcribing...");

  const malformed = renderResult(
    tool,
    {
      content: [],
      details: hostCast({ unexpected: true }),
      structuredContent: EMPTY_STRUCTURED_CONTENT,
    },
    { expanded: false, isPartial: true },
    plainTheme(),
  );
  expect(renderText(malformed)).toContain("Transcribing...");
}

describe("ds_asr pi-tui renderers", () => {
  it("formats filenames, metadata, paths, and content", formatsFilenameMetadataPathsAndContent);
  it("renders calls", rendersCallComponent);
  it("renders final Markdown states", rendersFinalMarkdownStates);
  it("renders error and malformed details", rendersErrorAndMalformedDetails);
  it("renders partial states", rendersPartialStates);
});
