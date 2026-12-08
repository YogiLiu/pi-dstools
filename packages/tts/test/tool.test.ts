import { describe, expect, it } from "vitest";

import { DS_TTS_OUTPUT_SCHEMA, DS_TTS_PARAMS } from "../src/schemas";
import { createDsTtsTool, isTtsToolDetails, sanitizeDetails } from "../src/tool";
import { makeDetails } from "./helpers";

function validatesToolDetails() {
  expect(isTtsToolDetails(makeDetails())).toBe(true);
  const invalid: readonly unknown[] = [
    null,
    [],
    {},
    { ...makeDetails(), text: 42 },
    { ...makeDetails(), path: 42 },
    { ...makeDetails(), format: 42 },
    { ...makeDetails(), voiceId: 42 },
    { ...makeDetails(), byteCount: "3" },
  ];
  for (const value of invalid) expect(isTtsToolDetails(value)).toBe(false);
}

function sanitizesMissingDetails() {
  expect(sanitizeDetails(makeDetails()).path).toBe("/workspace/speech.wav");
  expect(sanitizeDetails()).toEqual({
    text: "",
    path: "",
    format: "wav",
    voiceId: "stella",
    byteCount: 0,
    error: "No TTS details available.",
  });
}

function declaresToolMetadata() {
  const tool = createDsTtsTool();
  expect(tool.name).toBe("ds_tts");
  expect(tool.label).toBe("DeepSeek TTS");
  expect(tool.description).toContain("audio cannot be returned inline");
  expect(tool.promptSnippet).toBe("Convert text to speech with DeepSeek TTS");
  expect(tool.promptGuidelines).toHaveLength(3);
  expect(tool.defaultActive).toBe(true);
  expect(tool.parameters).toBe(DS_TTS_PARAMS);
  expect(tool.outputSchema).toBe(DS_TTS_OUTPUT_SCHEMA);
}

describe("TTS tool definition", () => {
  it("validates tool details", validatesToolDetails);
  it("sanitizes missing details", sanitizesMissingDetails);
  it("declares tool metadata", declaresToolMetadata);
});
