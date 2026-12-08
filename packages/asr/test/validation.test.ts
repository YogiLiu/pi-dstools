import { parse, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { normalizeAsrInput } from "../src/client";

const CWD = "/workspace";

function acceptsRelativeAbsoluteAndAtPrefixedPaths() {
  const relative = resolve(CWD, "audio/speech.wav");
  expect(normalizeAsrInput({ path: "audio/speech.wav" }, CWD)).toEqual({
    path: relative,
    filename: "speech.wav",
  });
  expect(normalizeAsrInput({ path: "@audio/speech.wav" }, CWD)).toEqual({
    path: relative,
    filename: "speech.wav",
  });
  const absolute = resolve(CWD, "speech.ogg");
  expect(normalizeAsrInput({ path: absolute }, CWD)).toEqual({
    path: absolute,
    filename: "speech.ogg",
  });
}

function rejectsMalformedPathsAndRootPaths() {
  const invalid: readonly unknown[] = [
    null,
    [],
    { path: 42 },
    { path: "" },
    { path: "   " },
    { path: "@  " },
    { path: "@" },
    { path: "a\u0001b" },
    { path: parse(CWD).root },
  ];
  for (const input of invalid) {
    expect(() => normalizeAsrInput(input, CWD)).toThrow(/path/u);
  }
  expect(() => normalizeAsrInput({ path: "" }, CWD)).toThrow("path must be a non-empty string.");
  expect(() => normalizeAsrInput({ path: "a\u0001b" }, CWD)).toThrow("control characters");
  expect(() => normalizeAsrInput({ path: parse(CWD).root }, CWD)).toThrow("file name");
}

describe("ASR input normalization", () => {
  it("accepts relative, absolute, and @-prefixed paths", acceptsRelativeAbsoluteAndAtPrefixedPaths);
  it("rejects malformed paths and root paths", rejectsMalformedPathsAndRootPaths);
});
