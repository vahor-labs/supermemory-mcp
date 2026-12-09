export const config = {
  /** Self-hosted Supermemory base URL (no trailing slash). */
  apiUrl: (process.env.SUPERMEMORY_API_URL ?? "http://127.0.0.1:6767").replace(/\/+$/, ""),
  port: Number(process.env.PORT ?? 8080),
  /** Namespace used when a tool call omits one. */
  defaultNamespace: process.env.SUPERMEMORY_DEFAULT_NAMESPACE ?? "sm_project_default",
  serverName: "supermemory-mcp",
  serverVersion: "0.2.0",
} as const;
