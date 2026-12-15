import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type { SupermemoryClient } from "../api.js";
import { memory } from "./output.schemas.js";
import {
  compact,
  destructive,
  namespace,
  parseResponse,
  result,
} from "./shared.js";

const failure = z.object({
  id: z.string().describe("Memory ID that could not be forgotten."),
  error: z.string().describe("Reason the operation failed for this ID."),
});

const deletion = z.object({
  matches: z.array(memory),
  errors: z.array(failure),
});

const search = z.object({
  results: z
    .array(
      z.object({
        id: z.string().min(1),
        memory: z.string(),
        similarity: z.number(),
      }),
    )
    .max(5),
});

const forgetOutput = z.object({
  action: z.literal("forget").describe("Requested operation."),
  namespace: z.string().describe("Memory space searched or updated."),
  success: z.boolean().describe("Whether at least one memory was forgotten."),
  message: z.string().describe("Outcome and any next steps."),
  id: z.string().optional().describe("First forgotten memory ID."),
  forgotten: z
    .array(memory)
    .optional()
    .describe("Memories removed from recall."),
  errors: z
    .array(failure)
    .optional()
    .describe("Per-ID failures, including partial failures."),
  candidates: z
    .array(
      z.object({
        id: z.string().describe("Memory ID to review."),
        text: z.string().describe("Stored memory text."),
        similarity: z.number().describe("Relevance score for this candidate."),
      }),
    )
    .optional()
    .describe("Near matches returned for review without deleting anything."),
  semanticMatches: z
    .array(memory)
    .optional()
    .describe(
      "Semantic preview only. Review these facts before forgetting by ID.",
    ),
});

async function forgetIds(
  api: SupermemoryClient,
  namespace: string,
  ids: string[],
): Promise<z.infer<typeof forgetOutput>> {
  const response = await api.forgetByIds(namespace, [...new Set(ids)]);
  const { matches, errors } = parseResponse(deletion, response);

  return {
    action: "forget",
    namespace,
    success: matches.length > 0,
    message: `Forgot ${matches.length} of ${matches.length + errors.length} memories.`,
    id: matches[0]?.id,
    forgotten: matches,
    errors: errors.map(({ id }) => ({
      id,
      error: "Could not forget this memory.",
    })),
  };
}

async function forgetByContent(
  api: SupermemoryClient,
  namespace: string,
  content: string,
): Promise<z.infer<typeof forgetOutput>> {
  const response = await api.findMemories(namespace, content);
  const { results } = parseResponse(search, response);
  const exact = results.filter((hit) => hit.memory === content);

  if (exact.length === 1) {
    return forgetIds(api, namespace, [exact[0].id]);
  }

  // Semantic matches may span several facts or languages. Never delete them by similarity.
  let semanticMatches: z.infer<typeof memory>[] = [];
  if (exact.length === 0 && content.length <= 2000) {
    const preview = await api.previewForget(namespace, content);
    semanticMatches = parseResponse(deletion, preview).matches;
  }

  return {
    action: "forget",
    namespace,
    success: false,
    message:
      results.length || semanticMatches.length
        ? "Nothing was forgotten. Review the candidates and call forget_memory with the intended IDs."
        : "Nothing was forgotten. No matching memory found.",
    candidates: results.map(({ id, memory, similarity }) => ({
      id,
      text: memory,
      similarity,
    })),
    semanticMatches,
  };
}

export function registerForgetTool(server: McpServer, api: SupermemoryClient) {
  server.registerTool(
    "forget_memory",
    {
      title: "Forget memories",
      description:
        "Forget extracted memories by ID or a unique exact text match among the five closest facts. Otherwise preview matches, including paraphrases, for review. Source documents are preserved.",
      annotations: destructive,
      inputSchema: {
        namespace,
        ids: z
          .array(z.string().trim().min(1))
          .min(1)
          .max(100)
          .optional()
          .describe(
            "Exact memory IDs to forget. Use list_memories to find IDs.",
          ),
        content: z
          .string()
          .regex(/\S/)
          .max(200_000)
          .optional()
          .describe("Exact memory text. Only used when IDs are omitted."),
      },
      outputSchema: forgetOutput,
    },
    async ({ namespace, ids, content }) => {
      if (ids) {
        return forgetResult(await forgetIds(api, namespace, ids));
      }

      if (content) {
        return forgetResult(await forgetByContent(api, namespace, content));
      }

      throw new Error("Provide memory IDs or content to forget.");
    },
  );
}

function forgetResult(data: z.infer<typeof forgetOutput>) {
  const lines = [data.message];

  const suggested = new Set(data.semanticMatches?.map((hit) => hit.id));
  for (const hit of data.semanticMatches ?? []) {
    lines.push(`[preview ${hit.id}] ${compact(hit.memory)}`);
  }

  for (const hit of data.candidates ?? []) {
    if (suggested.has(hit.id)) continue;
    lines.push(`[${hit.id}] ${compact(hit.text)}`);
  }

  for (const failure of data.errors ?? []) {
    lines.push(`[${failure.id}] ${compact(failure.error)}`);
  }

  return result(data, lines.join("\n"));
}
