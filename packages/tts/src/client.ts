import { mkdir as diskMkdir, open as diskOpen, unlink as diskUnlink } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

import {
  DEEPSEEK_TTS_URL,
  DeepSeekToolError,
  contentDirectory,
  errorMessage,
  isRecord,
  postDeepSeekBinary,
  resolveContentOptions,
  unicodeLength,
  type ContentOptions,
  type HttpResponse,
  type JsonPrimitive,
} from "@pi-dstools/deepseek";
import { Check } from "typebox/value";

import {
  DEFAULT_TTS_FILTER_MARKDOWN,
  DEFAULT_TTS_FORMAT,
  DEFAULT_TTS_VOICE,
  MAX_TTS_REQUEST_BYTES,
  TTS_CONTENT_TYPES,
} from "./constants";
import { DS_TTS_PARAMS } from "./schemas";
import type {
  DeepSeekTtsResponse,
  NormalizedTtsRequest,
  TtsAudioSink,
  TtsClientOptions,
  TtsFileSystem,
  TtsFormat,
  TtsVoice,
} from "./types";

// oxlint-disable-next-line no-control-regex -- control characters are not valid in local file paths
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/u;

function validationError(message: string): DeepSeekToolError {
  return new DeepSeekToolError(message, "validation");
}

function invalidResponse(): DeepSeekToolError {
  return new DeepSeekToolError("DeepSeek TTS API returned an invalid audio response.", "response");
}

export const DEFAULT_TTS_FILE_SYSTEM: TtsFileSystem = {
  async mkdir(path, options) {
    await diskMkdir(path, options);
  },
  async open(path) {
    const handle = await diskOpen(path, "wx");
    return {
      // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- Uint8Array is a mutable Node host type
      async write(chunk) {
        await handle.write(Uint8Array.from(chunk));
      },
      async finish() {
        await handle.close();
      },
      async discard() {
        await Promise.allSettled([handle.close(), diskUnlink(path)]);
      },
    };
  },
};

function normalizeOutputPath(input: string | undefined, cwd: string): string | undefined {
  if (input === undefined) return undefined;
  const rawPath = input.startsWith("@") ? input.slice(1) : input;
  if (rawPath.trim().length === 0 || CONTROL_CHARACTERS.test(rawPath)) {
    throw validationError("output_path must be a non-empty local path without control characters.");
  }
  const path = resolve(cwd, rawPath);
  if (basename(path).length === 0) throw validationError("output_path must include a file name.");
  return path;
}

function ttsRequestBody(request: NormalizedTtsRequest): Readonly<Record<string, JsonPrimitive>> {
  return {
    text: request.text,
    voice_id: request.voiceId,
    format: request.format,
    filter_markdown: request.filterMarkdown,
  };
}

