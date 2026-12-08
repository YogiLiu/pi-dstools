import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import ttsExtension from "@pi-dstools/tts";

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- ExtensionAPI is a mutable host interface
export default function (pi: ExtensionAPI) {
  ttsExtension(pi);
}
