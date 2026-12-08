import { describe, expect, it } from "vitest";

import { asrDeepSeek } from "../src/client";
import {
  fakeAsrFileSystem,
  fetchOnce,
  jsonResponse,
  makeAsrResponse,
  makeRequest,
  messageOf,
  rejectedError,
} from "./helpers";

const REQUEST = makeRequest();

async function parsesValidResponsesAndRejectsEmbeddedError() {
  const { fs } = fakeAsrFileSystem();
  const response = makeAsrResponse({ text: "今天上海的天气怎么样？", duration_ms: 0 });
  await expect(
    asrDeepSeek(REQUEST, "key", {
      fileSystem: fs,
      fetchImpl: fetchOnce(jsonResponse(response)),
    }),
  ).resolves.toEqual(response);

  const embedded = await rejectedError(
    asrDeepSeek(REQUEST, "key", {
      fileSystem: fs,
      fetchImpl: fetchOnce(jsonResponse({ error: { message: "ASR did not finish in time" } })),
    }),
  );
  expect(embedded).toMatchObject({ kind: "response" });
  expect(messageOf(embedded)).toContain("ASR did not finish in time");
}

async function rejectsInvalidResponses() {
  const valid = makeAsrResponse();
  const invalid: readonly unknown[] = [
    null,
    [],
    { ...valid, text: 42 },
    { ...valid, text: "" },
    { ...valid, text: "   " },
    { ...valid, request_id: 42 },
    { ...valid, duration_ms: "x" },
    { ...valid, duration_ms: 1.5 },
    { ...valid, duration_ms: -1 },
    { ...valid, duration_ms: null },
    { ...valid, error: { message: "failed" } },
  ];
  await Promise.all(
    invalid.map(async (payload) => {
      const error = await rejectedError(
        asrDeepSeek(REQUEST, "key", {
          fileSystem: fakeAsrFileSystem().fs,
          fetchImpl: fetchOnce(jsonResponse(payload)),
        }),
      );
      expect(error).toMatchObject({ kind: "response" });
    }),
  );
}

async function acceptsIgnoredEmbeddedErrorFields() {
  const valid = makeAsrResponse();
  const payloads: readonly unknown[] = [
    { ...valid, error: null },
    { ...valid, error: { message: 42 } },
    { ...valid, extra: "ignored" },
  ];
  await Promise.all(
    payloads.map(async (payload) => {
      await expect(
        asrDeepSeek(REQUEST, "key", {
          fileSystem: fakeAsrFileSystem().fs,
          fetchImpl: fetchOnce(jsonResponse(payload)),
        }),
      ).resolves.toEqual(valid);
    }),
  );
}

describe("ASR response parsing", () => {
  it(
    "parses valid responses and rejects embedded errors",
    parsesValidResponsesAndRejectsEmbeddedError,
  );
  it("rejects invalid and blank responses", rejectsInvalidResponses);
  it("accepts ignored embedded error fields", acceptsIgnoredEmbeddedErrorFields);
});
