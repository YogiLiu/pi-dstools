import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import ttsExtension from "../src/index";

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- ExtensionAPI is a mutable host interface
export default function (pi: ExtensionAPI) {
  ttsExtension(pi);
}
