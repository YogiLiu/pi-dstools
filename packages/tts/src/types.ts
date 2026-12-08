import type { ClientOptions, RetryProgress } from "@pi-dstools/deepseek";

import { TTS_FORMATS, TTS_VOICES } from "./constants";

export type TtsVoice = (typeof TTS_VOICES)[number];
export type TtsFormat = (typeof TTS_FORMATS)[number];

export interface DeepSeekTtsInput {
  readonly text: string;
  readonly voice_id?: TtsVoice;
  readonly format?: TtsFormat;
  readonly filter_markdown?: boolean;
  readonly output_path?: string;
}

export interface NormalizedTtsRequest {
  readonly text: string;
  readonly voiceId: TtsVoice;
  readonly format: TtsFormat;
  readonly filterMarkdown: boolean;
  readonly outputPath?: string;
}

export interface TtsAudioSink {
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- Uint8Array is a mutable Node host type
  readonly write: (chunk: Readonly<Uint8Array>) => Promise<void>;
  readonly finish: () => Promise<void>;
  readonly discard: () => Promise<void>;
}

export interface TtsFileSystem {
  readonly mkdir: (path: string, options: { readonly recursive: true }) => Promise<void>;
  readonly open: (path: string) => Promise<TtsAudioSink>;
}

export interface TtsClientOptions extends ClientOptions {
  readonly tmpdir?: () => string;
  readonly uuid?: () => string;
  readonly fileSystem?: TtsFileSystem;
}

export type DeepSeekTtsResponse = {
  readonly path: string;
  readonly filename: string;
  readonly format: TtsFormat;
  readonly voiceId: TtsVoice;
  readonly byteCount: number;
  readonly textLength: number;
};

export interface TtsToolDetails {
  readonly text: string;
  readonly path: string;
  readonly format: TtsFormat;
  readonly voiceId: TtsVoice;
  readonly byteCount: number;
  readonly error?: string;
  readonly retry?: RetryProgress;
}

export interface PreparedTtsOutput {
  readonly contentText: string;
  readonly details: TtsToolDetails;
  readonly structuredContent: DeepSeekTtsResponse;
}
