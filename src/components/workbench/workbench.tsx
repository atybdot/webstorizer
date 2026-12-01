import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Toaster } from "@/components/ui/sonner";
import { Preview, type View } from "@/components/workbench/preview";
import { Settings } from "@/components/workbench/settings";
import { useVectorizer, type RunOutcome } from "@/hooks/use-vectorizer";
import {
  createWindowApi,
  createWorkbenchTools,
  mergeSettings,
  type AgentResult,
  type AgentSettings,
  type AgentState,
} from "@/lib/agent/tools";
import { registerWorkbenchTools } from "@/lib/agent/webmcp";
import { downloadSvg, type PreparedImage } from "@/lib/image";
import { buildConfig, initialAdjustments, type Adjustments, type PresetId } from "@/lib/presets";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/bmp";
const INLINE_SVG_LIMIT = 250_000;

type RunSuccess = Extract<RunOutcome, { ok: true }>;

function imageSummary(image: PreparedImage) {
  return {
    name: image.name,
    width: image.width,
    height: image.height,
    source_width: image.sourceWidth,
    source_height: image.sourceHeight,
    scaled: image.scaled,
  };
}

function settingsSummary(settings: Adjustments) {
  return {
    preset: settings.preset,
    colors: settings.colors,
    detail: settings.detail,
    smoothing: settings.smoothing,
    remove_background: settings.removeBackground,
  };
}

function summarize(outcome: RunSuccess, image: PreparedImage, settings: Adjustments): AgentResult {
  const svg = outcome.result.document.svg;
  const base: AgentResult = {
    ok: true,
    image: imageSummary(image),
    settings: settingsSummary(settings),
    result: {
      colors: outcome.result.colors.map((color) => color.fill),
      detected_category: outcome.result.detected_category,
      elapsed_ms: Math.round(outcome.elapsedMs),
      svg_bytes: svg.length,
      svg_url: outcome.svgUrl,
      paths: (svg.match(/<path/g) ?? []).length,
      threads: outcome.threads,
    },
  };

  if (svg.length <= INLINE_SVG_LIMIT) {
    return { ...base, svg };
  }

  return {
    ...base,
    note: `The SVG is ${Math.round(svg.length / 1024)} KB. Call get_svg for the full markup.`,
  };
}

function fileNameFor(url: URL, type: string): string {
  const last = url.pathname.split("/").filter(Boolean).pop() ?? "";
  const decoded = last ? decodeURIComponent(last) : "";
  if (decoded.includes(".")) {
    return decoded;
  }
  const extension = type.split("/")[1]?.replace("jpeg", "jpg") ?? "png";
  return `image.${extension}`;
}

