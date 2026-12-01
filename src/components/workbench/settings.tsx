import { CpuIcon, LoaderCircleIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type { VectorizeResult } from "@/lib/engine/types";
import {
  DETAIL_LABELS,
  PRESETS,
  SMOOTHING_LABELS,
  findPreset,
  type Adjustments,
  type PresetId,
} from "@/lib/presets";

interface SettingsProps {
  adjustments: Adjustments;
  result: VectorizeResult | null;
  running: boolean;
  canRun: boolean;
  dirty: boolean;
  error: string | null;
  label: string;
  shortcut: string;
  threads: number | null;
  onChange: (next: Adjustments) => void;
  onPreset: (preset: PresetId) => void;
  onReset: () => void;
  onRun: () => void;
}

function Field({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm">{label}</span>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">{value}</span>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export function Settings({
  adjustments,
  result,
  running,
  canRun,
  dirty,
  error,
  label,
  shortcut,
  threads,
  onChange,
  onPreset,
  onReset,
  onRun,
}: SettingsProps) {
  const preset = findPreset(adjustments.preset);

  return (
    <aside className="rounded-none border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium">Settings</h2>
        <Button variant="ghost" size="xs" onClick={onReset}>
          Reset
        </Button>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-3">
          <span id="preset-label" className="text-sm">
            Preset
          </span>
          <Select
            value={adjustments.preset}
            items={PRESETS.map((option) => ({ value: option.id, label: option.label }))}
            onValueChange={(value) => {
              if (value) {
                onPreset(value as PresetId);
              }
            }}
          >
            <SelectTrigger size="sm" aria-labelledby="preset-label" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRESETS.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="mt-2 min-h-8 text-xs leading-relaxed text-muted-foreground">{preset.hint}</p>
      </div>

      <Separator className="my-4" />

      <div className="space-y-5">
        <Field label="Colors" value={String(adjustments.colors)}>
          <Slider
            ariaLabel="Colors"
            value={[adjustments.colors]}
            min={2}
            max={32}
            step={1}
            onValueChange={(value) => {
              const next = Array.isArray(value) ? value[0] : value;
              onChange({ ...adjustments, colors: next });
            }}
          />
        </Field>

        <Field label="Detail" value={DETAIL_LABELS[adjustments.detail]}>
          <Slider
            ariaLabel="Detail"
            value={[adjustments.detail]}
            min={0}
            max={4}
            step={1}
            onValueChange={(value) => {
              const next = Array.isArray(value) ? value[0] : value;
              onChange({ ...adjustments, detail: next });
            }}
          />
        </Field>

        <Field label="Smoothing" value={SMOOTHING_LABELS[adjustments.smoothing]}>
          <Slider
            ariaLabel="Smoothing"
            value={[adjustments.smoothing]}
            min={0}
            max={5}
            step={1}
            onValueChange={(value) => {
              const next = Array.isArray(value) ? value[0] : value;
              onChange({ ...adjustments, smoothing: next });
            }}
          />
        </Field>
      </div>

      <label className="mt-5 flex cursor-pointer items-center justify-between gap-4">
        <span>
          <span className="block text-sm">Remove background</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
            Drops the flat color around the subject.
          </span>
        </span>
        <Switch
          checked={adjustments.removeBackground}
          onCheckedChange={(checked) => onChange({ ...adjustments, removeBackground: checked })}
        />
      </label>

      <Button
        size="lg"
        className="mt-5 h-11 w-full justify-between"
        disabled={!canRun}
        onClick={onRun}
      >
        <span className="flex items-center gap-2">
          {running ? <LoaderCircleIcon className="animate-spin" /> : null}
          {label}
        </span>
        {!running && !result ? (
          <kbd
            aria-hidden="true"
            className="rounded-none bg-primary-foreground/15 px-1.5 py-0.5 font-mono text-xs font-normal"
          >
            {shortcut}
          </kbd>
        ) : null}
      </Button>

      {dirty && !running ? (
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Settings changed. Apply to update the SVG.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="mt-2 text-xs leading-relaxed text-destructive">
          {error}
        </p>
      ) : null}

      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <CpuIcon className="size-3.5" strokeWidth={1.75} aria-hidden />
        {threads && threads > 1
          ? `Runs on ${threads} threads in your browser.`
          : "Runs in a worker on your device."}
      </p>

      {result && result.colors.length > 0 ? (
        <>
          <Separator className="my-5" />
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm">Palette</span>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {result.colors.length}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {result.colors.slice(0, 32).map((color, index) => {
              return (
                <span
                  key={`${color.fill}-${index}`}
                  className="size-4 rounded-none ring-1 ring-foreground/15 ring-inset"
                  style={{ backgroundColor: color.fill }}
                  title={`${color.fill} · ${color.area_pct.toFixed(1)}%`}
                />
              );
            })}
          </div>
        </>
      ) : null}
    </aside>
  );
}
