/// <reference types="astro/client" />

interface Window {
  /** Same tools the page offers over WebMCP, for agents that can run page scripts. */
  webstorizer?: import("./lib/agent/tools").WindowApi;
}

declare module "*.wasm?url" {
  const src: string;
  export default src;
}
