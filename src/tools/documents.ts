import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type { SupermemoryClient } from "../api.js";
import {
  documentOutput,
  documentResponse,
  documentsOutput,
  writeOutput,
} from "./output.schemas.js";
import {
  compact,
  destructive,
  namespace,
  pageInput,
  pageText,
  parseResponse,
  readOnly,
  resourceId,
  result,
} from "./shared.js";

const documentId = resourceId
  .max(255)
  .describe("Source document ID from list_documents or search_memory.");
const content = z
  .string()
  .regex(/\S/)
  .describe(
    "Complete text to store, including context needed to interpret it later.",
  );
const contentLimit = 32_000;

function writeResult(response: unknown) {
  const data = parseResponse(writeOutput, response);
  return result(data, `Document ${data.id}: ${data.status}.`);
}

export function registerDocumentTools(
  server: McpServer,
  api: SupermemoryClient,
) {
  server.registerTool(
    "list_documents",
    {
      title: "List stored documents",
      description:
        "Browse source documents and summaries. Use get_document to read a source.",
      annotations: readOnly,
      inputSchema: { namespace, ...pageInput },
      outputSchema: documentsOutput,
    },
    async ({ namespace, page, limit }) => {
      const data = parseResponse(
        documentsOutput,
        await api.list(namespace, "documents", page, limit),
      );

      const lines = data.documents.map(
        (doc) =>
          `[${doc.id}] ${compact(doc.title || doc.type)} (${doc.system.status}) ${compact(doc.summary ?? "")}`,
      );

      return result(data, pageText(data.pagination, lines));
    },
  );

  server.registerTool(
    "get_document",
    {
      title: "Read a document",
      description:
        "Read stored content, summary and processing status by source document ID.",
      annotations: readOnly,
      inputSchema: { namespace, documentId },
      outputSchema: documentOutput,
    },
    async ({ namespace, documentId }) => {
      const doc = parseResponse(
        documentResponse,
        await api.getDocument(namespace, documentId),
      );

      const contentTruncated = (doc.content?.length ?? 0) > contentLimit;
      const data = {
        ...doc,
        content: doc.content?.slice(0, contentLimit).toWellFormed() ?? null,
        contentTruncated,
      };
      const heading = `[${doc.id}] ${compact(doc.title || doc.type)} (${doc.system.status})`;
      const body = data.content ?? doc.summary ?? "Content unavailable.";

      return result(
        data,
        `${heading}\n${body}${contentTruncated ? "\n[truncated]" : ""}`,
      );
    },
  );

  server.registerTool(
    "update_document",
    {
      title: "Replace document content",
      description:
        "Replace the full content of an existing document and reprocess it. Preserve its ID and metadata. Never use a truncated excerpt as the replacement.",
      annotations: destructive,
      inputSchema: { namespace, documentId, content },
      outputSchema: writeOutput,
    },
    async ({ namespace, documentId, content }) =>
      writeResult(await api.updateDocument(namespace, documentId, content)),
  );
}

export function registerSaveTool(server: McpServer, api: SupermemoryClient) {
  server.registerTool(
    "add_memory",
    {
      title: "Save a memory",
      description:
        "Save a new source document for memory extraction. New facts may take time to appear in searches.",
      annotations: { ...destructive, destructiveHint: false },
      inputSchema: { namespace, content },
      outputSchema: writeOutput,
    },
    async ({ namespace, content }) =>
      writeResult(await api.addDocument(namespace, content)),
  );
}
