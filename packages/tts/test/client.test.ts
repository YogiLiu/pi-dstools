import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { DEEPSEEK_TTS_URL, type DeepSeekFetch } from "@pi-dstools/deepseek";
import { describe, expect, it, vi } from "vitest";

import { normalizeTtsInput, ttsDeepSeek } from "../src/client";
import {
  audioResponse,
  fakeTtsFileSystem,
  fetchInit,
  fetchOnce,
  firstCall,
  makeRequest,
  messageOf,
  rejectedError,
  requestBody,
} from "./helpers";

function pcmScenario() {
  const fake = fakeTtsFileSystem();
  const controller = new AbortController();
  const fetchImpl = fetchOnce(
    audioResponse({
      chunks: [Uint8Array.of(1, 2), Uint8Array.of(3)],
      contentType: "audio/pcm",
    }),
  );
  const request = makeRequest({
    text: "你好",
    voiceId: "tide",
    format: "pcm",
    filterMarkdown: false,
    outputPath: "/workspace/out/speech.pcm",
  });
  return { fake, controller, fetchImpl, request };
}

async function postsJsonWithBearerAuthAndWritesAudio() {
  const { fake, controller, fetchImpl, request } = pcmScenario();
  const response = await ttsDeepSeek(request, "secret-key", {
    fileSystem: fake.fs,
    fetchImpl,
    signal: controller.signal,
    tmpdir: () => "/tmp",
    uuid: () => "uuid",
  });
  expect(response).toEqual({
    path: "/workspace/out/speech.pcm",
    filename: "speech.pcm",
    format: "pcm",
    voiceId: "tide",
    byteCount: 3,
    textLength: 2,
  });
  const [url, rawInit] = firstCall(fetchImpl);
  expect(url).toBe(DEEPSEEK_TTS_URL);
  const init = fetchInit(rawInit);
  expect(init.method).toBe("POST");
  expect(init.headers).toEqual({
    Authorization: "Bearer secret-key",
    "Content-Type": "application/json",
  });
  expect(init.signal).toBe(controller.signal);
  expect(requestBody(init)).toEqual({
    text: "你好",
    voice_id: "tide",
    format: "pcm",
    filter_markdown: false,
  });
  expect(fake.mkdir).toHaveBeenCalledWith("/workspace/out", { recursive: true });
  expect(fake.open).toHaveBeenCalledWith("/workspace/out/speech.pcm");
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- Uint8Array is a mutable Node host type
  expect(fake.chunks.map((chunk) => Array.from(chunk))).toEqual([[1, 2], [3]]);
  expect(fake.finish).toHaveBeenCalledTimes(1);
  expect(fake.discard).not.toHaveBeenCalled();
}

async function usesDefaultFileSystemAndGlobalFetch() {
  const directory = await mkdtemp(join(tmpdir(), "pi-dstools-tts-"));
  const globalFetch = vi.fn<DeepSeekFetch>(() =>
    Promise.resolve(audioResponse({ chunks: [Uint8Array.of(9, 8, 7)] })),
  );
  vi.stubGlobal("fetch", globalFetch);
  try {
    const request = normalizeTtsInput({ text: "Hello" }, directory);
    const response = await ttsDeepSeek(request, "key", {
      tmpdir: () => directory,
      uuid: () => "uuid",
    });
    expect(response.path).toBe(join(directory, "pi-dstools", "tts", "uuid", "speech.wav"));
    expect(response.filename).toBe("speech.wav");
    expect(response.byteCount).toBe(3);
    await expect(readFile(response.path)).resolves.toEqual(Buffer.from([9, 8, 7]));
    expect(globalFetch).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
    await rm(directory, { recursive: true, force: true });
  }
}

