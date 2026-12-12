import { z } from "zod";

export const memory = z.object({
  id: z.string().min(1).describe("Identifier of the extracted fact."),
  memory: z.string().describe("Fact extracted from stored content."),
});

const metadata = z
  .record(z.string(), z.unknown())
  .describe("User-provided metadata.");
const updatedAt = z.string().describe("Last update timestamp.");
const timestamps = z.object({
  createdAt: z.string().describe("Creation timestamp."),
  updatedAt,
});

const processingStatus = z
  .enum([
    "unknown",
    "queued",
    "extracting",
    "chunking",
    "embedding",
    "indexing",
    "done",
    "failed",
  ])
  .describe("Document processing state.");

const document = z.object({
  id: z.string().describe("Source document ID."),
  title: z.string().nullable().describe("Document title, when available."),
  type: z.string().describe("Source format."),
  summary: z.string().nullable().describe("Generated document summary."),
  url: z.string().nullable().describe("Original URL for web content."),
  metadata,
  system: timestamps
    .extend({ status: z.string().describe("Document processing state.") })
    .describe("Processing status and timestamps."),
});

const versionFlags = {
  isLatest: z.boolean().describe("Whether this is the current version."),
  isInference: z.boolean().describe("Whether the fact was inferred."),
};

const listedMemory = memory.extend({
  ...versionFlags,
  isForgotten: z
    .boolean()
    .describe("Whether the memory is excluded from recall."),
  isStatic: z.boolean().describe("Whether the fact is considered stable."),
  version: z.int().describe("Memory revision number."),
  metadata,
  system: timestamps.describe("Memory lifecycle timestamps."),
});

const pagination = z
  .object({
    currentPage: z.int().positive().describe("One-based page number."),
    totalItems: z.int().nonnegative().describe("Total matching entries."),
    totalPages: z
      .int()
      .nonnegative()
      .describe("Total pages for the requested limit."),
    limit: z.int().positive().optional().describe("Maximum items per page."),
  })
  .describe("Page information for this collection.");

const source = z.object({
  id: z.string().describe("Source ID for get_document."),
  title: z.string().nullable().describe("Source document title."),
});

const searchHit = z.object({
  id: z.string().describe("ID of the matching memory or document chunk."),
  memory: z.string().optional().describe("Matched fact for a memory hit."),
  chunk: z
    .string()
    .optional()
    .describe("Matched source passage for a document hit."),
  similarity: z
    .number()
    .describe("Relevance score. Higher values indicate closer matches."),
  included: z
    .object({
      document: source.optional().describe("Original source for this hit."),
    })
    .optional()
    .describe("Available source references."),
  ...versionFlags,
  metadata,
  system: z
    .object({ updatedAt })
    .describe("Lifecycle information for the match."),
});

export const searchOutput = z.object({
  results: z.array(searchHit).describe("Matches ranked by relevance."),
  searchTime: z
    .number()
    .nonnegative()
    .describe("Backend search time in milliseconds."),
});

export const writeOutput = z.object({
  id: z
    .string()
    .min(1)
    .describe("Accepted document ID, distinct from extracted memory IDs."),
  status: processingStatus,
});

export const profileOutput = z.object({
  profile: z
    .object({
      static: z.array(memory).describe("Stable facts about the user."),
      dynamic: z
        .array(memory)
        .describe("Recent context that may change over time."),
      buckets: z
        .record(z.string(), z.array(memory))
        .describe("Custom profile sections keyed by name."),
    })
    .describe("Profile for the requested namespace."),
});

export const documentResponse = document.omit({ url: true }).extend({
  content: z
    .string()
    .nullable()
    .describe("Available source content, capped at 32,000 characters."),
});

export const documentOutput = documentResponse.extend({
  contentTruncated: z
    .boolean()
    .describe("Whether the source exceeded the content limit."),
});

const relatedMemory = memory.extend({
  relation: z
    .string()
    .describe("How this fact relates to the requested memory."),
  document: source.optional().describe("Source of the related fact."),
});

export const memoryOutput = listedMemory.extend({
  included: z
    .object({
      document: source.optional().describe("Source of the requested memory."),
      related: z
        .object({
          parents: z.array(relatedMemory).describe("Earlier versions."),
          children: z.array(relatedMemory).describe("Later versions."),
          siblings: z
            .array(relatedMemory)
            .describe("Directly connected facts."),
        })
        .optional()
        .describe("Version history and relationships."),
    })
    .optional()
    .describe("Available sources and related memories."),
});

export const spacesOutput = z.object({
  namespaces: z
    .array(
      z.object({
        namespace: z.string().describe("Space key to pass to other tools."),
        description: z.string().nullable().describe("Purpose of this space."),
        documentCount: z
          .int()
          .nonnegative()
          .describe("Active source documents."),
        memoryCount: z
          .int()
          .nonnegative()
          .describe("Current recallable memories."),
        system: timestamps.describe("Space lifecycle timestamps."),
      }),
    )
    .describe("Available spaces on this page."),
  pagination,
});

export const documentsOutput = z.object({
  documents: z.array(document).describe("Source documents on this page."),
  pagination,
});

export const memoriesOutput = z.object({
  memories: z.array(listedMemory).describe("Extracted facts on this page."),
  pagination,
});
