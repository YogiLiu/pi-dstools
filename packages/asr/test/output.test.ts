import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { PREVIEW_LENGTH } from "@pi-dstools/deepseek";
import { describe, expect, it } from "vitest";

import {
  EMPTY_STRUCTURED_CONTENT,
  FULL_CONTENT_COMMENT,
  PREVIEW_COMMENT,
  READ_GUIDANCE,
  TABLE_OF_CONTENTS_COMMENT,
  UNTRUSTED_NOTICE,
  createErrorDetails,
  prepareAsrOutput,
} from "../src/output";
import {
  contentOptions,
  fakeContentFileSystem,
  hostCast,
  makeAsrResponse,
  makeDetails,
  makeRequest,
} from "./helpers";

const REQUEST = makeRequest();
const CONTENT_PATH = join("/tmp", "pi-dstools", "asr", "uuid", "transcript.md");

async function returnsShortContentInlineWithoutAFile() {
  const { fs, mkdir, writeFile } = fakeContentFileSystem();
  const response = makeAsrResponse();
  const prepared = await prepareAsrOutput(REQUEST, response, contentOptions(fs));
  expect(prepared.contentText).toContain(FULL_CONTENT_COMMENT);
  expect(prepared.contentText).toContain("Hello");
  expect(prepared.contentText).toContain("Request ID: asr-1");
  expect(prepared.contentText).toContain("File: speech.wav");
  expect(prepared.contentText).toContain("Path: /workspace/speech.wav");
  expect(prepared.contentText).toContain("Duration (ms): 3200");
  expect(prepared.contentText).toContain(UNTRUSTED_NOTICE);
  expect(prepared.contentText).not.toContain(READ_GUIDANCE);
  expect(prepared.contentText).not.toContain("Full Content:");
  expect(prepared.details).toEqual(makeDetails());
  expect(prepared.structuredContent).toBe(response);
  expect(mkdir).not.toHaveBeenCalled();
  expect(writeFile).not.toHaveBeenCalled();
}

async function keepsShortBodyInlineWithLongMetadata() {
  const { fs, mkdir, writeFile } = fakeContentFileSystem();
  const long = "x".repeat(PREVIEW_LENGTH);
  const request = makeRequest({
    path: `/workspace/${long}.wav`,
    filename: `${long}.wav`,
  });
  const response = makeAsrResponse({ request_id: `asr-${long}` });
  const prepared = await prepareAsrOutput(request, response, contentOptions(fs));
  expect(prepared.contentText).toContain(FULL_CONTENT_COMMENT);
  expect(prepared.contentText).toContain("Hello");
  expect(prepared.details.contentPath).toBeUndefined();
  expect(mkdir).not.toHaveBeenCalled();
  expect(writeFile).not.toHaveBeenCalled();
}

async function trimsAndSanitizesTranscriptControls() {
  const { fs } = fakeContentFileSystem();
  const response = makeAsrResponse({ text: "  Hel\u0003lo  \n" });
  const prepared = await prepareAsrOutput(REQUEST, response, contentOptions(fs));
  expect(prepared.details.summary).toBe("Hel lo");
  expect(prepared.contentText).not.toContain("\u0003");
}

async function writesLongContentWithoutHeadingsAndReturnsPreview() {
  const { fs, mkdir, writeFile } = fakeContentFileSystem();
  const text = "a".repeat(PREVIEW_LENGTH + 50);
  const response = makeAsrResponse({ text });
  const prepared = await prepareAsrOutput(REQUEST, response, contentOptions(fs));
  expect(prepared.contentText).toContain(PREVIEW_COMMENT);
  expect(prepared.contentText).toContain(`Full Content: ${CONTENT_PATH}`);
  expect(prepared.contentText).toContain("Total Lines:");
  expect(prepared.contentText).toContain(READ_GUIDANCE);
  expect(prepared.details.contentPath).toBe(CONTENT_PATH);
  expect(prepared.details.totalLines).toBeGreaterThan(0);
  expect(prepared.details.summary).toMatch(/^\s*---/u);
  expect(prepared.details.summary.endsWith("...")).toBe(true);
  expect(prepared.structuredContent).toBe(response);
  expect(mkdir).toHaveBeenCalledWith(dirname(CONTENT_PATH), { recursive: true });
  expect(writeFile).toHaveBeenCalledWith(CONTENT_PATH, expect.stringContaining(text), "utf8");
}

