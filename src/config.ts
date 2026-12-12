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

export const config = {
  apiUrl: env.SUPERMEMORY_API_URL,
  port: env.PORT,
  defaultNamespace: env.SUPERMEMORY_DEFAULT_NAMESPACE,
  serverName: "supermemory-mcp",
  serverVersion: packageJson.version,
};
