# Working in this repo

## Commands

- `pnpm dev` starts Astro.
- `pnpm build` builds the static site into `dist/`.
- `pnpm check` formats, lints, and type checks through Vite+.
- `pnpm test` runs the Vitest suite.
- `pnpm wasm` rebuilds the engine. Only needed after changing `rust/`.
- `pnpm deploy` builds and deploys with `cf deploy ./dist`.

Do not run `cf build` or `cf dev` here. Astro 7 does not build through the `cf` beta yet, so the project builds with Astro and deploys the output directory.

## ui-sdk

Before using ui-sdk, follow the ui-sdk skill if it is installed, and read `node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component, also search `node_modules/@ui-sdk/react/docs/core.md` by heading and read `rendering.md` next to it.

ui-sdk parts are unstyled. Style them with Tailwind using their real state attributes: `aria-selected`, `data-selected`, `data-pressed`, and the `data-*` attributes listed in each component page. Note that Tailwind compiles `data-selected:` to `[data-selected="true"]`, while ui-sdk sets an empty attribute, so use `aria-selected:` for tabs.

## Design system rules

- Oxlint runs the outtrue rules from `vite.config.ts`. Do not add raw colors or lengths to class names. Use tokens from `src/styles/global.css`.
- `className` on a shadcn primitive is for layout only. Change the primitive or add a variant for anything visual.
- Motion uses the tokens in `global.css`: `ease-out-strong`, `ease-smooth-out`, `ease-in-out-strong`. UI transitions stay under 300ms. Opens can be slower than closes.
- Respect `prefers-reduced-motion`. The global rule already collapses animation for those users.
- No gradients, no badges, no eyebrow labels. The artwork is the color on the page.
- Corners are square. The radius token is 0 and components use `rounded-none`. Do not reintroduce `rounded-*` classes.
- Type is Geist Sans. Numbers and stats use Geist Mono.

## Theme

- The theme is a `dark` class on `<html>`. `src/layouts/base.astro` sets it in an inline head script before first paint, reading `localStorage.theme` and falling back to the system preference.
- `src/components/theme-toggle.astro` toggles the class, updates `localStorage`, the button label, and the `theme-color` meta tag.
- Every color should use a token so both themes work. Do not add `dark:` overrides at the call site unless the value is genuinely separate, like an image treatment.

## Engine contract

- `VectorizeConfig` is a partial JSON object. Rust fills the rest with defaults.
- Colors serialize as hex strings, not objects.
- `timings.total_ms` is always `0` on wasm because the engine has no clock. The UI measures wall time in JS.
- Keep the worker protocol in `src/lib/engine/types.ts` in sync with `rust/wasm/src/lib.rs`.
