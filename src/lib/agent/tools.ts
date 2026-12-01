import { initialAdjustments, type Adjustments, type PresetId } from "../presets";

export interface AgentSettings {
  preset?: PresetId;
  colors?: number;
  detail?: number;
  smoothing?: number;
  remove_background?: boolean;
}

export interface AgentImage {
  name: string;
  width: number;
  height: number;
  source_width: number;
  source_height: number;
  scaled: boolean;
}

export interface AgentResult {
  ok: true;
  image: AgentImage;
  settings: Required<AgentSettings>;
  result: {
    colors: string[];
    detected_category: string | null;
    elapsed_ms: number;
    svg_bytes: number;
    svg_url: string;
    paths: number;
    threads: number;
  };
  svg?: string;
  note?: string;
}

export interface AgentState {
  has_image: boolean;
  status: string;
  image: AgentImage | null;
  settings: Required<AgentSettings>;
  result: {
    colors: number;
    bytes: number;
    elapsed_ms: number;
    svg_url: string | null;
    detected_category: string | null;
    threads: number | null;
  } | null;
  threads: number | null;
  cross_origin_isolated: boolean;
}

export interface WorkbenchAgentApi {
  vectorize: (imageUrl: string, settings: AgentSettings) => Promise<AgentResult>;
  revectorize: (settings: AgentSettings) => Promise<AgentResult>;
  state: () => AgentState;
  svg: () => { name: string; bytes: number; svg: string } | null;
  clear: () => void;
}

export interface AgentTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: {
    readOnlyHint?: boolean;
    untrustedContentHint?: boolean;
    consequentialHint?: boolean;
  };
  execute: (input: unknown, context?: { signal?: AbortSignal }) => Promise<unknown>;
}

const PRESETS = ["auto", "logo", "photo", "line"] as const;

function fail(error: unknown): { ok: false; error: string } {
  return {
    ok: false,
    error: error instanceof Error ? error.message : "Something went wrong.",
  };
}

function record(input: unknown): Record<string, unknown> {
  return input && typeof input === "object" ? (input as Record<string, unknown>) : {};
}

function preset(value: unknown): PresetId | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || !PRESETS.includes(value as PresetId)) {
    throw new Error(`preset must be one of ${PRESETS.join(", ")}.`);
  }
  return value as PresetId;
}

function integer(value: unknown, name: string, min: number, max: number): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer from ${min} to ${max}.`);
  }
  return value;
}

function boolean(value: unknown, name: string): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "boolean") {
    throw new Error(`${name} must be true or false.`);
  }
  return value;
}

function settingsFrom(input: unknown): AgentSettings {
  const raw = record(input);
  return {
    preset: preset(raw.preset),
    colors: integer(raw.colors, "colors", 2, 32),
    detail: integer(raw.detail, "detail", 0, 4),
    smoothing: integer(raw.smoothing, "smoothing", 0, 5),
    remove_background: boolean(raw.remove_background, "remove_background"),
  };
}

const SETTINGS_SCHEMA = {
  preset: {
    type: "string",
    enum: [...PRESETS],
    description: "auto detects the image, logo is flat art, photo keeps tone, line traces strokes.",
  },
  colors: { type: "integer", minimum: 2, maximum: 32 },
  detail: { type: "integer", minimum: 0, maximum: 4, description: "0 is coarse, 4 is exact." },
  smoothing: { type: "integer", minimum: 0, maximum: 5 },
  remove_background: { type: "boolean" },
};

export function createWorkbenchTools(api: WorkbenchAgentApi): AgentTool[] {
  return [
    {
      name: "vectorize_image",
      description:
        "Trace an image into editable SVG in this page, on this device. Fetch the image from a CORS-enabled http(s) URL or a data: URL. Pass settings to shape the result. Returns the palette, size, path count, elapsed time, thread count, a blob URL for the SVG, and the SVG markup when it is under 250 KB.",
      inputSchema: {
        type: "object",
        properties: {
          image_url: {
            type: "string",
            description:
              "http(s) or data: URL of a PNG, JPEG, WebP, GIF, or BMP image. The server must allow CORS.",
          },
          ...SETTINGS_SCHEMA,
        },
        required: ["image_url"],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false },
      execute: async (input, context) => {
        try {
          const raw = record(input);
          if (typeof raw.image_url !== "string" || raw.image_url.length === 0) {
            throw new Error("image_url must be a non-empty string.");
          }
          const onAbort = () => api.clear();
          context?.signal?.addEventListener("abort", onAbort, { once: true });
          try {
            return await api.vectorize(raw.image_url, settingsFrom(input));
          } finally {
            context?.signal?.removeEventListener("abort", onAbort);
          }
        } catch (error) {
          return fail(error);
        }
      },
    },
    {
      name: "revectorize",
      description:
        "Run the current image again with new settings. Use this to compare presets or color counts without downloading the image again.",
      inputSchema: {
        type: "object",
        properties: SETTINGS_SCHEMA,
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false },
      execute: async (input) => {
        try {
          return await api.revectorize(settingsFrom(input));
        } catch (error) {
          return fail(error);
        }
      },
    },
    {
      name: "get_state",
      description:
        "Read the current image, settings, and result without changing anything. Call this before revectorize or get_svg when you are unsure what is loaded.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: async () => {
        try {
          return api.state();
        } catch (error) {
          return fail(error);
        }
      },
    },
    {
      name: "get_svg",
      description:
        "Return the full SVG markup for the current result, plus the suggested file name and byte size.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: async () => {
        try {
          const svg = api.svg();
          if (!svg) {
            throw new Error("No SVG yet. Call vectorize_image first.");
          }
          return { ok: true, ...svg };
        } catch (error) {
          return fail(error);
        }
      },
    },
    {
      name: "clear_image",
      description: "Remove the current image, result, and preview from the page.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: false },
      execute: async () => {
        api.clear();
        return { ok: true };
      },
    },
  ];
}

export function createWindowApi(tools: AgentTool[]) {
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  const call = (name: string, input: unknown) => {
    const tool = byName.get(name);
    if (!tool) {
      return Promise.resolve({ ok: false, error: `${name} is not available.` });
    }
    return tool.execute(input);
  };

  return {
    vectorize: (input: unknown) => call("vectorize_image", input),
    revectorize: (input: unknown) => call("revectorize", input),
    getState: () => call("get_state", {}),
    getSvg: () => call("get_svg", {}),
    clear: () => call("clear_image", {}),
  };
}

export type WindowApi = ReturnType<typeof createWindowApi>;

export function mergeSettings(input: AgentSettings, current: Adjustments): Adjustments {
  const nextPreset = input.preset ?? current.preset;
  const seed = nextPreset === current.preset ? current : initialAdjustments(nextPreset);

  return {
    preset: nextPreset,
    colors: input.colors ?? seed.colors,
    detail: input.detail ?? seed.detail,
    smoothing: input.smoothing ?? seed.smoothing,
    removeBackground: input.remove_background ?? seed.removeBackground,
  };
}
