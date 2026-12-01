import type { AgentTool } from "./tools";

interface ModelContext {
  registerTool: (tool: AgentTool, options?: { signal?: AbortSignal }) => Promise<void> | void;
}

function modelContext(): ModelContext | undefined {
  const documentContext = (document as Document & { modelContext?: ModelContext }).modelContext;
  const navigatorContext = (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
  return documentContext ?? navigatorContext;
}

/**
 * Register the tools with the browser's own agent through WebMCP.
 * Does nothing where the browser has no `registerTool`.
 */
export function registerWorkbenchTools(tools: AgentTool[]): () => void {
  const context = modelContext();
  if (!context?.registerTool) {
    return () => {};
  }

  const controller = new AbortController();

  for (const tool of tools) {
    try {
      const result = context.registerTool(tool, { signal: controller.signal });
      if (result && typeof result.catch === "function") {
        result.catch(() => {
          // The browser can refuse a tool. The page still works.
        });
      }
    } catch {
      // Ignore a refused registration.
    }
  }

  return () => controller.abort();
}
