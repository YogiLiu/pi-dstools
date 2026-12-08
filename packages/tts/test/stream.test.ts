import type { HttpResponse } from "@pi-dstools/deepseek";
import { describe, expect, it } from "vitest";

import { ttsDeepSeek } from "../src/client";
import {
  abortingStream,
  audioResponse,
  fakeTtsFileSystem,
  fetchOnce,
  hostCast,
  httpFailure,
  makeRequest,
  messageOf,
  rejectedError,
} from "./helpers";

async function rejectsNonAudioContentTypes() {
  const cases: readonly HttpResponse[] = [
    audioResponse({ contentType: "text/plain" }),
    audioResponse({ contentType: "" }),
    audioResponse({ contentType: "audio/pcm" }),
    hostCast<HttpResponse>({ ...audioResponse(), headers: undefined }),
  ];
  await Promise.all(
    cases.map(async (response) => {
      const fake = fakeTtsFileSystem();
      const error = await rejectedError(
        ttsDeepSeek(makeRequest(), "key", {
          fileSystem: fake.fs,
          fetchImpl: fetchOnce(response),
        }),
      );
      expect(error).toMatchObject({ kind: "response" });
      expect(messageOf(error)).toContain("invalid audio response");
      expect(fake.discard).toHaveBeenCalledTimes(1);
      expect(fake.finish).not.toHaveBeenCalled();
    }),
  );
}

async function surfacesEmbeddedJsonErrors() {
  const cases: readonly { readonly body: string; readonly expected: string }[] = [
    {
      body: '{"error":{"message":"Content Exists Risk"}}',
      expected: "DeepSeek TTS API: Content Exists Risk",
    },
    { body: '{"error":{"message":"  blocked  "}}', expected: "DeepSeek TTS API: blocked" },
    {
      body: '{"error":{}}',
      expected: "DeepSeek TTS API: the service returned an error instead of audio",
    },
    {
      body: '{"error":"oops"}',
      expected: "DeepSeek TTS API: the service returned an error instead of audio",
    },
    {
      body: '{"error":{"message":42}}',
      expected: "DeepSeek TTS API: the service returned an error instead of audio",
    },
    {
      body: "[]",
      expected: "DeepSeek TTS API: the service returned an error instead of audio",
    },
    {
      body: "not json",
      expected: "DeepSeek TTS API: the service returned an error instead of audio",
    },
  ];
  await Promise.all(
    cases.map(async ({ body, expected }) => {
      const fake = fakeTtsFileSystem();
      const error = await rejectedError(
        ttsDeepSeek(makeRequest(), "key", {
          fileSystem: fake.fs,
          fetchImpl: fetchOnce(audioResponse({ contentType: "application/json", textBody: body })),
        }),
      );
      expect(error).toMatchObject({ kind: "response" });
      expect(messageOf(error)).toBe(expected);
      expect(fake.discard).toHaveBeenCalledTimes(1);
    }),
  );
}

async function handlesUnreadableJsonErrorBodies() {
  const response = hostCast<HttpResponse>({
    ...audioResponse({ contentType: "application/json; charset=utf-8" }),
    text: () => Promise.reject(new Error("unreadable")),
  });
  const fake = fakeTtsFileSystem();
  const error = await rejectedError(
    ttsDeepSeek(makeRequest(), "key", { fileSystem: fake.fs, fetchImpl: fetchOnce(response) }),
  );
  expect(messageOf(error)).toBe("DeepSeek TTS API: the service returned an error instead of audio");
  expect(fake.discard).toHaveBeenCalledTimes(1);
}

async function rejectsMissingBodies() {
  const responses: readonly HttpResponse[] = [
    audioResponse({ body: null }),
    hostCast<HttpResponse>({ ...audioResponse(), body: undefined }),
  ];
  await Promise.all(
    responses.map(async (response) => {
      const fake = fakeTtsFileSystem();
      const error = await rejectedError(
        ttsDeepSeek(makeRequest(), "key", { fileSystem: fake.fs, fetchImpl: fetchOnce(response) }),
      );
      expect(error).toMatchObject({ kind: "response" });
      expect(messageOf(error)).toContain("invalid audio response");
      expect(fake.discard).toHaveBeenCalledTimes(1);
    }),
  );
}

async function rejectsEmptyAudioStreams() {
  const emptyCases: readonly (readonly Uint8Array[])[] = [[], [Uint8Array.of()]];
  await Promise.all(
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- Uint8Array is a mutable Node host type
    emptyCases.map(async (chunks) => {
      const fake = fakeTtsFileSystem();
      const error = await rejectedError(
        ttsDeepSeek(makeRequest(), "key", {
          fileSystem: fake.fs,
          fetchImpl: fetchOnce(audioResponse({ chunks })),
        }),
      );
      expect(error).toMatchObject({ kind: "response" });
      expect(messageOf(error)).toContain("empty audio stream");
      expect(fake.discard).toHaveBeenCalledTimes(1);
    }),
  );
}