export function normalizeTtsInput(input: unknown, cwd: string): NormalizedTtsRequest {
  if (!isRecord(input) || typeof input.text !== "string") {
    throw validationError("text must be a string.");
  }
  const text = input.text;
  if (text.trim().length === 0) throw validationError("text must be non-empty.");
  if (!Check(DS_TTS_PARAMS, input)) {
    throw validationError(
      "text must be a non-empty string, voice_id and format must be supported values, filter_markdown must be a boolean, and output_path must be a non-empty string.",
    );
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Check validates the voice_id enum
  const voiceId = (input.voice_id ?? DEFAULT_TTS_VOICE) as TtsVoice;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Check validates the format enum
  const format = (input.format ?? DEFAULT_TTS_FORMAT) as TtsFormat;
  const filterMarkdown = input.filter_markdown ?? DEFAULT_TTS_FILTER_MARKDOWN;
  const outputPath = normalizeOutputPath(input.output_path, cwd);
  const request: NormalizedTtsRequest = {
    text,
    voiceId,
    format,
    filterMarkdown,
    ...(outputPath === undefined ? {} : { outputPath }),
  };
  if (Buffer.byteLength(JSON.stringify(ttsRequestBody(request)), "utf8") > MAX_TTS_REQUEST_BYTES) {
    throw validationError(`TTS request body exceeds the ${MAX_TTS_REQUEST_BYTES}-byte limit.`);
  }
  return request;
}

function resolveOutputPath(
  request: NormalizedTtsRequest,
  tmpdir: (() => string) | undefined,
  uuid: (() => string) | undefined,
): string {
  if (request.outputPath !== undefined) return request.outputPath;
  const options: ContentOptions = {
    ...(tmpdir === undefined ? {} : { tmpdir }),
    ...(uuid === undefined ? {} : { uuid }),
  };
  const { makeTempDir, makeUuid } = resolveContentOptions(options);
  return join(contentDirectory(makeTempDir(), "tts", makeUuid()), `speech.${request.format}`);
}

async function createParentDirectory(fs: TtsFileSystem, directory: string): Promise<void> {
  try {
    await fs.mkdir(directory, { recursive: true });
  } catch (error) {
    throw new DeepSeekToolError(
      `Failed to create TTS output directory: ${errorMessage(error)}`,
      "filesystem",
    );
  }
}

async function openSink(fs: TtsFileSystem, path: string): Promise<TtsAudioSink> {
  try {
    return await fs.open(path);
  } catch (error) {
    throw new DeepSeekToolError(
      `Failed to create TTS audio file: ${errorMessage(error)}`,
      "filesystem",
    );
  }
}

async function finishSink(sink: TtsAudioSink): Promise<void> {
  try {
    await sink.finish();
  } catch (error) {
    throw new DeepSeekToolError(
      `Failed to finalize TTS audio file: ${errorMessage(error)}`,
      "filesystem",
    );
  }
}

async function discardSink(sink: TtsAudioSink): Promise<void> {
  await Promise.allSettled([sink.discard()]);
}

function contentType(response: HttpResponse): string {
  return (response.headers?.get("content-type") ?? "").toLowerCase();
}

async function embeddedErrorMessage(response: HttpResponse): Promise<string | undefined> {
  try {
    const payload: unknown = JSON.parse(await response.text());
    if (isRecord(payload) && isRecord(payload.error) && typeof payload.error.message === "string") {
      return payload.error.message.trim();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

async function assertAudioContentType(response: HttpResponse, format: TtsFormat): Promise<void> {
  const mediaType = contentType(response);
  if (mediaType.startsWith("application/json")) {
    const message = await embeddedErrorMessage(response);
    throw new DeepSeekToolError(
      `DeepSeek TTS API: ${message ?? "the service returned an error instead of audio"}`,
      "response",
    );
  }
  if (!mediaType.startsWith(TTS_CONTENT_TYPES[format])) throw invalidResponse();
}

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- Uint8Array is a mutable Node host type
async function writeChunk(sink: TtsAudioSink, chunk: Readonly<Uint8Array>): Promise<void> {
  try {
    await sink.write(chunk);
  } catch (error) {
    throw new DeepSeekToolError(`Failed to write TTS audio: ${errorMessage(error)}`, "filesystem");
  }
}

async function streamAudio(
  response: HttpResponse,
  sink: TtsAudioSink,
  format: TtsFormat,
): Promise<number> {
  await assertAudioContentType(response, format);
  const body = response.body;
  if (body === undefined || body === null) throw invalidResponse();
  let byteCount = 0;
  for await (const chunk of body) {
    if (chunk.byteLength > 0) {
      await writeChunk(sink, chunk);
      byteCount += chunk.byteLength;
    }
  }
  if (byteCount === 0) {
    throw new DeepSeekToolError("DeepSeek TTS API returned an empty audio stream.", "response");
  }
  return byteCount;
}

export async function ttsDeepSeek(
  request: NormalizedTtsRequest,
  apiKey: string,
  options: TtsClientOptions = {},
): Promise<DeepSeekTtsResponse> {
  if (!apiKey) throw new DeepSeekToolError("Missing DeepSeek API key.", "auth");

  const { fileSystem, tmpdir, uuid, ...requestOptions } = options;
  const fs = fileSystem ?? DEFAULT_TTS_FILE_SYSTEM;
  const path = resolveOutputPath(request, tmpdir, uuid);
  await createParentDirectory(fs, dirname(path));
  const sink = await openSink(fs, path);
  try {
    let byteCount = 0;
    await postDeepSeekBinary({
      ...requestOptions,
      endpoint: DEEPSEEK_TTS_URL,
      apiName: "TTS",
      apiKey,
      body: ttsRequestBody(request),
      consume: async (response) => {
        byteCount = await streamAudio(response, sink, request.format);
      },
    });
    await finishSink(sink);
    return {
      path,
      filename: basename(path),
      format: request.format,
      voiceId: request.voiceId,
      byteCount,
      textLength: unicodeLength(request.text),
    };
  } catch (error) {
    await discardSink(sink);
    throw error;
  }
}
