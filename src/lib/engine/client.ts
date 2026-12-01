import type { EngineRequest, EngineResponse, VectorizeConfig, VectorizeResult } from "./types";

export interface RunOutput {
  result: VectorizeResult;
  elapsedMs: number;
  threads: number;
}

interface Pending {
  resolve: (value: RunOutput) => void;
  reject: (error: Error) => void;
}

/**
 * Owns one Web Worker running the wasm engine.
 *
 * Cancelling terminates the worker, which is the only reliable way to stop a
 * wasm call mid-run. The next `run` boots a fresh worker.
 */
export class Vectorizer {
  private worker: Worker | null = null;
  private pending = new Map<number, Pending>();
  private nextId = 1;

  run(bytes: ArrayBuffer, config: VectorizeConfig): Promise<RunOutput> {
    const worker = this.ensureWorker();
    const id = this.nextId++;

    return new Promise<RunOutput>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      const request: EngineRequest = { id, bytes, config };
      worker.postMessage(request, [bytes]);
    });
  }

  cancel(): void {
    this.worker?.terminate();
    this.worker = null;
    for (const pending of this.pending.values()) {
      pending.reject(new Error("Cancelled"));
    }
    this.pending.clear();
  }

  dispose(): void {
    this.cancel();
  }

  private ensureWorker(): Worker {
    if (this.worker) {
      return this.worker;
    }

    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });

    worker.addEventListener("message", (event: MessageEvent<EngineResponse>) => {
      const response = event.data;
      const pending = this.pending.get(response.id);
      if (!pending) {
        return;
      }
      this.pending.delete(response.id);

      if (response.ok) {
        pending.resolve({
          result: response.result,
          elapsedMs: response.elapsedMs,
          threads: response.threads,
        });
      } else {
        pending.reject(new Error(response.error));
      }
    });

    worker.addEventListener("error", (event) => {
      const error = new Error(event.message || "The engine stopped unexpectedly");
      for (const pending of this.pending.values()) {
        pending.reject(error);
      }
      this.pending.clear();
      worker.terminate();
      this.worker = null;
    });

    this.worker = worker;
    return worker;
  }
}
