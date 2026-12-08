import {
  defineTool,
  type AgentToolUpdateCallback,
  type ExtensionToolContext,
  type Theme,
} from "@earendil-works/pi-coding-agent";
import { Markdown, Text } from "@earendil-works/pi-tui";
import type { Static } from "typebox";

import {
  isRecord,
  prepareDeepSeekToolCall,
  retryMessage,
  toMarkdownTheme,
  toUserMessage,
  truncateText,
  type RetryEvent,
  type RetryProgress,
  type ToolIdentity,
} from "@pi-dstools/deepseek";

import { normalizeTtsInput, ttsDeepSeek } from "./client";
import { DEFAULT_TTS_FORMAT, DEFAULT_TTS_VOICE } from "./constants";
import { formatTtsForTui } from "./format";
import { EMPTY_STRUCTURED_CONTENT, createErrorDetails, prepareTtsOutput } from "./output";
import { DS_TTS_OUTPUT_SCHEMA, DS_TTS_PARAMS } from "./schemas";
import type { TtsClientOptions, TtsToolDetails } from "./types";

const IDENTITY: ToolIdentity = { toolName: "ds_tts", apiName: "TTS" };
const DESCRIPTION =
  "Convert text to speech with DeepSeek's TTS API. The audio is saved to a local WAV or PCM file whose absolute path is returned; audio cannot be returned inline to the model. Choose a voice, format, Markdown filtering, and an optional output path. Existing files are not overwritten.";
const PROMPT_SNIPPET = "Convert text to speech with DeepSeek TTS";
const PROMPT_GUIDELINES = [
  "Use ds_tts when the user asks to read text aloud or generate speech audio.",
  "Report the returned audio file path to the user; audio is binary and must not be read as text or invented.",
  "Use output_path for a caller-chosen destination; relative paths resolve against the current working directory and a leading @ is normalized.",
];

export interface DsTtsDependencies {
  readonly fetch?: typeof ttsDeepSeek;
  readonly prepare?: typeof prepareTtsOutput;
  readonly clientOptions?: TtsClientOptions;
}

interface TtsRuntime {
  readonly normalize: typeof normalizeTtsInput;
  readonly fetch: typeof ttsDeepSeek;
  readonly prepare: typeof prepareTtsOutput;
  readonly clientOptions: TtsClientOptions | undefined;
}

function createRuntime(dependencies: DsTtsDependencies): TtsRuntime {
  return {
    normalize: normalizeTtsInput,
    fetch: dependencies.fetch ?? ttsDeepSeek,
    prepare: dependencies.prepare ?? prepareTtsOutput,
    clientOptions: dependencies.clientOptions,
  };
}

function toRetryProgress(event: RetryEvent): RetryProgress {
  return {
    attempt: event.attempt,
    maxRetries: event.maxRetries,
    status: event.status,
  };
}

function retryDetails(text: string, event: RetryEvent): TtsToolDetails {
  return {
    text,
    path: "",
    format: DEFAULT_TTS_FORMAT,
    voiceId: DEFAULT_TTS_VOICE,
    byteCount: 0,
    retry: toRetryProgress(event),
  };
}

function emitRetryUpdate(
  onUpdate: AgentToolUpdateCallback<TtsToolDetails> | undefined,
  text: string,
  event: RetryEvent,
): void {
  if (onUpdate === undefined) return;
  onUpdate({
    content: [{ type: "text" as const, text: retryMessage(event) }],
    details: retryDetails(text, event),
    structuredContent: EMPTY_STRUCTURED_CONTENT,
  });
}

async function executeDsTts(
  runtime: TtsRuntime,
  params: Static<typeof DS_TTS_PARAMS>,
  signal: Readonly<AbortSignal> | undefined,
  onUpdate: AgentToolUpdateCallback<TtsToolDetails> | undefined,
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- ExtensionToolContext is a mutable host interface
  ctx: ExtensionToolContext,
) {
  const text = typeof params.text === "string" ? params.text : "";
  try {
    const request = runtime.normalize(params, ctx.cwd);
    const call = await prepareDeepSeekToolCall(ctx, IDENTITY, signal);
    const clientOptions: TtsClientOptions = {
      ...runtime.clientOptions,
      ...(call.signal === undefined ? {} : { signal: call.signal }),
      onRetry: (event) => {
        emitRetryUpdate(onUpdate, text, event);
      },
    };
    const response = await runtime.fetch(request, call.apiKey, clientOptions);
    const prepared = runtime.prepare(request, response);
    return {
      content: [{ type: "text" as const, text: prepared.contentText }],
      details: prepared.details,
      structuredContent: prepared.structuredContent,
    };
  } catch (error) {
    const message = toUserMessage(error);
    return {
      content: [{ type: "text" as const, text: message }],
      details: createErrorDetails(text, message),
      structuredContent: EMPTY_STRUCTURED_CONTENT,
      isError: true,
    };
  }
}

export function isTtsToolDetails(value: unknown): value is TtsToolDetails {
  return (
    isRecord(value) &&
    typeof value.text === "string" &&
    typeof value.path === "string" &&
    typeof value.format === "string" &&
    typeof value.voiceId === "string" &&
    typeof value.byteCount === "number"
  );
}

export function sanitizeDetails(details?: TtsToolDetails): TtsToolDetails {
  return details ?? createErrorDetails("", "No TTS details available.");
}

function renderDetails(
  details: TtsToolDetails,
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- Theme is a host class with private fields
  theme: Theme,
) {
  if (details.error !== undefined) {
    return new Text(theme.fg("error", `Error: ${details.error}`), 0, 0);
  }
  return new Markdown(
    formatTtsForTui(details),
    0,
    0,
    toMarkdownTheme(theme),
    { color: (value) => theme.fg("dim", value) },
    { preserveOrderedListMarkers: true },
  );
}

export function createDsTtsTool(dependencies: DsTtsDependencies = {}) {
  const runtime = createRuntime(dependencies);
  return defineTool({
    name: "ds_tts",
    label: "DeepSeek TTS",
    description: DESCRIPTION,
    promptSnippet: PROMPT_SNIPPET,
    promptGuidelines: PROMPT_GUIDELINES,
    defaultActive: true,
    parameters: DS_TTS_PARAMS,
    outputSchema: DS_TTS_OUTPUT_SCHEMA,
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- defineTool infers mutable host parameter types
    execute(_toolCallId, params, signal, onUpdate, ctx) {
      return executeDsTts(runtime, params, signal, onUpdate, ctx);
    },
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- defineTool infers Static<TParams> and host Theme
    renderCall(args, theme) {
      const text =
        theme.fg("toolTitle", theme.bold("ds_tts ")) +
        theme.fg("accent", `"${truncateText(typeof args.text === "string" ? args.text : "")}"`);
      return new Text(text, 0, 0);
    },
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- defineTool infers AgentToolResult and host Theme
    renderResult(result, { isPartial }, theme) {
      if (isPartial) {
        const details = isTtsToolDetails(result.details) ? result.details : undefined;
        if (details?.retry !== undefined) {
          return new Text(theme.fg("warning", retryMessage(details.retry)), 0, 0);
        }
        return new Text(theme.fg("warning", "Synthesizing..."), 0, 0);
      }
      const details = sanitizeDetails(
        isTtsToolDetails(result.details) ? result.details : undefined,
      );
      return renderDetails(details, theme);
    },
  });
}