async function skipsEmptyChunksButCountsRealBytes() {
  const fake = fakeTtsFileSystem();
  const response = await ttsDeepSeek(makeRequest(), "key", {
    fileSystem: fake.fs,
    fetchImpl: fetchOnce(
      audioResponse({ chunks: [Uint8Array.of(), Uint8Array.of(1, 2), Uint8Array.of()] }),
    ),
  });
  expect(response.byteCount).toBe(2);
  expect(fake.write).toHaveBeenCalledTimes(1);
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- Uint8Array is a mutable Node host type
  expect(fake.chunks.map((chunk) => Array.from(chunk))).toEqual([[1, 2]]);
}

async function acceptsParameterizedContentTypes() {
  const fake = fakeTtsFileSystem();
  const response = await ttsDeepSeek(makeRequest(), "key", {
    fileSystem: fake.fs,
    fetchImpl: fetchOnce(audioResponse({ contentType: "AUDIO/WAV; charset=binary" })),
  });
  expect(response.byteCount).toBe(3);
}

async function mapsStreamAndWriteFailures() {
  const broken = fakeTtsFileSystem();
  const networkError = await rejectedError(
    ttsDeepSeek(makeRequest(), "key", {
      fileSystem: broken.fs,
      fetchImpl: fetchOnce(audioResponse({ chunks: [Uint8Array.of(1)], failAfter: 1 })),
    }),
  );
  expect(networkError).toMatchObject({ kind: "network" });
  expect(messageOf(networkError)).toContain("stream broke");
  expect(broken.discard).toHaveBeenCalledTimes(1);

  const aborted = fakeTtsFileSystem();
  const abortError = await rejectedError(
    ttsDeepSeek(makeRequest(), "key", {
      fileSystem: aborted.fs,
      fetchImpl: fetchOnce(audioResponse({ body: abortingStream() })),
    }),
  );
  expect(abortError).toMatchObject({ kind: "aborted" });
  expect(messageOf(abortError)).toBe("DeepSeek tts was cancelled.");
  expect(aborted.discard).toHaveBeenCalledTimes(1);

  const unwritable = fakeTtsFileSystem({ failWrite: true });
  const writeError = await rejectedError(
    ttsDeepSeek(makeRequest(), "key", {
      fileSystem: unwritable.fs,
      fetchImpl: fetchOnce(audioResponse()),
    }),
  );
  expect(writeError).toMatchObject({ kind: "filesystem" });
  expect(messageOf(writeError)).toContain("Failed to write TTS audio");
  expect(unwritable.discard).toHaveBeenCalledTimes(1);

  const failedCleanup = fakeTtsFileSystem({ failWrite: true, failDiscard: true });
  const cleanupError = await rejectedError(
    ttsDeepSeek(makeRequest(), "key", {
      fileSystem: failedCleanup.fs,
      fetchImpl: fetchOnce(audioResponse()),
    }),
  );
  expect(cleanupError).toMatchObject({ kind: "filesystem" });
  expect(messageOf(cleanupError)).toContain("Failed to write TTS audio");
}

async function mapsHttpFailures() {
  const fake = fakeTtsFileSystem();
  const error = await rejectedError(
    ttsDeepSeek(makeRequest(), "key", {
      fileSystem: fake.fs,
      fetchImpl: fetchOnce(httpFailure({ status: 400, body: "bad request" })),
    }),
  );
  expect(error).toMatchObject({ kind: "http", status: 400 });
  expect(messageOf(error)).toContain("bad request");
  expect(fake.discard).toHaveBeenCalledTimes(1);
}

describe("TTS audio stream handling", () => {
  it("rejects non-audio content types", rejectsNonAudioContentTypes);
  it("surfaces embedded JSON errors", surfacesEmbeddedJsonErrors);
  it("handles unreadable JSON error bodies", handlesUnreadableJsonErrorBodies);
  it("rejects missing bodies", rejectsMissingBodies);
  it("rejects empty audio streams", rejectsEmptyAudioStreams);
  it("skips empty chunks but counts real bytes", skipsEmptyChunksButCountsRealBytes);
  it("accepts parameterized content types", acceptsParameterizedContentTypes);
  it("maps stream and write failures", mapsStreamAndWriteFailures);
  it("maps HTTP failures", mapsHttpFailures);
});