export function Workbench() {
  const {
    image,
    result,
    svgUrl,
    status,
    error,
    lastMs,
    threads,
    lastConfigKey,
    load,
    run,
    cancel,
    clear,
  } = useVectorizer();

  const [adjustments, setAdjustments] = useState<Adjustments>(() => initialAdjustments());
  const [view, setView] = useState<View>("original");
  const [dragging, setDragging] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [copied, setCopied] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const hadResult = useRef(false);
  const copiedTimer = useRef<number | null>(null);
  const live = useRef({ image, result, svgUrl, status, lastMs, threads, adjustments });

  useEffect(() => {
    live.current = { image, result, svgUrl, status, lastMs, threads, adjustments };
  }, [image, result, svgUrl, status, lastMs, threads, adjustments]);

  const config = useMemo(() => buildConfig(adjustments), [adjustments]);
  const configKey = useMemo(() => JSON.stringify(config), [config]);
  const running = status === "running";
  const canRun = Boolean(image) && !running && !preparing;
  const dirty = Boolean(result) && lastConfigKey !== configKey;

  const shortcut = useMemo(() => {
    const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);
    return mac ? "⌘↵" : "Ctrl ↵";
  }, []);

  const label = preparing
    ? "Loading"
    : running
      ? "Tracing"
      : result
        ? dirty
          ? "Apply changes"
          : "Vectorize again"
        : "Vectorize";

  useEffect(() => {
    if (result && !hadResult.current) {
      setView("vector");
    }
    hadResult.current = Boolean(result);
  }, [result]);

  useEffect(() => {
    const prevent = (event: DragEvent) => event.preventDefault();
    window.addEventListener("dragover", prevent);
    window.addEventListener("drop", prevent);
    return () => {
      window.removeEventListener("dragover", prevent);
      window.removeEventListener("drop", prevent);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copiedTimer.current) {
        window.clearTimeout(copiedTimer.current);
      }
    };
  }, []);

  const accept = useCallback(
    async (file: File) => {
      setDragging(false);
      setPreparing(true);
      setView("original");
      try {
        await load(file);
        setPreparing(false);
        await run(config);
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "That image could not be loaded";
        toast.error(message);
      } finally {
        setPreparing(false);
      }
    },
    [load, run, config],
  );

  const handleRun = useCallback(() => {
    if (!canRun) {
      return;
    }
    void run(config);
  }, [canRun, run, config]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        handleRun();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRun]);

  const choose = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const onPreset = useCallback((id: PresetId) => {
    setAdjustments(initialAdjustments(id));
  }, []);

  const onReset = useCallback(() => {
    setAdjustments(initialAdjustments());
  }, []);

  const onCopy = useCallback(async () => {
    if (!result) {
      return;
    }
    try {
      await navigator.clipboard.writeText(result.document.svg);
      setCopied(true);
      toast.success("SVG copied");
      if (copiedTimer.current) {
        window.clearTimeout(copiedTimer.current);
      }
      copiedTimer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Clipboard is blocked. Download the file instead.");
    }
  }, [result]);

  const onDownload = useCallback(() => {
    if (!result) {
      return;
    }
    downloadSvg(result.document.svg, image?.name ?? "vector");
  }, [result, image]);

  const describeState = useCallback((): AgentState => {
    const current = live.current;
    return {
      has_image: Boolean(current.image),
      status: current.status,
      image: current.image ? imageSummary(current.image) : null,
      settings: settingsSummary(current.adjustments),
      result: current.result
        ? {
            colors: current.result.colors.length,
            bytes: current.result.document.svg.length,
            elapsed_ms: Math.round(current.lastMs ?? 0),
            svg_url: current.svgUrl,
            detected_category: current.result.detected_category,
            threads: current.threads,
          }
        : null,
      threads: current.threads,
      cross_origin_isolated: window.crossOriginIsolated,
    };
  }, []);

  const readSvg = useCallback(() => {
    const current = live.current;
    if (!current.result) {
      return null;
    }
    return {
      name: `${(current.image?.name ?? "vector").replace(/\.[^.]+$/, "")}.svg`,
      bytes: current.result.document.svg.length,
      svg: current.result.document.svg,
    };
  }, []);

  const vectorizeUrl = useCallback(
    async (imageUrl: string, settings: AgentSettings) => {
      if (live.current.status === "running") {
        throw new Error("A run is already in progress. Call get_state, then try again.");
      }

      let url: URL;
      try {
        url = new URL(imageUrl, window.location.href);
      } catch {
        throw new Error("image_url is not a valid URL.");
      }

      if (!["http:", "https:", "data:", "blob:"].includes(url.protocol)) {
        throw new Error("image_url must use http, https, data, or blob.");
      }

      let response: Response;
      try {
        response = await fetch(url, { mode: "cors", credentials: "omit" });
      } catch {
        throw new Error("Could not fetch the image. The URL must allow CORS, or pass a data: URL.");
      }

      if (!response.ok) {
        throw new Error(`Image fetch failed with HTTP ${response.status}.`);
      }

      const blob = await response.blob();
      const type = (blob.type || response.headers.get("content-type") || "").split(";")[0].trim();

      if (!type.startsWith("image/")) {
        throw new Error("The URL did not return an image.");
      }

      const next = mergeSettings(settings, live.current.adjustments);
      setAdjustments(next);
      setView("original");

      const prepared = await load(new File([blob], fileNameFor(url, type), { type }));
      const outcome = await run(buildConfig(next));

      if (!outcome.ok) {
        throw new Error(outcome.error);
      }

      live.current = {
        ...live.current,
        image: prepared,
        result: outcome.result,
        svgUrl: outcome.svgUrl,
        status: "done",
        lastMs: outcome.elapsedMs,
        threads: outcome.threads,
        adjustments: next,
      };

      return summarize(outcome, prepared, next);
    },
    [load, run],
  );

  const revectorize = useCallback(
    async (settings: AgentSettings) => {
      const current = live.current;
      if (!current.image) {
        throw new Error("No image loaded. Call vectorize_image first.");
      }
      if (current.status === "running") {
        throw new Error("A run is already in progress. Call get_state, then try again.");
      }

      const next = mergeSettings(settings, current.adjustments);
      setAdjustments(next);

      const outcome = await run(buildConfig(next));
      if (!outcome.ok) {
        throw new Error(outcome.error);
      }

      live.current = {
        ...live.current,
        image: current.image,
        result: outcome.result,
        svgUrl: outcome.svgUrl,
        status: "done",
        lastMs: outcome.elapsedMs,
        threads: outcome.threads,
        adjustments: next,
      };

      return summarize(outcome, current.image, next);
    },
    [run],
  );

  useEffect(() => {
    const tools = createWorkbenchTools({
      vectorize: vectorizeUrl,
      revectorize,
      state: describeState,
      svg: readSvg,
      clear,
    });

    const unregister = registerWorkbenchTools(tools);
    window.webstorizer = createWindowApi(tools);

    return () => {
      unregister();
      delete window.webstorizer;
    };
  }, [clear, describeState, readSvg, revectorize, vectorizeUrl]);

  return (
    <>
      <div className="workbench-grid">
        <div
          className="relative"
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setDragging(false);
            }
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files[0];
            if (file) {
              void accept(file);
            }
          }}
        >
          <Preview
            image={image}
            result={result}
            svgUrl={svgUrl}
            status={status}
            view={view}
            dragging={dragging}
            copied={copied}
            elapsedMs={lastMs}
            onViewChange={setView}
            onPick={choose}
            onReplace={choose}
            onClear={clear}
            onCancel={cancel}
            onCopy={onCopy}
            onDownload={onDownload}
          />
        </div>

        <div className="lg:sticky lg:top-20">
          <Settings
            adjustments={adjustments}
            result={result}
            running={running || preparing}
            canRun={canRun}
            dirty={dirty}
            error={error}
            label={label}
            shortcut={shortcut}
            threads={threads}
            onChange={setAdjustments}
            onPreset={onPreset}
            onReset={onReset}
            onRun={handleRun}
          />
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void accept(file);
          }
        }}
      />

      <Toaster position="bottom-right" offset={{ bottom: 20, right: 20 }} />
    </>
  );
}
