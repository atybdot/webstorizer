# webstorizer

Turn raster images into clean, editable SVG in the browser. No upload, no account, no install.

Live at https://webstorizer.atybdot.workers.dev.

The tracing engine is the Rustorizer core, compiled to WebAssembly with a real Rayon thread pool and run in a Web Worker. Everything happens on the device.

## Stack

- Astro 7 with a single React island for the tool
- React 19, Tailwind CSS 4, shadcn/ui on Base UI
- ui-sdk for the preview tabs
- Rust `vector-core` compiled to `wasm32-unknown-unknown` with `wasm-bindgen-rayon`
- Vite+ for Oxlint, Oxfmt, and Vitest
- `cf` (Cloudflare CLI) for deploy

## Run it

```sh
pnpm install
pnpm dev
```

Open http://localhost:4321.

Dev and preview serve COOP and COEP, because the threaded wasm needs `SharedArrayBuffer`.

## Build the engine

The generated package is checked in at `src/lib/engine/pkg`. Rebuild it after changing `rust/`:

```sh
pnpm wasm
```

This installs the pinned nightly toolchain (`nightly-2025-11-15`), rebuilds std with atomics, and runs `wasm-pack` in web mode. It needs `rustup` and takes a few minutes the first time.

## Deploy

```sh
pnpm deploy
```

That runs `astro build` and then `cf deploy ./dist`. `cloudflare.config.ts` names the Worker and points at the static output. Astro is fully pre-rendered, so no Worker script runs per request.

Sign in once with `cf auth login`.

## How the tool works

1. `prepareImage` decodes the file through `createImageBitmap`, applies EXIF orientation, and caps the long edge at 1600px. Lossless sources stay PNG, everything else becomes WebP.
2. The bytes and a JSON config go to `src/lib/engine/worker.ts`, which initializes the wasm module once, starts the Rayon pool with up to 8 threads, and keeps both warm.
3. The engine returns the full `VectorizeResult`: SVG markup, palette, timings, and the detected category.
4. The SVG renders through an object URL so no untrusted markup is injected into the page.

The worker calls `vectorize_json` from `rust/wasm/src/lib.rs`. One call at a time. Cancel terminates the worker and its thread pool, and the next run boots a fresh one.

## Agent tools

The page exposes five tools:

| Tool              | What it does                                  |
| ----------------- | --------------------------------------------- |
| `vectorize_image` | Fetch an image URL or data URL and trace it   |
| `revectorize`     | Run the current image again with new settings |
| `get_state`       | Read the current image, settings, and result  |
| `get_svg`         | Return the full SVG markup                    |
| `clear_image`     | Remove the current image and result           |

They register with WebMCP through `document.modelContext.registerTool` or `navigator.modelContext.registerTool` where the browser provides it. The same API is on `window.webstorizer` for agents that can run page scripts:

```js
await window.webstorizer.vectorize({ image_url: "https://example.com/logo.png", preset: "logo" });
await window.webstorizer.getSvg();
```

`image_url` must be a CORS-enabled http(s) URL or a data URL. The tools return JSON and report failures as `{ ok: false, error }`.

## Limits

- 25 MB per file.
- Images are scaled to 1600px on the long edge before tracing.
- Up to 8 wasm threads, capped from `navigator.hardwareConcurrency`.
- Threads require cross-origin isolation. `public/_headers` sends COOP and COEP in production.
- Photos can take several seconds. The worker keeps the UI responsive.

## Layout

```
src/components/workbench/   the tool island
src/lib/agent/              WebMCP tools and window API
src/lib/engine/             wasm package, worker, and types
src/lib/image.ts            decode, downscale, download
src/pages/index.astro       page shell and copy
rust/vector-core/           vendored engine (MIT, see NOTICE)
rust/wasm/                  wasm-bindgen surface
scripts/build-wasm.sh       nightly + wasm-pack build
```

## License

MIT. The vendored engine keeps its own MIT license and attribution in `NOTICE`.
