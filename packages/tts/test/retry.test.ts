import { describe, expect, it, vi } from "vitest";

import { createDsTtsTool } from "../src/tool";
import type { TtsToolDetails } from "../src/types";
import {
  EMPTY_TTS_RESPONSE,
  audioResponse,
  fakeTtsFileSystem,
  fetchSequence,
  firstText,
  hostCast,
  httpFailure,
  instantSleep,
  makeContext,
  makeDeps,
  makeRegistry,
} from "./helpers";

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- vitest mocks are mutable host objects
function toolWithFetch(fetchImpl: ReturnType<typeof fetchSequence>) {
  const fake = fakeTtsFileSystem();
  return createDsTtsTool(
    makeDeps({
      clientOptions: {
        fetchImpl,
        sleep: instantSleep(),
        now: () => 0,
        fileSystem: fake.fs,
        tmpdir: () => "/tmp",
        uuid: () => "uuid",
      },
    }),
  );
}

async function forwardsRetryEventsToOnUpdate() {
  const fetchImpl = fetchSequence([httpFailure({ status: 503 }), audioResponse()]);
  const tool = toolWithFetch(fetchImpl);
  const { registry } = makeRegistry();
  const onUpdate = vi.fn<(result: unknown) => void>();
  const result = await tool.execute(
    "call-retry",
    { text: "Hello" },
    undefined,
    onUpdate,
    makeContext(registry),
  );
  expect(result.isError).not.toBe(true);
  expect(fetchImpl).toHaveBeenCalledTimes(2);
  expect(onUpdate).toHaveBeenCalledTimes(1);
  const update = hostCast<{
    readonly content: readonly { readonly text: string }[];
    readonly details: TtsToolDetails;
    readonly structuredContent: unknown;
  }>(onUpdate.mock.calls[0]?.[0]);
  expect(update.content[0]?.text).toBe("Retrying (1/2) after HTTP 503...");
  expect(update.details.retry).toEqual({ attempt: 1, maxRetries: 2, status: 503 });
  expect(update.structuredContent).toEqual(EMPTY_TTS_RESPONSE);
}

async function doesNotEmitUpdatesWithoutCallback() {
  const fetchImpl = fetchSequence([httpFailure({ status: 429 }), audioResponse()]);
  const tool = toolWithFetch(fetchImpl);
  const { registry } = makeRegistry();
  const result = await tool.execute(
    "call-no-callback",
    { text: "Hello" },
    undefined,
    undefined,
    makeContext(registry),
  );
  expect(result.isError).not.toBe(true);
  expect(fetchImpl).toHaveBeenCalledTimes(2);
}

async function doesNotRetryStreamFailures() {
  const fetchImpl = fetchSequence([audioResponse({ failAfter: 0 }), audioResponse()]);
  const tool = toolWithFetch(fetchImpl);
  const { registry } = makeRegistry();
  const onUpdate = vi.fn<(result: unknown) => void>();
  const result = await tool.execute(
    "call-stream-failure",
    { text: "Hello" },
    undefined,
    onUpdate,
    makeContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  expect(onUpdate).not.toHaveBeenCalled();
  expect(firstText(result)).toContain("stream broke");
}

async function surfacesTheLastRetryableError() {
  const fetchImpl = fetchSequence([
    httpFailure({ status: 503 }),
    httpFailure({ status: 503 }),
    httpFailure({ status: 503 }),
  ]);
  const tool = toolWithFetch(fetchImpl);
  const { registry } = makeRegistry();
  const onUpdate = vi.fn<(result: unknown) => void>();
  const result = await tool.execute(
    "call-max-retries",
    { text: "Hello" },
    undefined,
    onUpdate,
    makeContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(firstText(result)).toContain("HTTP 503");
  expect(fetchImpl).toHaveBeenCalledTimes(3);
  expect(onUpdate).toHaveBeenCalledTimes(2);
}

async function mapsCancellationBeforeRequest() {
  const fetchImpl = fetchSequence([audioResponse()]);
  const tool = toolWithFetch(fetchImpl);
  const { registry } = makeRegistry();
  const controller = new AbortController();
  controller.abort();
  const result = await tool.execute(
    "call-aborted",
    { text: "Hello" },
    controller.signal,
    undefined,
    makeContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(firstText(result)).toContain("cancelled");
  expect(fetchImpl).not.toHaveBeenCalled();
}

describe("TTS retry behavior", () => {
  it("forwards retry events to onUpdate", forwardsRetryEventsToOnUpdate);
  it("does not emit updates without a callback", doesNotEmitUpdatesWithoutCallback);
  it("does not retry stream failures", doesNotRetryStreamFailures);
  it("surfaces the last retryable error", surfacesTheLastRetryableError);
  it("maps cancellation before the request", mapsCancellationBeforeRequest);
});
