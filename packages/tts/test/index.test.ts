import { describe, expect, it, vi } from "vitest";

import ttsExtension from "../extensions/index";
import { createDsTtsTool } from "../src/index";
import { hostCast } from "./helpers";

function registersTheTtsTool() {
  const registerTool = vi.fn<(tool: unknown) => void>();
  ttsExtension(hostCast({ registerTool }));
  expect(registerTool).toHaveBeenCalledTimes(1);
  expect(registerTool).toHaveBeenCalledWith(expect.objectContaining({ name: "ds_tts" }));
}

function exposesTheToolFactory() {
  expect(createDsTtsTool().name).toBe("ds_tts");
}

describe("tts package Pi integration", () => {
  it("registers ds_tts through its extension entry point", registersTheTtsTool);
  it("exposes the tool factory", exposesTheToolFactory);
});
