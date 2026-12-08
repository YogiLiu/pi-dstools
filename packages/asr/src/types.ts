import type { ClientOptions, RetryProgress } from "@pi-dstools/deepseek";

export interface DeepSeekAsrInput {
  readonly path: string;
}

export interface NormalizedAsrRequest {
  readonly path: string;
  readonly filename: string;
}

export interface AsrFileStats {
  readonly size: number;
  readonly isFile: () => boolean;
}

export interface AsrFileSystem {
  readonly stat: (path: string) => Promise<AsrFileStats>;
  readonly readFile: (path: string) => Promise<readonly number[]>;
}

export interface AsrClientOptions extends ClientOptions {
  readonly fileSystem?: AsrFileSystem;
}

export type DeepSeekAsrResponse = {
  readonly request_id: string;
  readonly text: string;
  readonly duration_ms: number;
};

export interface AsrToolDetails {
  readonly path: string;
  readonly filename: string;
  readonly requestId: string;
  readonly durationMs: number;
  readonly summary: string;
  readonly contentPath?: string;
  readonly totalLines?: number;
  readonly error?: string;
  readonly retry?: RetryProgress;
}

export interface PreparedAsrOutput {
  readonly contentText: string;
  readonly details: AsrToolDetails;
  readonly structuredContent: DeepSeekAsrResponse;
}
