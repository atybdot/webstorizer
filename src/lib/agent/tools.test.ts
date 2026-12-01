import { describe, expect, it, vi } from "vite-plus/test";

import { initialAdjustments } from "../presets";
import {
  createWorkbenchTools,
  mergeSettings,
  type AgentResult,
  type AgentState,
  type WorkbenchAgentApi,
} from "./tools";

const sampleResult: AgentResult = {
  ok: true,
  image: {
    name: "logo.png",
    width: 900,
    height: 900,
    source_width: 900,
    source_height: 900,
    scaled: false,
  },
  settings: {
    preset: "logo",
    colors: 12,
    detail: 2,
    smoothing: 3,
    remove_background: false,
  },
  result: {
    colors: ["#111111", "#ffffff"],
    detected_category: "screenshot",
    elapsed_ms: 420,
    svg_bytes: 2048,
    svg_url: "blob:test",
    paths: 4,
    threads: 8,
  },
  svg: "<svg></svg>",
};

const sampleState: AgentState = {
  has_image: true,
  status: "done",
  image: sampleResult.image,
  settings: sampleResult.settings,
  result: {
    colors: 2,
    bytes: 2048,
    elapsed_ms: 420,
    svg_url: "blob:test",
    detected_category: "screenshot",
    threads: 8,
  },
  threads: 8,
  cross_origin_isolated: true,
};

function mockApi(overrides: Partial<WorkbenchAgentApi> = {}): WorkbenchAgentApi {
  return {
    vectorize: vi.fn(async () => sampleResult),
    revectorize: vi.fn(async () => sampleResult),
    state: vi.fn(() => sampleState),
    svg: vi.fn(() => ({ name: "logo.svg", bytes: 2048, svg: "<svg></svg>" })),
    clear: vi.fn(),
    ...overrides,
  };
}

describe("workbench agent tools", () => {
  it("exposes the five webmcp tools", () => {
    const tools = createWorkbenchTools(mockApi());
    expect(tools.map((tool) => tool.name)).toEqual([
      "vectorize_image",
      "revectorize",
      "get_state",
      "get_svg",
      "clear_image",
    ]);
    expect(tools[0].inputSchema.required).toEqual(["image_url"]);
  });

  it("passes the image and parsed settings to the app", async () => {
    const api = mockApi();
    const tools = createWorkbenchTools(api);
    const vectorize = tools.find((tool) => tool.name === "vectorize_image");

    const result = await vectorize?.execute({
      image_url: "https://example.com/logo.png",
      preset: "logo",
      colors: 9,
      detail: 4,
      smoothing: 1,
      remove_background: true,
    });

    expect(api.vectorize).toHaveBeenCalledWith("https://example.com/logo.png", {
      preset: "logo",
      colors: 9,
      detail: 4,
      smoothing: 1,
      remove_background: true,
    });
    expect(result).toEqual(sampleResult);
  });

  it("returns an error object instead of throwing on a bad setting", async () => {
    const api = mockApi();
    const tools = createWorkbenchTools(api);
    const vectorize = tools.find((tool) => tool.name === "vectorize_image");

    const result = await vectorize?.execute({
      image_url: "https://example.com/logo.png",
      colors: 200,
    });

    expect(result).toEqual({ ok: false, error: "colors must be an integer from 2 to 32." });
    expect(api.vectorize).not.toHaveBeenCalled();
  });

  it("returns an error when there is no svg yet", async () => {
    const api = mockApi({ svg: () => null });
    const tools = createWorkbenchTools(api);
    const getSvg = tools.find((tool) => tool.name === "get_svg");

    expect(await getSvg?.execute({})).toEqual({
      ok: false,
      error: "No SVG yet. Call vectorize_image first.",
    });
  });

  it("clears the page", async () => {
    const api = mockApi();
    const tools = createWorkbenchTools(api);
    await tools.find((tool) => tool.name === "clear_image")?.execute({});
    expect(api.clear).toHaveBeenCalledOnce();
  });
});

describe("mergeSettings", () => {
  it("keeps current values when the preset does not change", () => {
    const current = { ...initialAdjustments("logo"), colors: 9 };
    const next = mergeSettings({ colors: 7 }, current);
    expect(next.preset).toBe("logo");
    expect(next.colors).toBe(7);
    expect(next.detail).toBe(current.detail);
  });

  it("seeds from the new preset when it changes", () => {
    const current = initialAdjustments("logo");
    const next = mergeSettings({ preset: "photo" }, current);
    expect(next.preset).toBe("photo");
    expect(next.colors).toBe(initialAdjustments("photo").colors);
    expect(next.smoothing).toBe(initialAdjustments("photo").smoothing);
  });
});
