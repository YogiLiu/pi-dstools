import { Markdown, setCapabilityOverrides, Text } from "@earendil-works/pi-tui";
import { describe, expect, it } from "vitest";

import { formatTtsForTui } from "../src/format";
import { createErrorDetails } from "../src/output";
import { createDsTtsTool } from "../src/tool";
import {
  EMPTY_TTS_RESPONSE,
  hostCast,
  makeDetails,
  makeTtsResponse,
  plainTheme,
  renderCall,
  renderResult,
  renderText,
} from "./helpers";

function formatsDetailsForTui() {
  expect(
    formatTtsForTui(
      makeDetails({
        path: "/tmp/a [bold] \\ speech.wav",
        format: "pcm",
        voiceId: "tide",
        byteCount: 10,
      }),
    ),
  ).toBe(["/tmp/a \\[bold\\] \\\\ speech.wav", "Format: pcm | Voice: tide | Bytes: 10"].join("\n"));
  expect(formatTtsForTui(makeDetails({ path: "" }))).toContain("Audio unavailable");
  expect(formatTtsForTui(makeDetails({ path: "a\u0001b.wav" }))).toContain("a b.wav");
}

function rendersCallComponent() {
  const tool = createDsTtsTool();
  const component = renderCall(tool, { text: "Hello" }, plainTheme());
  expect(component).toBeInstanceOf(Text);
  expect(renderText(component)).toContain('ds_tts "Hello"');

  const longText = "x".repeat(100);
  const truncated = renderCall(tool, { text: longText }, plainTheme());
  expect(renderText(truncated)).toContain(`"${longText.slice(0, 77)}..."`);

  const malformed = renderCall(tool, hostCast({ text: 42 }), plainTheme());
  expect(renderText(malformed)).toContain('ds_tts ""');
}

function rendersFinalMarkdownStates() {
  setCapabilityOverrides({ hyperlinks: false });
  const tool = createDsTtsTool();
  const fileResult = {
    content: [{ type: "text", text: "ignored" }],
    details: makeDetails({ path: "/tmp/speech.wav" }),
    structuredContent: makeTtsResponse(),
  };
  const component = renderResult(
    tool,
    fileResult,
    { expanded: false, isPartial: false },
    plainTheme(),
  );
  expect(component).toBeInstanceOf(Markdown);
  expect(renderText(component)).toContain("/tmp/speech.wav");
  expect(renderText(component)).toContain("Format: wav");
  expect(renderText(component)).not.toContain("ignored");

  const errorResult = {
    content: [],
    details: createErrorDetails("Hi", "boom"),
    structuredContent: EMPTY_TTS_RESPONSE,
  };
  const errorComponent = renderResult(
    tool,
    errorResult,
    { expanded: false, isPartial: false },
    plainTheme(),
  );
  expect(errorComponent).toBeInstanceOf(Text);
  expect(renderText(errorComponent)).toContain("Error: boom");

  const malformedResult = {
    content: [],
    details: { path: 42 },
    structuredContent: EMPTY_TTS_RESPONSE,
  };
  const malformedComponent = renderResult(
    tool,
    malformedResult,
    { expanded: false, isPartial: false },
    plainTheme(),
  );
  expect(malformedComponent).toBeInstanceOf(Text);
  expect(renderText(malformedComponent)).toContain("No TTS details available.");
}

function rendersPartialStates() {
  const tool = createDsTtsTool();
  const retryResult = {
    content: [],
    details: makeDetails({ retry: { attempt: 1, maxRetries: 2, status: 503 } }),
    structuredContent: EMPTY_TTS_RESPONSE,
  };
  expect(renderText(renderResult(tool, retryResult, { isPartial: true }, plainTheme()))).toContain(
    "Retrying (1/2) after HTTP 503...",
  );
  const pendingResult = {
    content: [],
    details: makeDetails(),
    structuredContent: EMPTY_TTS_RESPONSE,
  };
  expect(
    renderText(renderResult(tool, pendingResult, { isPartial: true }, plainTheme())),
  ).toContain("Synthesizing...");
  const malformedResult = {
    content: [],
    details: { path: 42 },
    structuredContent: EMPTY_TTS_RESPONSE,
  };
  expect(
    renderText(renderResult(tool, malformedResult, { isPartial: true }, plainTheme())),
  ).toContain("Synthesizing...");
}

describe("TTS TUI rendering", () => {
  it("formats details for the TUI", formatsDetailsForTui);
  it("renders the call component", rendersCallComponent);
  it("renders final markdown states", rendersFinalMarkdownStates);
  it("renders partial states", rendersPartialStates);
});
