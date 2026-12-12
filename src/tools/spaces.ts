import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { SupermemoryClient } from "../api.js";
import { spacesOutput } from "./output.schemas.js";
import {
  compact,
  pageInput,
  pageText,
  readOnly,
  parseResponse,
  result,
} from "./shared.js";

export function registerSpacesTool(server: McpServer, api: SupermemoryClient) {
  server.registerTool(
    "list_spaces",
    {
      title: "List available spaces",
      description:
        "Find the namespace for a named project before calling other tools. This does not change the default space.",
      annotations: readOnly,
      inputSchema: pageInput,
      outputSchema: spacesOutput,
    },
    async ({ page, limit }) => {
      const data = parseResponse(spacesOutput, await api.spaces(page, limit));

      const lines = data.namespaces.map(
        (space) =>
          `${space.namespace} (${space.documentCount} documents, ${space.memoryCount} memories) ${compact(space.description ?? "")}`,
      );

      return result(data, pageText(data.pagination, lines));
    },
  );
}
