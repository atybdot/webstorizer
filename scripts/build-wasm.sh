#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
target="wasm32-unknown-unknown"

if ! rustup target list --installed | grep -qx "$target"; then
  echo "Installing Rust target $target"
  rustup target add "$target"
fi

echo "Building vector-core for $target"
cd "$root/rust"
cargo build --release -p webstorizer-wasm --target "$target"

mkdir -p "$root/src/assets"
cp "$root/rust/target/$target/release/webstorizer_wasm.wasm" "$root/src/assets/vector-core.wasm"
echo "Wrote src/assets/vector-core.wasm ($(du -h "$root/src/assets/vector-core.wasm" | cut -f1))"
