#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
toolchain="nightly-2025-11-15"

if ! rustup toolchain list | grep -q "$toolchain"; then
  echo "Installing Rust $toolchain with rust-src and wasm32-unknown-unknown"
  rustup toolchain install "$toolchain" --profile minimal --component rust-src --target wasm32-unknown-unknown
fi

echo "Building the threaded engine with wasm-pack"
cd "$root/rust/wasm"
pnpm exec wasm-pack build \
  --target web \
  --out-name webstorizer_wasm \
  --out-dir "$root/src/lib/engine/pkg"

# The worker helper imports the package directory. Give it an index to resolve.
cat > "$root/src/lib/engine/pkg/index.js" <<'EOF'
export * from "./webstorizer_wasm.js";
export { default } from "./webstorizer_wasm.js";
EOF

# wasm-pack writes a .gitignore with `*`. The package is committed here.
rm -f "$root/src/lib/engine/pkg/.gitignore"

echo "Wrote src/lib/engine/pkg ($(du -h "$root/src/lib/engine/pkg/webstorizer_wasm_bg.wasm" | cut -f1))"
