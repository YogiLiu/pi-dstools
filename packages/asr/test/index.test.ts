import { describe, expect, it, vi } from "vitest";

import asrExtension from "../extensions/index";
import { hostCast } from "./helpers";

function registersThroughDefaultEntryPoint() {
  const registerTool = vi.fn<(tool: unknown) => void>();
  asrExtension(hostCast({ registerTool }));
  expect(registerTool).toHaveBeenCalledTimes(1);
  expect(registerTool).toHaveBeenCalledWith(expect.objectContaining({ name: "ds_asr" }));
}

describe("default Pi integration", () => {
  it(
    "registers ds_asr through the default extension entry point",
    registersThroughDefaultEntryPoint,
  );
});
