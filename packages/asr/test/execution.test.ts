import {
  DEEPSEEK_PROVIDER_ID,
  type ContentOptions,
  type DeepSeekFetch,
} from "@pi-dstools/deepseek";
import { describe, expect, it, vi } from "vitest";

import { asrDeepSeek } from "../src/client";
import { EMPTY_STRUCTURED_CONTENT, prepareAsrOutput } from "../src/output";
import { createDsAsrTool } from "../src/tool";
import type { AsrClientOptions } from "../src/types";
import {
  detailsOf,
  fakeAsrFileSystem,
  firstText,
  hostCast,
  instantSleep,
  jsonResponse,
  makeAsrContext,
  makeAsrResponse,
  makeContext,
  makeDeps,
  makePrepared,
  makeRegistry,
  throwNonError,
} from "./helpers";

const EMPTY = EMPTY_STRUCTURED_CONTENT;

async function usesDefaultRuntimeForSuccessfulCall() {
  const response = makeAsrResponse();
  const globalFetch = vi.fn<DeepSeekFetch>(() => Promise.resolve(jsonResponse(response)));
  vi.stubGlobal("fetch", globalFetch);
  try {
    const { registry } = makeRegistry();
    const result = await createDsAsrTool().execute(
      "call-default",
      { path: "README.md" },
      undefined,
      undefined,
      makeAsrContext(registry, process.cwd()),
    );
    expect(result.isError).not.toBe(true);
    expect(firstText(result)).toContain("Hello");
    expect(result.structuredContent).toEqual(response);
    expect(globalFetch).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
}

async function reportsUnavailableNonOfficialEndpoint() {
  const fetchMock = vi.fn<typeof asrDeepSeek>(() => Promise.resolve(makeAsrResponse()));
  const tool = createDsAsrTool(makeDeps({ fetch: fetchMock }));
  const { registry, getProvider, getProviderAuth } = makeRegistry({
    providerBaseUrl: "https://proxy.example.com/v1",
  });
  const result = await tool.execute(
    "call-endpoint",
    { path: "speech.wav" },
    undefined,
    undefined,
    makeContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(result.structuredContent).toEqual(EMPTY);
  expect(firstText(result)).toContain("installed but unavailable");
  expect(firstText(result)).toContain("https://proxy.example.com");
  expect(detailsOf(result).error).toContain("Pi connects to DeepSeek");
  expect(getProvider).toHaveBeenCalledWith(DEEPSEEK_PROVIDER_ID);
  expect(getProviderAuth).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
}

async function runsWithoutAProviderObject() {
  const response = makeAsrResponse();
  const fetchMock = vi.fn<typeof asrDeepSeek>(() => Promise.resolve(response));
  const prepareMock = vi.fn<typeof prepareAsrOutput>(() => Promise.resolve(makePrepared(response)));
  const tool = createDsAsrTool(makeDeps({ fetch: fetchMock, prepare: prepareMock }));
  const { registry } = makeRegistry({ providerMissing: true });
  const result = await tool.execute(
    "call-no-provider",
    { path: "speech.wav" },
    undefined,
    undefined,
    makeAsrContext(registry),
  );
  expect(result.isError).not.toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(1);
}

async function forwardsSignalsPrepareOptionsAndClientOptions() {
  const response = makeAsrResponse();
  const fetchMock = vi.fn<typeof asrDeepSeek>(() => Promise.resolve(response));
  const prepareMock = vi.fn<typeof prepareAsrOutput>(() => Promise.resolve(makePrepared(response)));
  const prepareOptions: ContentOptions = { uuid: () => "custom-uuid" };
  const { fs } = fakeAsrFileSystem();
  const clientOptions: AsrClientOptions = { sleep: instantSleep(), fileSystem: fs };
  const tool = createDsAsrTool(
    makeDeps({ fetch: fetchMock, prepare: prepareMock, prepareOptions, clientOptions }),
  );
  const { registry } = makeRegistry();
  const controller = new AbortController();

  await tool.execute(
    "call-signal",
    { path: "speech.wav" },
    controller.signal,
    undefined,
    makeAsrContext(registry),
  );
  const firstOptions = hostCast<AsrClientOptions>(fetchMock.mock.calls.at(-1)?.[2]);
  expect(firstOptions.signal).toBe(controller.signal);
  expect(firstOptions.sleep).toBe(clientOptions.sleep);
  expect(firstOptions.fileSystem).toBe(clientOptions.fileSystem);
  expect(firstOptions.onRetry).toBeTypeOf("function");
  expect(prepareMock).toHaveBeenLastCalledWith(expect.any(Object), response, prepareOptions);

  await tool.execute(
    "call-context-signal",
    { path: "speech.wav" },
    undefined,
    undefined,
    makeContext(registry, controller.signal),
  );
  const contextOptions = hostCast<AsrClientOptions>(fetchMock.mock.calls.at(-1)?.[2]);
  expect(contextOptions.signal).toBe(controller.signal);
}

async function normalizesInvalidParamsAndNonErrorFailures() {
  const failure = { toString: () => "provider unavailable" };
  const fetchMock = vi.fn<typeof asrDeepSeek>(() => {
    throwNonError(failure);
  });
  const tool = createDsAsrTool(makeDeps({ fetch: fetchMock }));
  const { registry } = makeRegistry();

  const invalid = await tool.execute(
    "call-invalid",
    hostCast({ path: 42 }),
    undefined,
    undefined,
    makeAsrContext(registry),
  );
  expect(invalid.isError).toBe(true);
  expect(firstText(invalid)).toContain("path must be a string");
  expect(detailsOf(invalid).path).toBe("");
  expect(invalid.structuredContent).toEqual(EMPTY);
  expect(fetchMock).not.toHaveBeenCalled();

  const failed = await tool.execute(
    "call-failed",
    { path: "speech.wav" },
    undefined,
    undefined,
    makeAsrContext(registry),
  );
  expect(failed.isError).toBe(true);
  expect(firstText(failed)).toBe("provider unavailable");
  expect(detailsOf(failed).error).toBe("provider unavailable");
  expect(failed.structuredContent).toEqual(EMPTY);
  expect(fetchMock).toHaveBeenCalledTimes(1);
}

describe("ds_asr runtime execution", () => {
  it("uses the default runtime for a successful call", usesDefaultRuntimeForSuccessfulCall);
  it("reports unavailability for a non-official endpoint", reportsUnavailableNonOfficialEndpoint);
  it("runs when Pi reports no provider object", runsWithoutAProviderObject);
  it(
    "forwards signals, prepare options, and client options",
    forwardsSignalsPrepareOptionsAndClientOptions,
  );
  it(
    "normalizes invalid params and non-Error failures",
    normalizesInvalidParamsAndNonErrorFailures,
  );
});
