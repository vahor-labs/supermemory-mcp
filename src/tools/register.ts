import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { SupermemoryClient } from "../api.js";
import { config } from "../config.js";
import { registerDocumentTools, registerSaveTool } from "./documents.js";
import { registerForgetTool } from "./forget.js";
import { registerMemoryTools, registerSearchTool } from "./memories.js";
import { registerProfileTool } from "./profile.js";
import { registerSpacesTool } from "./spaces.js";

export function registerTools(server: McpServer, api: SupermemoryClient) {
  registerSearchTool(server, api);
  registerSaveTool(server, api);
  registerProfileTool(server, api);

  if (config.restricted) return;

  registerMemoryTools(server, api);
  registerDocumentTools(server, api);
  registerForgetTool(server, api);
  registerSpacesTool(server, api);
}
