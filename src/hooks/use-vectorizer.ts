import { useCallback, useEffect, useRef, useState } from "react";

import { Vectorizer } from "@/lib/engine/client";
import type { VectorizeConfig, VectorizeResult } from "@/lib/engine/types";
import { prepareImage, type PreparedImage } from "@/lib/image";

export type Status = "empty" | "ready" | "running" | "done" | "error";

export type RunOutcome =
  | {
      ok: true;
      result: VectorizeResult;
      elapsedMs: number;
      threads: number;
      svgUrl: string;
    }
  | { ok: false; error: string };

export interface VectorizerState {
  image: PreparedImage | null;
  result: VectorizeResult | null;
  svgUrl: string | null;
  status: Status;
  error: string | null;
  lastMs: number | null;
  threads: number | null;
  lastConfigKey: string | null;
}

const EMPTY: VectorizerState = {
  image: null,
  result: null,
  svgUrl: null,
  status: "empty",
  error: null,
  lastMs: null,
  threads: null,
  lastConfigKey: null,
};

export function useVectorizer() {
  const [state, setState] = useState<VectorizerState>(EMPTY);
  const engine = useRef<Vectorizer | null>(null);
  const imageRef = useRef<PreparedImage | null>(null);
  const previewUrl = useRef<string | null>(null);
  const resultUrl = useRef<string | null>(null);

  const release = useCallback((...urls: (string | null)[]) => {
    for (const url of urls) {
      if (url) {
        URL.revokeObjectURL(url);
      }
    }
  }, []);

  const load = useCallback(
    async (file: File) => {
      const prepared = await prepareImage(file);
      engine.current?.cancel();
      release(previewUrl.current, resultUrl.current);
      imageRef.current = prepared;
      previewUrl.current = prepared.url;
      resultUrl.current = null;
      setState({
        image: prepared,
        result: null,
        svgUrl: null,
        status: "ready",
        error: null,
        lastMs: null,
        threads: null,
        lastConfigKey: null,
      });
      return prepared;
    },
    [release],
  );

  const run = useCallback(
    async (config: VectorizeConfig): Promise<RunOutcome> => {
      const image = imageRef.current;
      if (!image) {
        return { ok: false, error: "No image loaded." };
      }

      engine.current ??= new Vectorizer();
      const configKey = JSON.stringify(config);
      setState((previous) => ({ ...previous, status: "running", error: null }));

      try {
        const { result, elapsedMs, threads } = await engine.current.run(
          image.bytes.slice(0),
          config,
        );
        const url = URL.createObjectURL(
          new Blob([result.document.svg], { type: "image/svg+xml;charset=utf-8" }),
        );
        release(resultUrl.current);
        resultUrl.current = url;

        setState((previous) => ({
          ...previous,
          result,
          svgUrl: url,
          status: "done",
          error: null,
          lastMs: elapsedMs,
          threads,
          lastConfigKey: configKey,
        }));

        return { ok: true, result, elapsedMs, threads, svgUrl: url };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Vectorization failed";
        if (message === "Cancelled") {
          setState((previous) => ({
            ...previous,
            status: previous.result ? "done" : previous.image ? "ready" : "empty",
          }));
          return { ok: false, error: "Cancelled" };
        }
        setState((previous) => ({ ...previous, status: "error", error: message }));
        return { ok: false, error: message };
      }
    },
    [release],
  );

  const cancel = useCallback(() => {
    engine.current?.cancel();
  }, []);

  const clear = useCallback(() => {
    engine.current?.cancel();
    release(previewUrl.current, resultUrl.current);
    imageRef.current = null;
    previewUrl.current = null;
    resultUrl.current = null;
    setState(EMPTY);
  }, [release]);

  useEffect(() => {
    const current = engine.current;
    return () => {
      current?.dispose();
      release(previewUrl.current, resultUrl.current);
    };
  }, [release]);

  return { ...state, load, run, cancel, clear };
}
