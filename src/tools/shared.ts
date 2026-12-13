import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import { config, namespaceSchema } from "../config.js";

export const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const destructive = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
};

export const namespace = (
  config.restricted ? z.enum(config.restricted.namespaces) : namespaceSchema
)
  .default(config.defaultNamespace)
  .describe(`Memory space to use. Defaults to "${config.defaultNamespace}".`);

export const pageInput = {
  page: z.int().positive().default(1).describe("One-based page number."),
  limit: z
    .int()
    .positive()
    .max(50)
    .default(10)
    .describe("Maximum items to return per page."),
};

export const resourceId = z
  .string()
  .trim()
  .min(1)
  .refine((id) => id !== "." && id !== "..", "Expected a resource ID.");

export function parseResponse<T>(schema: z.ZodType<T>, response: unknown) {
  const parsed = schema.safeParse(response);

  if (!parsed.success) {
    throw new Error("Invalid response from Supermemory.", {
      cause: parsed.error,
    });
  }

  return parsed.data;
}

export function compact(text: string, limit = 500) {
  const marker = "… [truncated]";

  if (text.length <= limit) return text;

  return text.slice(0, limit - marker.length).toWellFormed() + marker;
}

export function result(
  data: Record<string, unknown>,
  text: string,
): CallToolResult {
  return {
    content: [{ type: "text", text: compact(text, 33_000) }],
    structuredContent: data,
  };
}

export function pageText(
  page: { currentPage: number; totalPages: number },
  lines: string[],
) {
  if (!page.totalPages) return "No results.";

  const title = `Page ${page.currentPage} of ${page.totalPages}`;
  if (!lines.length) return `${title} — no matching entries on this page.`;

  return [title, ...lines].join("\n");
}
