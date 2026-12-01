# webstorizer

Turn raster images into clean, editable SVG in the browser. No upload, no account, no install.

Live at https://webstorizer.atybdot.workers.dev.

The tracing engine is the Rustorizer core, compiled to WebAssembly and run in a Web Worker. Everything happens on the device.

## Stack

- Astro 7 with a single React island for the tool
- React 19, Tailwind CSS 4, shadcn/ui on Base UI
- ui-sdk for the preview tabs
- Rust `vector-core` compiled to `wasm32-unknown-unknown`
- Vite+ for Oxlint, Oxfmt, and Vitest
- `cf` (Cloudflare CLI) for deploy

## Run it

```sh
pnpm install
pnpm dev
```

Open http://localhost:4321.

## Build the engine

The compiled module is checked in at `src/assets/vector-core.wasm`. Rebuild it after changing `rust/`:

```sh
pnpm wasm
```

This needs a Rust toolchain and the `wasm32-unknown-unknown` target. The script installs the target if it is missing.

## Deploy

```sh
pnpm deploy
```

That runs `astro build` and then `cf deploy ./dist`. `cloudflare.config.ts` names the Worker and points at the static output. Astro is fully pre-rendered, so no Worker script runs per request.

Sign in once with `cf auth login`.

## How the tool works

1. `prepareImage` decodes the file through `createImageBitmap`, applies EXIF orientation, and caps the long edge at 1600px. Lossless sources stay PNG, everything else becomes WebP.
2. The bytes and a JSON config go to `src/lib/engine/worker.ts`, which instantiates the wasm module once and keeps it warm.
3. The engine returns the full `VectorizeResult`: SVG markup, palette, timings, and the detected category.
4. The SVG renders through an object URL so no untrusted markup is injected into the page.

The wasm ABI is a small C surface in `rust/wasm/src/lib.rs`: `alloc`, `free`, `vectorize`, `out_ptr`, `out_len`. One call at a time, on one worker. Cancel terminates the worker and the next run boots a fresh one.

## Limits

- 25 MB per file.
- Images are scaled to 1600px on the long edge before tracing.
- Photos take several seconds. The worker keeps the UI responsive.
- The wasm build is single threaded. `public/_headers` already sends COOP and COEP, so `wasm-bindgen-rayon` can be added later without changing hosting.

## Layout

```
src/components/workbench/   the tool island
src/lib/engine/             wasm loader, worker, and types
src/lib/image.ts            decode, downscale, download
src/pages/index.astro       page shell and copy
rust/vector-core/           vendored engine (MIT, see NOTICE)
rust/wasm/                  browser ABI
scripts/build-wasm.sh       cargo build and copy
```

## License

MIT. The vendored engine keeps its own MIT license and attribution in `NOTICE`.
