import { z } from "zod";

import packageJson from "../package.json" with { type: "json" };

const apiUrl = z
  .url({ protocol: /^https?$/ })
  .transform((value) => new URL(value))
  .refine(
    (url) => !url.username && !url.password && !/[?#]/.test(url.href),
    "Expected a base URL without credentials, query, or fragment",
  )
  .transform((url) => url.href.replace(/\/+$/, ""));

export const namespaceSchema = z
  .string()
  .trim()
  .max(100)
  .regex(/^[a-zA-Z0-9_:-]+$/);

const environment = z.object({
  PORT: z
    .string()
    .trim()
    .min(1)
    .pipe(z.coerce.number<string>().int().min(0).max(65535)),
  SUPERMEMORY_API_URL: apiUrl,
  SUPERMEMORY_DEFAULT_NAMESPACE: namespaceSchema,
});

const parsed = environment.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid configuration\n${z.prettifyError(parsed.error)}`);
}

const env = parsed.data;

function restrictedAccess() {
  const { MCP_ALLOWED_NAMESPACES, MCP_ACCESS_TOKEN, MCP_UPSTREAM_KEY } =
    process.env;
  if (
    [MCP_ALLOWED_NAMESPACES, MCP_ACCESS_TOKEN, MCP_UPSTREAM_KEY].every(
      (value) => value === undefined,
    )
  ) {
    return;
  }

  const namespaces = z
    .array(namespaceSchema)
    .min(1)
    .safeParse(MCP_ALLOWED_NAMESPACES?.split(","));
  if (
    !namespaces.success ||
    !namespaces.data.includes(env.SUPERMEMORY_DEFAULT_NAMESPACE)
  ) {
    throw new Error(
      "MCP_ALLOWED_NAMESPACES must include the default namespace.",
    );
  }

  if (
    !MCP_ACCESS_TOKEN ||
    !/^[a-zA-Z0-9_-]{32,}$/.test(MCP_ACCESS_TOKEN) ||
    !MCP_UPSTREAM_KEY ||
    /\s/.test(MCP_UPSTREAM_KEY) ||
    MCP_ACCESS_TOKEN === MCP_UPSTREAM_KEY
  ) {
    throw new Error(
      "Provide a distinct MCP_ACCESS_TOKEN and MCP_UPSTREAM_KEY.",
    );
  }

  return {
    namespaces: namespaces.data,
    token: Buffer.from(MCP_ACCESS_TOKEN),
    apiKey: MCP_UPSTREAM_KEY,
  };
}

export const config = {
  restricted: restrictedAccess(),
  apiUrl: env.SUPERMEMORY_API_URL,
  port: env.PORT,
  defaultNamespace: env.SUPERMEMORY_DEFAULT_NAMESPACE,
  serverName: "supermemory-mcp",
  serverVersion: packageJson.version,
};
