import wasmUrl from "../../assets/vector-core.wasm?url";
import type { EngineRequest, EngineResponse, VectorizeResult } from "./types";

interface EngineExports {
  memory: WebAssembly.Memory;
  alloc: (length: number) => number;
  free: (pointer: number, length: number) => void;
  vectorize: (
    imagePointer: number,
    imageLength: number,
    configPointer: number,
    configLength: number,
  ) => number;
  out_ptr: () => number;
  out_len: () => number;
}

let engine: Promise<EngineExports> | null = null;

function loadEngine(): Promise<EngineExports> {
  engine ??= (async () => {
    const response = await fetch(wasmUrl);
    if (!response.ok) {
      throw new Error(`Could not load the engine (${response.status})`);
    }
    const bytes = await response.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    return instance.exports as unknown as EngineExports;
  })();

  return engine;
}

function copyIn(exports: EngineExports, bytes: Uint8Array): number {
  const pointer = exports.alloc(bytes.byteLength);
  if (pointer === 0) {
    throw new Error("The engine ran out of memory");
  }
  new Uint8Array(exports.memory.buffer, pointer, bytes.byteLength).set(bytes);
  return pointer;
}

async function run(request: EngineRequest): Promise<VectorizeResult> {
  const exports = await loadEngine();
  const image = new Uint8Array(request.bytes);
  const config = new TextEncoder().encode(JSON.stringify(request.config));

  const imagePointer = copyIn(exports, image);
  const configPointer = copyIn(exports, config);

  try {
    const ok = exports.vectorize(imagePointer, image.byteLength, configPointer, config.byteLength);

    const length = exports.out_len();
    const pointer = exports.out_ptr();
    const output = new TextDecoder().decode(new Uint8Array(exports.memory.buffer, pointer, length));
    const payload = JSON.parse(output) as VectorizeResult | { error: string };

    if (!ok || "error" in payload) {
      throw new Error("error" in payload ? payload.error : "Vectorization failed");
    }

    return payload;
  } finally {
    exports.free(imagePointer, image.byteLength);
    exports.free(configPointer, config.byteLength);
  }
}

self.addEventListener("message", async (event: MessageEvent<EngineRequest>) => {
  const request = event.data;
  const started = performance.now();

  try {
    const result = await run(request);
    const response: EngineResponse = {
      id: request.id,
      ok: true,
      result,
      elapsedMs: performance.now() - started,
    };
    self.postMessage(response);
  } catch (error) {
    const response: EngineResponse = {
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : "Vectorization failed",
      elapsedMs: performance.now() - started,
    };
    self.postMessage(response);
  }
});