async function writesLongContentWithHeadingsAndReturnsTable() {
  const { fs, writeFile } = fakeContentFileSystem();
  const text = `# Heading\n\n${"a".repeat(PREVIEW_LENGTH + 50)}`;
  const response = makeAsrResponse({ text });
  const prepared = await prepareAsrOutput(REQUEST, response, contentOptions(fs));
  expect(prepared.contentText).toContain(TABLE_OF_CONTENTS_COMMENT);
  expect(prepared.contentText).not.toContain(PREVIEW_COMMENT);
  expect(prepared.details.summary).toContain("| H1 | Heading |");
  const saved = hostCast<string>(writeFile.mock.calls[0]?.[1]);
  expect(saved).toContain("# Heading");
}

async function usesDefaultFileSystem() {
  const response = makeAsrResponse({ text: "z".repeat(PREVIEW_LENGTH + 1) });
  const prepared = await prepareAsrOutput(REQUEST, response);
  const contentPath = hostCast<string>(prepared.details.contentPath);
  const directory = dirname(contentPath);
  try {
    expect(directory).toContain(join(tmpdir(), "pi-dstools", "asr"));
    expect(contentPath).toBe(join(directory, "transcript.md"));
    await expect(readFile(contentPath, "utf8")).resolves.toContain("z".repeat(PREVIEW_LENGTH + 1));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function failsWhenTheResultFileCannotBeWritten() {
  const response = makeAsrResponse({ text: "a".repeat(PREVIEW_LENGTH + 50) });
  const mkdirFailure = fakeContentFileSystem({ failMkdir: true });
  const writeFailure = fakeContentFileSystem({ failWrite: true });
  await Promise.all([
    expect(
      prepareAsrOutput(REQUEST, response, contentOptions(mkdirFailure.fs)),
    ).rejects.toMatchObject({ kind: "filesystem" }),
    expect(
      prepareAsrOutput(REQUEST, response, contentOptions(writeFailure.fs)),
    ).rejects.toMatchObject({ kind: "filesystem" }),
  ]);
}

function createsStableErrorDetailsAndPreviewComment() {
  expect(createErrorDetails("bad.wav", "failed")).toEqual({
    path: "bad.wav",
    filename: "",
    requestId: "",
    durationMs: 0,
    summary: "",
    error: "failed",
  });
  expect(PREVIEW_COMMENT).toBe(
    `<!-- The following is a preview of the first ${PREVIEW_LENGTH} characters -->`,
  );
  expect(EMPTY_STRUCTURED_CONTENT.duration_ms).toBe(0);
}

describe("prepareAsrOutput", () => {
  it("returns short content inline without a file", returnsShortContentInlineWithoutAFile);
  it("keeps short body inline with long metadata", keepsShortBodyInlineWithLongMetadata);
  it("trims and sanitizes transcript control characters", trimsAndSanitizesTranscriptControls);
  it(
    "writes long content without headings and returns a preview",
    writesLongContentWithoutHeadingsAndReturnsPreview,
  );
  it(
    "writes long content with headings and returns a table",
    writesLongContentWithHeadingsAndReturnsTable,
  );
  it("uses the default file system", usesDefaultFileSystem);
  it("fails when the result file cannot be written", failsWhenTheResultFileCannotBeWritten);
  it(
    "creates stable error details and describes the preview",
    createsStableErrorDetailsAndPreviewComment,
  );
});
