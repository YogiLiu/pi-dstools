import { vi } from "vitest";

import type { HttpResponse } from "@pi-dstools/deepseek";

import {
  binaryResponse,
  errorResponse,
  fetchInit,
  fetchOnce,
  fetchSequence,
  firstCall,
  firstText,
  hostCast,
  httpFailure,
  instantSleep,
  jsonResponse,
  makeContext,
  makeRegistry,
  messageOf,
  plainTheme,
  rejectedError,
  rejectedSync,
  renderCall,
  renderResult,
  renderText,
  requestBody,
  throwNonError,
} from "../../deepseek/test/fixtures";
import type { RegistryAuth } from "../../deepseek/test/fixtures";
import { EMPTY_STRUCTURED_CONTENT } from "../src/output";
import type { DsTtsDependencies } from "../src/tool";
import type {
  DeepSeekTtsResponse,
  NormalizedTtsRequest,
  PreparedTtsOutput,
  TtsAudioSink,
  TtsFileSystem,
  TtsToolDetails,
} from "../src/types";

export {
  binaryResponse,
  errorResponse,
  fetchInit,
  fetchOnce,
  fetchSequence,
  firstCall,
  firstText,
  hostCast,
  httpFailure,
  instantSleep,
  jsonResponse,
  makeContext,
  makeRegistry,
  messageOf,
  plainTheme,
  rejectedError,
  rejectedSync,
  renderCall,
  renderResult,
  renderText,
  requestBody,
  throwNonError,
};
export type { RegistryAuth };

const DEFAULT_AUDIO_CHUNKS = [Uint8Array.of(1, 2, 3)] as const;

export function chunkStream(
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- Uint8Array is a mutable Node host type
  chunks: readonly Uint8Array[],
  failAfter?: number,
): ReadableStream<Uint8Array> {
  let index = 0;
  return new ReadableStream<Uint8Array>({
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- ReadableStream controller is a mutable Node host type
    pull(controller) {
      if (failAfter !== undefined && index >= failAfter) {
        controller.error(new Error("stream broke"));
        return;
      }
      const chunk = chunks[index];
      if (chunk === undefined) {
        controller.close();
        return;
      }
      index += 1;
      controller.enqueue(chunk);
    },
  });
}

export function abortingStream(): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- ReadableStream controller is a mutable Node host type
    pull(controller) {
      const error = new Error("aborted");
      error.name = "AbortError";
      controller.error(error);
    },
  });
}

export interface AudioResponseOptions {
  readonly body?: Readonly<ReadableStream<Uint8Array>> | null;
  readonly chunks?: readonly Uint8Array[];
  readonly contentType?: string;
  readonly failAfter?: number;
  readonly headers?: Readonly<Record<string, string>>;
  readonly textBody?: string;
}

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- ReadableStream and Uint8Array are mutable Node host types
export function audioResponse(options: AudioResponseOptions = {}): HttpResponse {
  const chunks = options.chunks ?? DEFAULT_AUDIO_CHUNKS;
  const body = options.body === undefined ? chunkStream(chunks, options.failAfter) : options.body;
  return binaryResponse({
    body,
    contentType: options.contentType ?? "audio/wav",
    textBody: options.textBody ?? "",
    ...(options.headers === undefined ? {} : { headers: options.headers }),
  });
}

export function makeRequest(overrides: Partial<NormalizedTtsRequest> = {}): NormalizedTtsRequest {
  return {
    text: "Hello from DeepSeek.",
    voiceId: "stella",
    format: "wav",
    filterMarkdown: true,
    ...overrides,
  };
}

export function makeTtsResponse(overrides: Partial<DeepSeekTtsResponse> = {}): DeepSeekTtsResponse {
  return {
    path: "/workspace/speech.wav",
    filename: "speech.wav",
    format: "wav",
    voiceId: "stella",
    byteCount: 3,
    textLength: 20,
    ...overrides,
  };
}

export function makeDetails(overrides: Partial<TtsToolDetails> = {}): TtsToolDetails {
  return {
    text: "Hello from DeepSeek.",
    path: "/workspace/speech.wav",
    format: "wav",
    voiceId: "stella",
    byteCount: 3,
    ...overrides,
  };
}

export function makePrepared(response: DeepSeekTtsResponse): PreparedTtsOutput {
  return {
    contentText: "formatted TTS result",
    details: makeDetails({ path: response.path, byteCount: response.byteCount }),
    structuredContent: response,
  };
}

export function makeDeps(overrides: Readonly<Partial<DsTtsDependencies>> = {}): DsTtsDependencies {
  return overrides;
}

export interface FakeTtsFileSystemOptions {
  readonly failDiscard?: boolean;
  readonly failFinish?: boolean;
  readonly failMkdir?: boolean;
  readonly failOpen?: boolean;
  readonly failWrite?: boolean;
}

export function fakeTtsFileSystem(options: FakeTtsFileSystemOptions = {}) {
  const chunks: Uint8Array[] = [];
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- Uint8Array is a mutable Node host type
  const write = vi.fn<TtsAudioSink["write"]>((chunk) => {
    if (options.failWrite === true) return Promise.reject(new Error("disk full"));
    chunks.push(Uint8Array.from(chunk));
    return Promise.resolve();
  });
  const finish = vi.fn<TtsAudioSink["finish"]>(() =>
    options.failFinish === true ? Promise.reject(new Error("close failed")) : Promise.resolve(),
  );
  const discard = vi.fn<TtsAudioSink["discard"]>(() =>
    options.failDiscard === true ? Promise.reject(new Error("cleanup failed")) : Promise.resolve(),
  );
  const sink: TtsAudioSink = { write, finish, discard };
  const mkdir = vi.fn<TtsFileSystem["mkdir"]>(() =>
    options.failMkdir === true ? Promise.reject(new Error("mkdir failed")) : Promise.resolve(),
  );
  const open = vi.fn<TtsFileSystem["open"]>(() =>
    options.failOpen === true ? Promise.reject(new Error("file exists")) : Promise.resolve(sink),
  );
  return { fs: { mkdir, open }, mkdir, open, write, finish, discard, sink, chunks };
}

export function makeTtsContext(
  registry: ReturnType<typeof makeRegistry>["registry"],
  cwd = "/workspace",
): ReturnType<typeof makeContext> {
  return makeContext(registry, undefined, cwd);
}

export function detailsOf(result: { readonly details?: unknown }): TtsToolDetails {
  return hostCast<TtsToolDetails>(result.details);
}

export const EMPTY_TTS_RESPONSE = EMPTY_STRUCTURED_CONTENT;
