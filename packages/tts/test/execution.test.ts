import { join } from "node:path";

import { DEEPSEEK_PROVIDER_ID, type DeepSeekFetch } from "@pi-dstools/deepseek";
import { describe, expect, it, vi } from "vitest";

import { ttsDeepSeek } from "../src/client";
import { EMPTY_STRUCTURED_CONTENT, prepareTtsOutput } from "../src/output";
import { createDsTtsTool } from "../src/tool";
import type { TtsClientOptions } from "../src/types";
import {
  EMPTY_TTS_RESPONSE,
  audioResponse,
  detailsOf,
  fakeTtsFileSystem,
  firstText,
  hostCast,
  instantSleep,
  makeContext,
  makeDeps,
  makePrepared,
  makeRegistry,
  makeTtsContext,
  makeTtsResponse,
} from "./helpers";

async function usesDefaultRuntimeForSuccessfulCall() {
  const fake = fakeTtsFileSystem();
  const globalFetch = vi.fn<DeepSeekFetch>(() => Promise.resolve(audioResponse()));
  vi.stubGlobal("fetch", globalFetch);
  try {
    const { registry } = makeRegistry();
    const tool = createDsTtsTool(
      makeDeps({
        clientOptions: {
          fileSystem: fake.fs,
          tmpdir: () => "/tmp",
          uuid: () => "uuid",
        },
      }),
    );
    const result = await tool.execute(
      "call-default",
      { text: "Hello" },
      undefined,
      undefined,
      makeTtsContext(registry, process.cwd()),
    );
    expect(result.isError).not.toBe(true);
    const expectedPath = join("/tmp", "pi-dstools", "tts", "uuid", "speech.wav");
    expect(firstText(result)).toContain(`Audio: ${expectedPath}`);
    expect(result.structuredContent).toEqual(
      makeTtsResponse({
        path: expectedPath,
        textLength: 5,
      }),
    );
    expect(globalFetch).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
}

async function reportsUnavailableNonOfficialEndpoint() {
  const fetchMock = vi.fn<typeof ttsDeepSeek>(() => Promise.resolve(makeTtsResponse()));
  const tool = createDsTtsTool(makeDeps({ fetch: fetchMock }));
  const { registry, getProvider, getProviderAuth } = makeRegistry({
    providerBaseUrl: "https://proxy.example.com/v1",
  });
  const result = await tool.execute(
    "call-endpoint",
    { text: "Hello" },
    undefined,
    undefined,
    makeContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(result.structuredContent).toEqual(EMPTY_TTS_RESPONSE);
  expect(firstText(result)).toContain("installed but unavailable");
  expect(firstText(result)).toContain("https://proxy.example.com");
  expect(detailsOf(result).error).toContain("Pi connects to DeepSeek");
  expect(getProvider).toHaveBeenCalledWith(DEEPSEEK_PROVIDER_ID);
  expect(getProviderAuth).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
}

async function runsWithoutAProviderObject() {
  const response = makeTtsResponse();
  const fetchMock = vi.fn<typeof ttsDeepSeek>(() => Promise.resolve(response));
  const prepareMock = vi.fn<typeof prepareTtsOutput>(() => makePrepared(response));
  const tool = createDsTtsTool(makeDeps({ fetch: fetchMock, prepare: prepareMock }));
  const { registry } = makeRegistry({ providerMissing: true });
  const result = await tool.execute(
    "call-no-provider",
    { text: "Hello" },
    undefined,
    undefined,
    makeContext(registry),
  );
  expect(result.isError).not.toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(1);
}

async function forwardsSignalsAndClientOptions() {
  const response = makeTtsResponse();
  const fetchMock = vi.fn<typeof ttsDeepSeek>(() => Promise.resolve(response));
  const prepareMock = vi.fn<typeof prepareTtsOutput>(() => makePrepared(response));
  const { fs } = fakeTtsFileSystem();
  const controller = new AbortController();
  const clientOptions: TtsClientOptions = {
    sleep: instantSleep(),
    fileSystem: fs,
    tmpdir: () => "/tmp",
    uuid: () => "uuid",
  };
  const tool = createDsTtsTool(makeDeps({ fetch: fetchMock, prepare: prepareMock, clientOptions }));
  const { registry } = makeRegistry();
  const result = await tool.execute(
    "call-options",
    { text: "Hello", voice_id: "tide" },
    controller.signal,
    undefined,
    makeContext(registry),
  );
  expect(result.isError).not.toBe(true);
  expect(fetchMock).toHaveBeenCalledWith(
    expect.objectContaining({ voiceId: "tide", format: "wav" }),
    "resolved-key",
    expect.objectContaining({ signal: controller.signal, fileSystem: fs }),
  );
  const options = fetchMock.mock.calls[0]?.[2];
  expect(typeof options?.sleep).toBe("function");
  expect(typeof options?.onRetry).toBe("function");
  expect(prepareMock).toHaveBeenCalledWith(expect.objectContaining({ voiceId: "tide" }), response);
  expect(firstText(result)).toBe("formatted TTS result");
}

async function mapsFailuresToErrorResults() {
  const fetchMock = vi.fn<typeof ttsDeepSeek>(() => Promise.reject(new Error("boom")));
  const tool = createDsTtsTool(makeDeps({ fetch: fetchMock }));
  const { registry } = makeRegistry();
  const result = await tool.execute(
    "call-failure",
    { text: "Hello" },
    undefined,
    undefined,
    makeContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(firstText(result)).toBe("boom");
  expect(detailsOf(result).error).toBe("boom");
  expect(result.structuredContent).toEqual(EMPTY_TTS_RESPONSE);
}

async function reportsUnresolvedCredentials() {
  const fetchMock = vi.fn<typeof ttsDeepSeek>(() => Promise.resolve(makeTtsResponse()));
  const tool = createDsTtsTool(makeDeps({ fetch: fetchMock }));
  const { registry } = makeRegistry({ auth: "unresolved" });
  const result = await tool.execute(
    "call-auth",
    { text: "Hello" },
    undefined,
    undefined,
    makeContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(firstText(result)).toContain("did not resolve credentials");
  expect(fetchMock).not.toHaveBeenCalled();
}

async function handlesMalformedParams() {
  const tool = createDsTtsTool();
  const { registry } = makeRegistry();
  const result = await tool.execute(
    "call-malformed",
    hostCast({ text: 42 }),
    undefined,
    undefined,
    makeContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(detailsOf(result).text).toBe("");
  expect(result.structuredContent).toEqual(EMPTY_STRUCTURED_CONTENT);
}

describe("TTS tool execution", () => {
  it("uses the default runtime for a successful call", usesDefaultRuntimeForSuccessfulCall);
  it("reports an unavailable non-official endpoint", reportsUnavailableNonOfficialEndpoint);
  it("runs without a provider object", runsWithoutAProviderObject);
  it("forwards signals and client options", forwardsSignalsAndClientOptions);
  it("maps failures to error results", mapsFailuresToErrorResults);
  it("reports unresolved credentials", reportsUnresolvedCredentials);
  it("handles malformed params", handlesMalformedParams);
});
