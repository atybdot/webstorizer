export type Model = "clipart" | "photo" | "sketch" | "drawing";

export type Algorithm =
  | "overlap"
  | "merge"
  | "no_overlap"
  | "single"
  | "stroked_single"
  | "border"
  | "contour"
  | "centerline";

export type DeAntialiasing = "off" | "min" | "low" | "mid" | "high" | "max" | "smart";

export type NoiseReduction = "off" | "low" | "high";

export type GradientFit = "auto" | "on" | "off";

export type SortMode =
  | "by_brightness_asc"
  | "by_brightness_desc"
  | "by_area_desc"
  | "by_area_asc"
  | "by_color_asc"
  | "by_color_desc";

export interface ColorGroup {
  /** Hex string such as `#1d3fbf`. The engine serialises `Rgb8` this way. */
  fill: string;
  area_pct: number;
  pixel_count: number;
  enabled: boolean;
}
export interface VectorizeConfig {
  /** Partial view of the engine config. The Rust struct fills in defaults. */
  model?: Model;
  algorithm?: Algorithm;
  overlap_px?: number;
  roundness?: number;
  min_area?: number;
  tolerance?: number;
  max_colors?: number | null;
  deantialiasing?: DeAntialiasing;
  noise_reduction?: NoiseReduction;
  upscale_2x?: boolean;
  upscale_4x?: boolean;
  blur_filter?: number;
  step_filter?: number;
  circle_detection?: boolean;
  alpha_threshold?: number;
  remove_background?: boolean;
  background_threshold?: number;
  fit_gradients?: boolean;
  gradient_fit?: GradientFit;
  accent_recovery?: boolean;
  mrf_denoise?: boolean;
  sort?: SortMode;
  target_max_bytes?: number | null;
}

export interface VectorDocument {
  width: number;
  height: number;
  viewbox: string;
  svg: string;
}

export interface EngineTimings {
  preprocess_ms: number;
  quantize_ms: number;
  topology_ms: number;
  vectorize_ms: number;
  total_ms: number;
}

export interface VectorizeResult {
  document: VectorDocument;
  colors: ColorGroup[];
  paint_by_numbers_labels: unknown[];
  detected_category: string | null;
  timings: EngineTimings;
}

export interface EngineRequest {
  id: number;
  bytes: ArrayBuffer;
  config: VectorizeConfig;
}

export type EngineResponse =
  | {
      id: number;
      ok: true;
      result: VectorizeResult;
      elapsedMs: number;
      threads: number;
    }
  | {
      id: number;
      ok: false;
      error: string;
      elapsedMs: number;
      threads: number;
    };
