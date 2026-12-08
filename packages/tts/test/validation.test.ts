import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { normalizeTtsInput } from "../src/client";
import { MAX_TTS_REQUEST_BYTES } from "../src/constants";
import { hostCast, rejectedSync } from "./helpers";

function appliesDefaults() {
  expect(normalizeTtsInput({ text: "你好" }, "/workspace")).toEqual({
    text: "你好",
    voiceId: "stella",
    format: "wav",
    filterMarkdown: true,
  });
}

function keepsProvidedOptionsAndNormalizesPaths() {
  expect(
    normalizeTtsInput(
      {
        text: "Hello",
        voice_id: "tide",
        format: "pcm",
        filter_markdown: false,
        output_path: "@out/speech.pcm",
      },
      "/workspace",
    ),
  ).toEqual({
    text: "Hello",
    voiceId: "tide",
    format: "pcm",
    filterMarkdown: false,
    outputPath: resolve("/workspace", "out/speech.pcm"),
  });
  expect(normalizeTtsInput({ text: "Hi", output_path: "/tmp/audio.wav" }, "/workspace")).toEqual({
    text: "Hi",
    voiceId: "stella",
    format: "wav",
    filterMarkdown: true,
    outputPath: resolve("/workspace", "/tmp/audio.wav"),
  });
}

function rejectsInvalidText() {
  const cases: readonly unknown[] = [null, [], { text: 42 }, { text: "" }, { text: "   " }];
  for (const input of cases) {
    const error = rejectedSync(() => {
      normalizeTtsInput(input, "/workspace");
    });
    expect(error).toMatchObject({ kind: "validation" });
  }
}

function rejectsUnsupportedOptions() {
  const cases: readonly unknown[] = [
    { text: "Hi", voice_id: "unknown" },
    { text: "Hi", format: "mp3" },
    { text: "Hi", filter_markdown: "yes" },
    { text: "Hi", output_path: "" },
    { text: "Hi", output_path: 42 },
    { text: "Hi", output_path: "   " },
    { text: "Hi", output_path: "bad\u0001name.wav" },
    { text: "Hi", output_path: "@" },
    { text: "Hi", output_path: "/" },
  ];
  for (const input of cases) {
    const error = rejectedSync(() => {
      normalizeTtsInput(input, "/workspace");
    });
    expect(error).toMatchObject({ kind: "validation" });
  }
}

function rejectsOversizedBodies() {
  const text = "x".repeat(MAX_TTS_REQUEST_BYTES + 1);
  const error = rejectedSync(() => {
    normalizeTtsInput({ text }, "/workspace");
  });
  expect(error).toMatchObject({ kind: "validation" });
  expect(hostCast<{ message: string }>(error).message).toContain("byte limit");
  const multibyte = "汉".repeat(MAX_TTS_REQUEST_BYTES);
  const multibyteError = rejectedSync(() => {
    normalizeTtsInput({ text: multibyte }, "/workspace");
  });
  expect(multibyteError).toMatchObject({ kind: "validation" });
}

describe("TTS input validation", () => {
  it("applies API defaults", appliesDefaults);
  it("keeps provided options and normalizes paths", keepsProvidedOptionsAndNormalizesPaths);
  it("rejects invalid text", rejectsInvalidText);
  it("rejects unsupported options and paths", rejectsUnsupportedOptions);
  it("rejects request bodies over 64 KiB", rejectsOversizedBodies);
});
