import { vi } from "vitest";

import {
  contentOptions,
  errorResponse,
  fakeFileSystem as fakeContentFileSystem,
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
import type { DsAsrDependencies } from "../src/tool";
import type {
  AsrFileSystem,
  AsrToolDetails,
  DeepSeekAsrResponse,
  NormalizedAsrRequest,
  PreparedAsrOutput,
} from "../src/types";

export {
  contentOptions,
  errorResponse,
  fakeContentFileSystem,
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

export function makeRequest(overrides: Partial<NormalizedAsrRequest> = {}): NormalizedAsrRequest {
  return {
    path: "/workspace/speech.wav",
    filename: "speech.wav",
    ...overrides,
  };
}

export function makeAsrResponse(overrides: Partial<DeepSeekAsrResponse> = {}): DeepSeekAsrResponse {
  return {
    request_id: "asr-1",
    text: "Hello",
    duration_ms: 3200,
    ...overrides,
  };
}

export function makeDetails(overrides: Partial<AsrToolDetails> = {}): AsrToolDetails {
  return {
    path: "/workspace/speech.wav",
    filename: "speech.wav",
    requestId: "asr-1",
    durationMs: 3200,
    summary: "Hello",
    ...overrides,
  };
}

export function makePrepared(response: DeepSeekAsrResponse): PreparedAsrOutput {
  return {
    contentText: "formatted ASR result",
    details: makeDetails({
      requestId: response.request_id,
      durationMs: response.duration_ms,
    }),
    structuredContent: response,
  };
}

export function makeDeps(overrides: Readonly<Partial<DsAsrDependencies>> = {}): DsAsrDependencies {
  return overrides;
}

export interface FakeAsrFileSystemOptions {
  readonly bytes?: readonly number[];
  readonly size?: number;
  readonly isFile?: boolean;
  readonly failStat?: boolean;
  readonly failRead?: boolean;
}

export function fakeAsrFileSystem(options: FakeAsrFileSystemOptions = {}): {
  readonly fs: AsrFileSystem;
  readonly stat: ReturnType<typeof vi.fn<AsrFileSystem["stat"]>>;
  readonly readFile: ReturnType<typeof vi.fn<AsrFileSystem["readFile"]>>;
  readonly bytes: readonly number[];
} {
  const bytes = options.bytes ?? Array.from(Buffer.from("hello"));
  const stat = vi.fn<AsrFileSystem["stat"]>(() =>
    options.failStat === true
      ? Promise.reject(new Error("stat failed"))
      : Promise.resolve({
          size: options.size ?? bytes.length,
          isFile: () => options.isFile ?? true,
        }),
  );
  const readFile = vi.fn<AsrFileSystem["readFile"]>(() =>
    options.failRead === true ? Promise.reject(new Error("read failed")) : Promise.resolve(bytes),
  );
  return { fs: { stat, readFile }, stat, readFile, bytes };
}

export function makeAsrContext(
  registry: ReturnType<typeof makeRegistry>["registry"],
  cwd = "/workspace",
): ReturnType<typeof makeContext> {
  return makeContext(registry, undefined, cwd);
}

export function formData(init: unknown): FormData {
  return hostCast<FormData>(fetchInit(init).body);
}

export function detailsOf(result: { readonly details?: unknown }): AsrToolDetails {
  return hostCast<AsrToolDetails>(result.details);
}

export const EMPTY_ASR_RESPONSE = EMPTY_STRUCTURED_CONTENT;
