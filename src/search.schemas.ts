import { z } from "zod";

export const searchOptions = z.object({
  query: z
    .string()
    .trim()
    .min(1)
    .describe("Question or topic to recall from stored content."),
  searchMode: z
    .enum(["hybrid", "memories", "chunks"])
    .optional()
    .describe(
      "Search extracted facts, source passages, or both (hybrid by default).",
    ),
  limit: z
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum hits to return (default 10)."),
  threshold: z
    .number()
    .min(0)
    .max(1)
    .optional()
    .describe("Minimum similarity from 0 to 1 (default 0.3)."),
});

export type SearchOptions = z.infer<typeof searchOptions>;
