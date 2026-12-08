import { DeepSeekToolError } from "@pi-dstools/deepseek";
import { Check } from "typebox/value";
import { describe, expect, it, vi } from "vitest";

import { asrDeepSeek } from "../src/client";
import { EMPTY_STRUCTURED_CONTENT, createErrorDetails, prepareAsrOutput } from "../src/output";
import { DS_ASR_OUTPUT_SCHEMA, DS_ASR_PARAMS } from "../src/schemas";
import { createDsAsrTool, isAsrToolDetails, sanitizeDetails } from "../src/tool";
import {
  detailsOf,
  firstText,
  hostCast,
  makeAsrContext,
  makeAsrResponse,
  makeContext,
  makeDetails,
  makeDeps,
  makePrepared,
  makeRegistry,
} from "./helpers";

const EMPTY = EMPTY_STRUCTURED_CONTENT;

function registersFullToolDefinition() {
  const tool = createDsAsrTool();
  expect(tool.name).toBe("ds_asr");
  expect(tool.label).toBe("DeepSeek ASR");
  expect(tool.defaultActive).toBe(true);
  expect(tool.parameters).toBe(DS_ASR_PARAMS);
  expect(tool.outputSchema).toBe(DS_ASR_OUTPUT_SCHEMA);
  expect(tool.description).toContain("temporary Markdown");
  expect(tool.description).toContain("untrusted");
  expect(tool.promptSnippet).toContain("DeepSeek ASR");
  expect(tool.promptGuidelines?.join("\n")).toContain("ds_asr");
  expect(tool.promptGuidelines?.join("\n")).toContain("read");
  expect(tool.promptGuidelines?.join("\n")).toContain("Total Lines");
  expect(tool.promptGuidelines?.join("\n")).toContain("8 MiB");
  expect(JSON.stringify(tool.parameters)).toContain("path");
}

function validatesRawResponseAgainstOutputSchema() {
  expect(Check(DS_ASR_OUTPUT_SCHEMA, makeAsrResponse())).toBe(true);
  expect(Check(DS_ASR_OUTPUT_SCHEMA, EMPTY)).toBe(true);
  expect(Check(DS_ASR_OUTPUT_SCHEMA, null)).toBe(false);
  expect(Check(DS_ASR_OUTPUT_SCHEMA, { ...makeAsrResponse(), text: 42 })).toBe(false);
  expect(Check(DS_ASR_OUTPUT_SCHEMA, { ...makeAsrResponse(), duration_ms: -1 })).toBe(false);
}

async function usesDefaultRuntimeForInvalidParams() {
  const tool = createDsAsrTool();
  const { registry } = makeRegistry();
  const result = await tool.execute(
    "call-invalid-default",
    hostCast({ path: 42 }),
    undefined,
    undefined,
    makeAsrContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(firstText(result)).toContain("path must be a string");
  expect(result.structuredContent).toEqual(EMPTY);
}

async function returnsFormattedContentAndStableDetails() {
  const response = makeAsrResponse();
  const fetchMock = vi.fn<typeof asrDeepSeek>(() => Promise.resolve(response));
  const prepareMock = vi.fn<typeof prepareAsrOutput>(() => Promise.resolve(makePrepared(response)));
  const { registry } = makeRegistry();
  const tool = createDsAsrTool(makeDeps({ fetch: fetchMock, prepare: prepareMock }));
  const result = await tool.execute(
    "call-success",
    { path: "speech.wav" },
    undefined,
    undefined,
    makeAsrContext(registry),
  );
  expect(firstText(result)).toBe("formatted ASR result");
  expect(detailsOf(result).path).toContain("speech.wav");
  expect(result.structuredContent).toEqual(response);
  expect(Check(DS_ASR_OUTPUT_SCHEMA, result.structuredContent)).toBe(true);
  expect(result.isError).not.toBe(true);
  expect(JSON.stringify(result)).not.toContain("resolved-key");
  const request = fetchMock.mock.calls[0]?.[0];
  expect(request?.path).toContain("speech.wav");
  expect(request?.filename).toBe("speech.wav");
  expect(prepareMock).toHaveBeenCalledWith(request, response, {});
}

async function mapsMissingCredentialsToErrorResult() {
  const { registry } = makeRegistry({ auth: "unresolved" });
  const fetchMock = vi.fn<typeof asrDeepSeek>(() => Promise.resolve(makeAsrResponse()));
  const tool = createDsAsrTool(makeDeps({ fetch: fetchMock }));
  const result = await tool.execute(
    "call-no-credentials",
    { path: "speech.wav" },
    undefined,
    undefined,
    makeContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(result.structuredContent).toEqual(EMPTY);
  expect(firstText(result)).toContain("installed but unavailable");
  expect(detailsOf(result).error).toContain("Pi did not resolve credentials");
  expect(fetchMock).not.toHaveBeenCalled();
}

async function mapsClientErrorsToErrorResult() {
  const fetchMock = vi.fn<typeof asrDeepSeek>(() =>
    Promise.reject(new DeepSeekToolError("provider unavailable", "network")),
  );
  const { registry } = makeRegistry();
  const tool = createDsAsrTool(makeDeps({ fetch: fetchMock }));
  const result = await tool.execute(
    "call-client-error",
    { path: "speech.wav" },
    undefined,
    undefined,
    makeAsrContext(registry),
  );
  expect(result.isError).toBe(true);
  expect(result.structuredContent).toEqual(EMPTY);
  expect(firstText(result)).toBe("provider unavailable");
  expect(detailsOf(result).error).toBe("provider unavailable");
}

function validatesDetails() {
  const details = makeDetails();
  expect(isAsrToolDetails(details)).toBe(true);
  expect(isAsrToolDetails(makeDetails({ contentPath: "/tmp/transcript.md" }))).toBe(true);
  const malformed: readonly unknown[] = [
    null,
    {},
    { ...details, path: 42 },
    { ...details, filename: 42 },
    { ...details, requestId: 42 },
    { ...details, durationMs: "1" },
    { ...details, summary: 42 },
    { ...details, contentPath: 42 },
  ];
  for (const value of malformed) {
    expect(isAsrToolDetails(value)).toBe(false);
  }
  expect(sanitizeDetails()).toEqual(createErrorDetails("", "No ASR details available."));
  expect(sanitizeDetails(details)).toBe(details);
}

describe("ds_asr tool definition and schema", () => {
  it("registers the full tool definition", registersFullToolDefinition);
  it("validates raw ASR responses against outputSchema", validatesRawResponseAgainstOutputSchema);
});

describe("ds_asr execution", () => {
  it("uses the default runtime and rejects invalid params", usesDefaultRuntimeForInvalidParams);
  it("returns formatted content and stable details", returnsFormattedContentAndStableDetails);
  it("maps missing credentials to an isError result", mapsMissingCredentialsToErrorResult);
  it("maps client errors to an isError result", mapsClientErrorsToErrorResult);
  it("validates and sanitizes tool details", validatesDetails);
});
