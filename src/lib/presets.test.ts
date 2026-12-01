import { describe, expect, it } from "vite-plus/test";

import { DETAIL_STEPS, buildConfig, findPreset, initialAdjustments } from "./presets";

describe("presets", () => {
  it("seeds slider values from the chosen preset", () => {
    const preset = findPreset("photo");
    const adjustments = initialAdjustments("photo");

    expect(adjustments.preset).toBe("photo");
    expect(adjustments.colors).toBe(preset.colors);
    expect(adjustments.detail).toBe(preset.detail);
    expect(adjustments.removeBackground).toBe(preset.removeBackground);
  });

  it("merges preset settings with slider overrides", () => {
    const config = buildConfig({
      preset: "logo",
      colors: 9,
      detail: 4,
      smoothing: 1,
      removeBackground: true,
    });

    expect(config.model).toBe("clipart");
    expect(config.max_colors).toBe(9);
    expect(config.min_area).toBe(DETAIL_STEPS[4]);
    expect(config.roundness).toBe(1);
    expect(config.remove_background).toBe(true);
  });

  it("falls back to the auto preset for unknown ids", () => {
    // @ts-expect-error unknown preset id
    expect(findPreset("nope").id).toBe("auto");
  });
});
