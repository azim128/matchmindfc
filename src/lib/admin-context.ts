import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Marks work done on behalf of the admin MCP server (already authenticated by its secret URL),
 * so the admin server actions can be reused there without a browser session.
 */
const store = new AsyncLocalStorage<{ via: "mcp" }>();

export const runAsMcpAdmin = <T>(fn: () => Promise<T>) => store.run({ via: "mcp" }, fn);
export const isMcpAdmin = () => store.getStore()?.via === "mcp";
