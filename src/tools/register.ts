import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { SupermemoryClient } from "../api.js";
import { registerDocumentTools } from "./documents.js";
import { registerForgetTool } from "./forget.js";
import { registerMemoryTools } from "./memories.js";
import { registerProfileTool } from "./profile.js";
import { registerSpacesTool } from "./spaces.js";

export function registerTools(server: McpServer, api: SupermemoryClient) {
  registerMemoryTools(server, api);
  registerDocumentTools(server, api);
  registerForgetTool(server, api);
  registerSpacesTool(server, api);
  registerProfileTool(server, api);
}
