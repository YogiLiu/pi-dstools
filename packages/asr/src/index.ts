import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { createDsAsrTool } from "./tool";

export { createDsAsrTool } from "./tool";
export type { DsAsrDependencies } from "./tool";

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- ExtensionAPI is a mutable host interface
export default function (pi: ExtensionAPI) {
  pi.registerTool(createDsAsrTool());
}
