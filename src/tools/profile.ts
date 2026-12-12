import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { SupermemoryClient } from "../api.js";
import { profileOutput } from "./output.schemas.js";
import {
  compact,
  namespace,
  readOnly,
  parseResponse,
  result,
} from "./shared.js";

export function registerProfileTool(server: McpServer, api: SupermemoryClient) {
  server.registerTool(
    "get_profile",
    {
      title: "Get the user profile",
      description:
        "Retrieve stable user facts and recent context for one namespace without a search query.",
      annotations: readOnly,
      inputSchema: { namespace },
      outputSchema: profileOutput,
    },
    async ({ namespace }) => {
      const data = parseResponse(profileOutput, await api.profile(namespace));
      const { static: stable, dynamic, buckets } = data.profile;
      const sections = [
        ["Stable", stable],
        ["Recent", dynamic],
        ...Object.entries(buckets),
      ] as const;

      const lines = sections.flatMap(([label, facts]) =>
        facts.map((fact) => `${label}: ${compact(fact.memory)}`),
      );

      return result(data, lines.join("\n") || "No profile facts.");
    },
  );
}
