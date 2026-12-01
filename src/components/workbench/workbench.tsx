import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Toaster } from "@/components/ui/sonner";
import { Preview, type View } from "@/components/workbench/preview";
import { Settings } from "@/components/workbench/settings";
import { useVectorizer } from "@/hooks/use-vectorizer";
import { downloadSvg } from "@/lib/image";
import { buildConfig, initialAdjustments, type Adjustments, type PresetId } from "@/lib/presets";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/bmp";

export function Workbench() {
  const { image, result, svgUrl, status, error, lastMs, lastConfigKey, load, run, cancel, clear } =
    useVectorizer();

  const [adjustments, setAdjustments] = useState<Adjustments>(() => initialAdjustments());
  const [view, setView] = useState<View>("original");
  const [dragging, setDragging] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [copied, setCopied] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const hadResult = useRef(false);
  const copiedTimer = useRef<number | null>(null);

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
