import { describe, expect, it } from "vitest";
import { Check } from "typebox/value";

import { EMPTY_STRUCTURED_CONTENT, createErrorDetails, prepareTtsOutput } from "../src/output";
import { DS_TTS_OUTPUT_SCHEMA } from "../src/schemas";
import { makeRequest, makeTtsResponse } from "./helpers";

function formatsModelFacingOutput() {
  const response = makeTtsResponse();
  const prepared = prepareTtsOutput(makeRequest(), response);
  expect(prepared.contentText).toContain("Audio: /workspace/speech.wav");
  expect(prepared.contentText).toContain("Format: wav");
  expect(prepared.contentText).toContain("Voice: stella");
  expect(prepared.contentText).toContain("Bytes: 3");
  expect(prepared.contentText).toContain("Text Characters: 20");
  expect(prepared.contentText).toContain("do not read it as text");
  expect(prepared.details).toEqual({
    text: "Hello from DeepSeek.",
    path: "/workspace/speech.wav",
    format: "wav",
    voiceId: "stella",
    byteCount: 3,
  });
  expect(prepared.structuredContent).toBe(response);
  expect(Check(DS_TTS_OUTPUT_SCHEMA, prepared.structuredContent)).toBe(true);
}

function sanitizesDisplayedPaths() {
  const prepared = prepareTtsOutput(makeRequest(), makeTtsResponse({ path: "/tmp/a\u0001b.wav" }));
  expect(prepared.contentText).toContain("Audio: /tmp/a b.wav");
}

function providesASchemaValidEmptyPlaceholder() {
  expect(EMPTY_STRUCTURED_CONTENT).toEqual({
    path: "",
    filename: "",
    format: "wav",
    voiceId: "stella",
    byteCount: 0,
    textLength: 0,
  });
  expect(Check(DS_TTS_OUTPUT_SCHEMA, EMPTY_STRUCTURED_CONTENT)).toBe(true);
}

function createsErrorDetails() {
  expect(createErrorDetails("Hello", "boom")).toEqual({
    text: "Hello",
    path: "",
    format: "wav",
    voiceId: "stella",
    byteCount: 0,
    error: "boom",
  });
}

describe("TTS output preparation", () => {
  it("formats model-facing output", formatsModelFacingOutput);
  it("sanitizes displayed paths", sanitizesDisplayedPaths);
  it("provides a schema-valid empty placeholder", providesASchemaValidEmptyPlaceholder);
  it("creates error details", createsErrorDetails);
});
