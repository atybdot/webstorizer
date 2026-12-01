import type { VectorizeConfig } from "./engine/types";

export type PresetId = "auto" | "logo" | "photo" | "line";

export interface Preset {
  id: PresetId;
  label: string;
  hint: string;
  config: VectorizeConfig;
  detail: number;
  smoothing: number;
  colors: number;
  removeBackground: boolean;
}

export const DETAIL_STEPS = [64, 32, 16, 8, 2] as const;
export const DETAIL_LABELS = ["Coarse", "Simple", "Balanced", "Detailed", "Exact"] as const;
export const SMOOTHING_LABELS = ["Sharp", "Crisp", "Soft", "Smooth", "Round", "Fluid"] as const;

export const DEFAULT_DETAIL = 2;
export const DEFAULT_SMOOTHING = 3;
export const DEFAULT_COLORS = 16;

export const PRESETS: Preset[] = [
  {
    id: "auto",
    label: "Auto",
    hint: "Detects the image and picks a method.",
    config: {},
    detail: DEFAULT_DETAIL,
    smoothing: DEFAULT_SMOOTHING,
    colors: DEFAULT_COLORS,
    removeBackground: false,
  },
  {
    id: "logo",
    label: "Logo",
    hint: "Flat shapes, few colors, crisp edges.",
    config: {
      model: "clipart",
      algorithm: "overlap",
      tolerance: 18,
      deantialiasing: "smart",
    },
    detail: 2,
    smoothing: 3,
    colors: 12,
    removeBackground: false,
  },
  {
    id: "photo",
    label: "Photo",
    hint: "Continuous tone, more colors, smaller shapes.",
    config: {
      model: "photo",
      algorithm: "no_overlap",
      tolerance: 12,
      deantialiasing: "off",
      noise_reduction: "low",
    },
    detail: 3,
    smoothing: 4,
    colors: 24,
    removeBackground: false,
  },
  {
    id: "line",
    label: "Line art",
    hint: "Sketches and ink, traced along the stroke.",
    config: {
      model: "sketch",
      algorithm: "centerline",
      tolerance: 10,
      deantialiasing: "smart",
    },
    detail: 3,
    smoothing: 2,
    colors: 4,
    removeBackground: true,
  },
];

export function findPreset(id: PresetId): Preset {
  return PRESETS.find((preset) => preset.id === id) ?? PRESETS[0];
}

export interface Adjustments {
  preset: PresetId;
  colors: number;
  detail: number;
  smoothing: number;
  removeBackground: boolean;
}

export function buildConfig(adjustments: Adjustments): VectorizeConfig {
  const preset = findPreset(adjustments.preset);
  return {
    ...preset.config,
    max_colors: adjustments.colors,
    min_area: DETAIL_STEPS[adjustments.detail],
    roundness: adjustments.smoothing,
    remove_background: adjustments.removeBackground,
  };
}

export function initialAdjustments(presetId: PresetId = "auto"): Adjustments {
  const preset = findPreset(presetId);
  return {
    preset: preset.id,
    colors: preset.colors,
    detail: preset.detail,
    smoothing: preset.smoothing,
    removeBackground: preset.removeBackground,
  };
}
