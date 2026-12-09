import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { config } from "./config.js";
import { createClient } from "./api.js";
import { registerTools } from "./tools.js";

/** A fresh stateless MCP server bound to the caller's Supermemory bearer key. */
export function createMcpServer(bearer: string): McpServer {
  const server = new McpServer({ name: config.serverName, version: config.serverVersion });
  registerTools(server, createClient(config.apiUrl, bearer));
  return server;
}
