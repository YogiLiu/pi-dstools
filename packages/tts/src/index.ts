import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { createDsTtsTool } from "./tool";

export { createDsTtsTool } from "./tool";
export type { DsTtsDependencies } from "./tool";

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- ExtensionAPI is a mutable host interface
export default function (pi: ExtensionAPI) {
  pi.registerTool(createDsTtsTool());
}
