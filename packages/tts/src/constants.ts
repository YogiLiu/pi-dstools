export const MAX_TTS_REQUEST_BYTES = 64 * 1024;
export const TTS_VOICES = ["stella", "tide"] as const;
export const TTS_FORMATS = ["wav", "pcm"] as const;
export const DEFAULT_TTS_VOICE = "stella" as const;
export const DEFAULT_TTS_FORMAT = "wav" as const;
export const DEFAULT_TTS_FILTER_MARKDOWN = true as const;
export const TTS_CONTENT_TYPES = {
  wav: "audio/wav",
  pcm: "audio/pcm",
} as const;
