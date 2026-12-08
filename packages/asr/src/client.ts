import { File } from "node:buffer";
import { readFile as diskReadFile, stat as diskStat } from "node:fs/promises";
import { basename, resolve } from "node:path";

import {
  DEEPSEEK_ASR_URL,
  DeepSeekToolError,
  errorMessage,
  finiteNumber,
  isRecord,
  postDeepSeekFormData,
  requiredString,
} from "@pi-dstools/deepseek";
import { Check } from "typebox/value";

import { MAX_ASR_FILE_BYTES } from "./constants";
import { DS_ASR_PARAMS } from "./schemas";
import type {
  AsrClientOptions,
  AsrFileStats,
  AsrFileSystem,
  DeepSeekAsrResponse,
  NormalizedAsrRequest,
} from "./types";

// oxlint-disable-next-line no-control-regex -- control characters are not valid in local file paths
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/u;

export const DEFAULT_ASR_FILE_SYSTEM: AsrFileSystem = {
  stat(path) {
    return diskStat(path);
  },
  async readFile(path) {
    return Array.from(await diskReadFile(path));
  },
};

function validationError(message: string): DeepSeekToolError {
  return new DeepSeekToolError(message, "validation");
}

function invalidResponse(): DeepSeekToolError {
  return new DeepSeekToolError("DeepSeek ASR API returned an invalid response.", "response");
}

export function normalizeAsrInput(input: unknown, cwd: string): NormalizedAsrRequest {
  if (!isRecord(input) || typeof input.path !== "string") {
    throw validationError("path must be a string.");
  }
  if (!Check(DS_ASR_PARAMS, input)) {
    throw validationError("path must be a non-empty string.");
  }
  const rawPath = input.path.startsWith("@") ? input.path.slice(1) : input.path;
  if (rawPath.trim().length === 0 || CONTROL_CHARACTERS.test(rawPath)) {
    throw validationError("path must be a non-empty local file path without control characters.");
  }
  const path = resolve(cwd, rawPath);
  const filename = basename(path);
  if (filename.length === 0) {
    throw validationError("path must include a file name.");
  }
  return { path, filename };
}

async function inspectFile(path: string, fileSystem: AsrFileSystem): Promise<AsrFileStats> {
  try {
    return await fileSystem.stat(path);
  } catch (error) {
    throw new DeepSeekToolError(`Failed to inspect ASR file: ${errorMessage(error)}`, "filesystem");
  }
}

async function readFileBytes(path: string, fileSystem: AsrFileSystem): Promise<readonly number[]> {
  try {
    return await fileSystem.readFile(path);
  } catch (error) {
    throw new DeepSeekToolError(`Failed to read ASR file: ${errorMessage(error)}`, "filesystem");
  }
}

async function readAsrFile(
  request: NormalizedAsrRequest,
  fileSystem: AsrFileSystem,
): Promise<readonly number[]> {
  const stats = await inspectFile(request.path, fileSystem);
  if (!stats.isFile()) {
    throw validationError("path must refer to a regular file.");
  }
  if (stats.size > MAX_ASR_FILE_BYTES) {
    throw validationError(`ASR file exceeds the ${MAX_ASR_FILE_BYTES}-byte limit.`);
  }
  const bytes = await readFileBytes(request.path, fileSystem);
  if (bytes.length > MAX_ASR_FILE_BYTES) {
    throw validationError(`ASR file exceeds the ${MAX_ASR_FILE_BYTES}-byte limit.`);
  }
  return bytes;
}

function assertNoEmbeddedError(payload: unknown): void {
  if (!isRecord(payload)) return;
  const error = payload.error;
  if (!isRecord(error) || typeof error.message !== "string") return;
  throw new DeepSeekToolError(`DeepSeek ASR API: ${error.message}`, "response");
}

function requiredInteger(value: unknown, field: string): number {
  const parsed = finiteNumber(value, field, "ASR");
  if (!Number.isInteger(parsed) || parsed < 0) throw invalidResponse();
  return parsed;
}

function parseAsrResponse(payload: unknown): DeepSeekAsrResponse {
  assertNoEmbeddedError(payload);
  if (!isRecord(payload)) throw invalidResponse();
  const text = requiredString(payload.text, "text", "ASR");
  if (text.trim().length === 0) throw invalidResponse();
  return {
    request_id: requiredString(payload.request_id, "request_id", "ASR"),
    text,
    duration_ms: requiredInteger(payload.duration_ms, "duration_ms"),
  };
}

export async function asrDeepSeek(
  request: NormalizedAsrRequest,
  apiKey: string,
  options: AsrClientOptions = {},
): Promise<DeepSeekAsrResponse> {
  if (!apiKey) {
    throw new DeepSeekToolError("Missing DeepSeek API key.", "auth");
  }

  const { fileSystem, ...requestOptions } = options;
  const bytes = await readAsrFile(request, fileSystem ?? DEFAULT_ASR_FILE_SYSTEM);
  const formData = new FormData();
  formData.append("file", new File([Uint8Array.from(bytes)], request.filename));

  const payload = await postDeepSeekFormData({
    ...requestOptions,
    endpoint: DEEPSEEK_ASR_URL,
    apiName: "ASR",
    apiKey,
    formData,
  });
  return parseAsrResponse(payload);
}
