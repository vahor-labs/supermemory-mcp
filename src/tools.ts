import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { config } from "./config.js";
import type { SupermemoryClient } from "./api.js";

const namespaceArg = z
  .string()
  .optional()
  .describe(`Namespace (space). Defaults to "${config.defaultNamespace}".`);

const pageArgs = {
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(50).optional().default(10),
};

function result(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
    structuredContent: data as Record<string, unknown>,
  };
}

export function registerTools(server: McpServer, api: SupermemoryClient): void {
  server.registerTool(
    "search_memory",
    {
      title: "Search memories and documents",
      description:
        "Hybrid semantic search over extracted memories and source documents in one namespace.",
      inputSchema: {
        query: z.string().describe("Natural language query"),
        namespace: namespaceArg,
      },
      outputSchema: z.looseObject({
        results: z.array(z.unknown()),
        total: z.number().optional(),
      }),
    },
    async ({ query, namespace }) =>
      result(await api.search(namespace ?? config.defaultNamespace, query)),
  );

  server.registerTool(
    "add_memory",
    {
      title: "Save a memory",
      description: "Store content; Supermemory extracts and links memories from it.",
      inputSchema: {
        content: z.string().describe("Text to remember"),
        namespace: namespaceArg,
      },
      outputSchema: z.looseObject({ id: z.string().optional() }),
    },
    async ({ content, namespace }) =>
      result(await api.addDocument(namespace ?? config.defaultNamespace, content)),
  );

  server.registerTool(
    "get_profile",
    {
      title: "Get the user profile",
      description: "Stable profile facts and recent context extracted for one namespace.",
      inputSchema: { namespace: namespaceArg },
      outputSchema: z.looseObject({}),
    },
    async ({ namespace }) => result(await api.profile(namespace ?? config.defaultNamespace)),
  );

  server.registerTool(
    "forget_memory",
    {
      title: "Forget memories",
      description: "Delete memories by ID or by closest content match.",
      inputSchema: {
        ids: z.array(z.string()).optional().describe("Memory IDs to delete"),
        content: z.string().optional().describe("Content whose closest memories should be forgotten"),
        namespace: namespaceArg,
      },
      outputSchema: z.looseObject({}),
    },
    async ({ ids, content, namespace }) =>
      result(await api.forget(namespace ?? config.defaultNamespace, { ids, content })),
  );

  server.registerTool(
    "list_documents",
    {
      title: "List stored documents",
      description: "Browse source documents with their summaries.",
      inputSchema: { namespace: namespaceArg, ...pageArgs },
      outputSchema: z.looseObject({ documents: z.array(z.unknown()).optional() }),
    },
    async ({ namespace, page, limit }) =>
      result(await api.documents(namespace ?? config.defaultNamespace, page, limit)),
  );

  server.registerTool(
    "list_memories",
    {
      title: "List extracted memories",
      description: "Browse recent extracted memory entries and their source documents.",
      inputSchema: { namespace: namespaceArg, ...pageArgs },
      outputSchema: z.looseObject({ memories: z.array(z.unknown()).optional() }),
    },
    async ({ namespace, page, limit }) =>
      result(await api.memories(namespace ?? config.defaultNamespace, page, limit)),
  );
}
