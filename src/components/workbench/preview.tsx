import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { CheckIcon, CopyIcon, DownloadIcon, ImagePlusIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import type { Status } from "@/hooks/use-vectorizer";
import type { VectorizeResult } from "@/lib/engine/types";
import { formatBytes, formatDuration, plural } from "@/lib/format";
import type { PreparedImage } from "@/lib/image";

export type View = "original" | "vector";

interface PreviewProps {
  image: PreparedImage | null;
  result: VectorizeResult | null;
  svgUrl: string | null;
  status: Status;
  view: View;
  dragging: boolean;
  copied: boolean;
  elapsedMs: number | null;
  onViewChange: (view: View) => void;
  onPick: () => void;
  onReplace: () => void;
  onClear: () => void;
  onCancel: () => void;
  onCopy: () => void;
  onDownload: () => void;
}

function Elapsed() {
  const [ms, setMs] = useState(0);

  useEffect(() => {
    const started = performance.now();
    const timer = window.setInterval(() => setMs(performance.now() - started), 100);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <span className="font-mono text-xs tabular-nums text-muted-foreground">
      {formatDuration(ms)}
    </span>
  );
}

export function Preview({
  image,
  result,
  svgUrl,
  status,
  view,
  dragging,
  copied,
  elapsedMs,
  onViewChange,
  onPick,
  onReplace,
  onClear,
  onCancel,
  onCopy,
  onDownload,
}: PreviewProps) {
  const running = status === "running";

  return (
    <Tabs
      value={view}
      onValueChange={(next) => {
        if (next === "original" || next === "vector") {
          onViewChange(next);
        }
      }}
      className="contents"
    >
      <section className="overflow-hidden rounded-none border bg-card">
        <div className="flex h-12 items-center justify-between gap-3 border-b px-3">
          {image ? (
            <TabsList
              aria-label="Preview mode"
              className="relative grid grid-cols-2 rounded-none border border-border/70 bg-muted p-0.5"
            >
              <TabsIndicator className="preview-indicator absolute inset-y-0.5 rounded-none bg-control shadow-xs transition-transform duration-250 ease-smooth-out" />
              <TabsTab
                value="original"
                className="relative z-10 h-7 rounded-none px-3 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-out-strong aria-selected:text-foreground hover:text-foreground"
              >
                Original
              </TabsTab>
              <TabsTab
                value="vector"
                disabled={!result}
                className="relative z-10 h-7 rounded-none px-3 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-out-strong aria-disabled:opacity-40 disabled:opacity-40 aria-selected:text-foreground hover:text-foreground"
              >
                Vector
              </TabsTab>
            </TabsList>
          ) : (
            <span className="pl-1 text-xs text-muted-foreground">Preview</span>
          )}

          {image ? (
            <div className="flex items-center gap-1">
              <span
                className="hidden font-mono text-xs tabular-nums text-muted-foreground sm:inline"
                title={
                  image.scaled
                    ? `Scaled from ${image.sourceWidth} × ${image.sourceHeight}`
                    : undefined
                }
              >
                {image.width} × {image.height}
                {image.scaled ? "*" : ""}
              </span>
              <Button variant="ghost" size="sm" onClick={onReplace}>
                Replace
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Remove image" onClick={onClear}>
                <XIcon />
              </Button>
            </div>
          ) : null}
        </div>

        <div
          className={image ? "checkerboard stage-height relative" : "stage-height relative bg-card"}
          onClick={image ? undefined : onPick}
        >
          {image ? (
            <>
              <TabsPanel
                value="original"
                className="absolute inset-0 flex items-center justify-center p-6"
              >
                <img
                  src={image.url}
                  alt={image.name}
                  draggable={false}
                  className="reveal max-h-full max-w-full object-contain"
                />
              </TabsPanel>
              <TabsPanel
                value="vector"
                className="absolute inset-0 flex items-center justify-center p-6"
              >
                {svgUrl ? (
                  <img
                    src={svgUrl}
                    alt={`${image.name} traced as vector`}
                    draggable={false}
                    className="reveal max-h-full max-w-full object-contain"
                  />
                ) : null}
              </TabsPanel>
            </>
          ) : (
            <div className="absolute inset-0 grid cursor-pointer place-items-center p-6">
              <div className="flex max-w-sm flex-col items-center gap-5 text-center">
                <div className="grid size-14 place-items-center rounded-none border bg-background">
                  <ImagePlusIcon
                    className="size-5 text-muted-foreground"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-base font-medium tracking-tight">Drop an image to trace</p>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    PNG, JPEG, WebP, GIF or BMP. Up to 25 MB.
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={(event) => {
                    event.stopPropagation();
                    onPick();
                  }}
                >
                  Choose an image
                </Button>
              </div>
            </div>
          )}

          {running ? (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-background/40">
              <div className="h-0.5 w-40 overflow-hidden rounded-none bg-muted">
                <div className="scrub-bar h-full w-1/3 rounded-none bg-foreground" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium" aria-live="polite">
                  Tracing
                </span>
                <span aria-hidden="true">
                  <Elapsed />
                </span>
              </div>
              <Button variant="ghost" size="sm" onClick={onCancel}>
                Cancel
              </Button>
            </div>
          ) : null}

          {dragging ? (
            <div className="absolute inset-2 z-30 grid place-items-center rounded-none border-2 border-dashed border-ring/60 bg-background/80">
              <p className="text-sm font-medium text-foreground">Release to load</p>
            </div>
          ) : null}
        </div>

        <div className="flex min-h-12 items-center justify-between gap-3 px-3 py-2">
          {result ? (
            <div className="flex min-w-0 items-center gap-2 font-mono text-xs tabular-nums text-muted-foreground">
              <span>{formatDuration(elapsedMs ?? 0)}</span>
              <span aria-hidden>·</span>
              <span>
                {result.colors.length} {plural(result.colors.length, "color")}
              </span>
              <span aria-hidden>·</span>
              <span>{formatBytes(result.document.svg.length)}</span>
            </div>
          ) : (
            <p className="truncate text-xs text-muted-foreground">
              {image ? "Ready to trace. Nothing has been uploaded." : "Runs entirely in this tab."}
            </p>
          )}

          {result ? (
            <div className="flex shrink-0 items-center gap-1">
              <Button variant="ghost" size="sm" onClick={onCopy} aria-label="Copy SVG">
                {copied ? <CheckIcon /> : <CopyIcon />}
                <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
              </Button>
              <Button variant="outline" size="sm" onClick={onDownload}>
                <DownloadIcon />
                <span className="hidden sm:inline">Download SVG</span>
                <span className="sm:hidden">SVG</span>
              </Button>
            </div>
          ) : null}
        </div>
      </section>
    </Tabs>
  );
}