async function removesPartialFileOnFailure() {
  const directory = await mkdtemp(join(tmpdir(), "pi-dstools-tts-"));
  try {
    const request = normalizeTtsInput({ text: "Hello" }, directory);
    const error = await rejectedError(
      ttsDeepSeek(request, "key", {
        tmpdir: () => directory,
        uuid: () => "failed-uuid",
        fetchImpl: fetchOnce(audioResponse({ contentType: "text/plain" })),
      }),
    );
    expect(error).toMatchObject({ kind: "response" });
    const partialPath = join(directory, "pi-dstools", "tts", "failed-uuid", "speech.wav");
    expect(existsSync(partialPath)).toBe(false);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function refusesToOverwriteExistingFiles() {
  const directory = await mkdtemp(join(tmpdir(), "pi-dstools-tts-"));
  try {
    const path = join(directory, "speech.wav");
    await writeFile(path, "keep me");
    const request = normalizeTtsInput({ text: "Hello", output_path: path }, directory);
    const error = await rejectedError(
      ttsDeepSeek(request, "key", { fetchImpl: fetchOnce(audioResponse()) }),
    );
    expect(error).toMatchObject({ kind: "filesystem" });
    expect(messageOf(error)).toContain("Failed to create TTS audio file");
    await expect(readFile(path, "utf8")).resolves.toBe("keep me");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function rejectsMissingKeyBeforeFilesystemWork() {
  const fake = fakeTtsFileSystem();
  const error = await rejectedError(
    ttsDeepSeek(makeRequest(), "", {
      fileSystem: fake.fs,
      fetchImpl: fetchOnce(audioResponse()),
    }),
  );
  expect(error).toMatchObject({ kind: "auth", message: "Missing DeepSeek API key." });
  expect(fake.mkdir).not.toHaveBeenCalled();
}

async function mapsFilesystemFailures() {
  const cases: readonly {
    readonly options: Parameters<typeof fakeTtsFileSystem>[0];
    readonly message: string;
  }[] = [
    { options: { failMkdir: true }, message: "Failed to create TTS output directory" },
    { options: { failOpen: true }, message: "Failed to create TTS audio file" },
    { options: { failFinish: true }, message: "Failed to finalize TTS audio file" },
  ];
  await Promise.all(
    cases.map(async ({ options, message }) => {
      const fake = fakeTtsFileSystem(options);
      const error = await rejectedError(
        ttsDeepSeek(makeRequest(), "key", {
          fileSystem: fake.fs,
          fetchImpl: fetchOnce(audioResponse()),
        }),
      );
      expect(error).toMatchObject({ kind: "filesystem" });
      expect(messageOf(error)).toContain(message);
    }),
  );
  const fake = fakeTtsFileSystem({ failFinish: true });
  await rejectedError(
    ttsDeepSeek(makeRequest(), "key", {
      fileSystem: fake.fs,
      fetchImpl: fetchOnce(audioResponse()),
    }),
  );
  expect(fake.discard).toHaveBeenCalledTimes(1);
}

async function usesTempFileWhenNoOutputPath() {
  const fake = fakeTtsFileSystem();
  const response = await ttsDeepSeek(makeRequest(), "key", {
    fileSystem: fake.fs,
    fetchImpl: fetchOnce(audioResponse()),
    tmpdir: () => "/tmp",
    uuid: () => "uuid",
  });
  expect(response.path).toBe(join("/tmp", "pi-dstools", "tts", "uuid", "speech.wav"));
  expect(fake.mkdir).toHaveBeenCalledWith(join("/tmp", "pi-dstools", "tts", "uuid"), {
    recursive: true,
  });
}

async function namesPcmTempFilesWithTheirFormat() {
  const fake = fakeTtsFileSystem();
  const response = await ttsDeepSeek(makeRequest({ format: "pcm" }), "key", {
    fileSystem: fake.fs,
    fetchImpl: fetchOnce(audioResponse({ contentType: "audio/pcm" })),
    tmpdir: () => "/tmp",
    uuid: () => "uuid",
  });
  expect(response.path).toBe(join("/tmp", "pi-dstools", "tts", "uuid", "speech.pcm"));
  expect(response.filename).toBe("speech.pcm");
}

async function usesSystemTempDirectoryWhenNoOptions() {
  const fake = fakeTtsFileSystem();
  const response = await ttsDeepSeek(makeRequest(), "key", {
    fileSystem: fake.fs,
    fetchImpl: fetchOnce(audioResponse()),
  });
  expect(response.path).toContain(join("pi-dstools", "tts"));
  expect(response.filename).toBe("speech.wav");
}

describe("TTS client", () => {
  it("posts JSON with bearer auth and writes audio", postsJsonWithBearerAuthAndWritesAudio);
  it("uses the default file system and global fetch", usesDefaultFileSystemAndGlobalFetch);
  it("removes the partial file on failure", removesPartialFileOnFailure);
  it("refuses to overwrite existing files", refusesToOverwriteExistingFiles);
  it("rejects a missing key before filesystem work", rejectsMissingKeyBeforeFilesystemWork);
  it("maps filesystem failures", mapsFilesystemFailures);
  it("uses a temp file when no output path is given", usesTempFileWhenNoOutputPath);
  it("names PCM temp files with their format", namesPcmTempFilesWithTheirFormat);
  it(
    "uses the system temp directory when no options are given",
    usesSystemTempDirectoryWhenNoOptions,
  );
});
