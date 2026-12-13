import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { SupermemoryClient } from "../api.js";
import {
  memoriesOutput,
  memoryOutput,
  searchOutput,
} from "./output.schemas.js";
import { searchOptions } from "../search.schemas.js";
import {
  compact,
  namespace,
  pageInput,
  pageText,
  parseResponse,
  readOnly,
  resourceId,
  result,
} from "./shared.js";

function sourceLabel(source?: { id: string; title: string | null }) {
  if (!source) return "";

  return ` [document ${source.id}${source.title ? ": " + compact(source.title) : ""}]`;
}

export function registerSearchTool(server: McpServer, api: SupermemoryClient) {
  server.registerTool(
    "search_memory",
    {
      title: "Search memories and documents",
      description: "Find ranked facts and passages with source references.",
      annotations: readOnly,
      inputSchema: {
        namespace,
        ...searchOptions.shape,
      },
      outputSchema: searchOutput,
    },
    async ({ namespace, ...options }) => {
      const data = parseResponse(
        searchOutput,
        await api.search(namespace, options),
      );

      const lines = data.results.map((hit) => {
        const kind = hit.memory ? "memory" : "chunk";
        const text = compact(hit.memory ?? hit.chunk ?? "");
        const source = sourceLabel(hit.included?.document);

        return `[${kind} ${hit.id} · ${hit.similarity.toFixed(2)}] ${text}${source}`;
      });

      return result(data, lines.join("\n") || "No matches.");
    },
  );
}

export function registerMemoryTools(server: McpServer, api: SupermemoryClient) {
  server.registerTool(
    "list_memories",
    {
      title: "List active memories",
      description:
        "Browse current facts and memory IDs. Forgotten and superseded entries are hidden. Pagination reflects the original backend page.",
      annotations: readOnly,
      inputSchema: { namespace, ...pageInput },
      outputSchema: memoriesOutput,
    },
    async ({ namespace, page, limit }) => {
      const data = parseResponse(
        memoriesOutput,
        await api.list(namespace, "memories", page, limit),
      );
      const memories = data.memories.filter(
        (entry) => entry.isLatest && !entry.isForgotten,
      );

      const lines = memories.map(
        (entry) => `[${entry.id}] ${compact(entry.memory)}`,
      );

      return result({ ...data, memories }, pageText(data.pagination, lines));
    },
  );

  server.registerTool(
    "get_memory",
    {
      title: "Inspect a memory",
      description:
        "Read a fact by memory ID with metadata, source document and related memories, including earlier and later versions.",
      annotations: readOnly,
      inputSchema: {
        namespace,
        memoryId: resourceId.describe(
          "Memory ID from search_memory or list_memories.",
        ),
      },
      outputSchema: memoryOutput,
    },
    async ({ namespace, memoryId }) => {
      const data = parseResponse(
        memoryOutput,
        await api.getMemory(namespace, memoryId),
      );
      const state = data.isForgotten
        ? "forgotten"
        : data.isLatest
          ? "current"
          : "superseded";

      const lines = [
        `[${data.id} · v${data.version} · ${state}] ${data.memory}${sourceLabel(data.included?.document)}`,
      ];

      for (const [group, entries] of Object.entries(
        data.included?.related ?? {},
      )) {
        for (const entry of entries) {
          lines.push(
            `${group} [${entry.id} · ${entry.relation}] ${compact(entry.memory)}`,
          );
        }
      }

      return result(data, lines.join("\n"));
    },
  );
}
