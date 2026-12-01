import init, { initThreadPool, thread_count, vectorize_json } from "./pkg/webstorizer_wasm.js";
import wasmUrl from "./pkg/webstorizer_wasm_bg.wasm?url";
import type { EngineRequest, EngineResponse, VectorizeResult } from "./types";

const MAX_THREADS = 8;

let boot: Promise<number> | null = null;

async function loadEngine(): Promise<number> {
  boot ??= (async () => {
    if (!crossOriginIsolated) {
      throw new Error("Threads need cross-origin isolation. COOP and COEP headers are missing.");
    }

    await init({ module_or_path: wasmUrl });

    const cores = Math.max(1, Math.min(navigator.hardwareConcurrency || 2, MAX_THREADS));
    await initThreadPool(cores);

    return thread_count();
  })();

  return boot;
}

async function vectorize(request: EngineRequest): Promise<VectorizeResult> {
  const json = vectorize_json(new Uint8Array(request.bytes), JSON.stringify(request.config));
  return JSON.parse(json) as VectorizeResult;
}

self.addEventListener("message", async (event: MessageEvent<EngineRequest>) => {
  const request = event.data;
  const started = performance.now();
  let threads = 0;

  try {
    threads = await loadEngine();
    const result = await vectorize(request);
    const response: EngineResponse = {
      id: request.id,
      ok: true,
      result,
      elapsedMs: performance.now() - started,
      threads,
    };
    self.postMessage(response);
  } catch (error) {
    const response: EngineResponse = {
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : "Vectorization failed",
      elapsedMs: performance.now() - started,
      threads,
    };
    self.postMessage(response);
  }
});
