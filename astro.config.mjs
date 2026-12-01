import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

const isolation = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

function applyIsolationHeaders(server) {
  server.middlewares.use((_request, response, next) => {
    for (const [name, value] of Object.entries(isolation)) {
      response.setHeader(name, value);
    }
    next();
  });
}

/** wasm threads need SharedArrayBuffer, which needs cross-origin isolation. */
function isolationHeaders() {
  return {
    name: "webstorizer:isolation-headers",
    configureServer: applyIsolationHeaders,
    configurePreviewServer: applyIsolationHeaders,
  };
}

export default defineConfig({
  output: "static",
  integrations: [react()],
  vite: {
    plugins: [tailwindcss(), isolationHeaders()],
    worker: {
      format: "es",
    },
  },
});
