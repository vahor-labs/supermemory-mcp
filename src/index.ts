import { Hono } from "hono";
import { StreamableHTTPTransport } from "@hono/mcp";
import { config } from "./config.js";
import { createMcpServer } from "./server.js";

const app = new Hono();

app.get("/health", (c) => c.json({ ok: true, api: config.apiUrl }));

// Stateless streamable HTTP: one server + transport per request, no session id.
// The caller's Supermemory API key is the only credential; it is forwarded to
// the backend, which remains the sole admission control.
app.all("/mcp", async (c) => {
  const auth = c.req.header("authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!bearer) {
    return c.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32001, message: "Missing Authorization: Bearer <supermemory api key>" },
      },
      401,
    );
  }

  const server = createMcpServer(bearer);
  // Stateless: a fresh transport per request (no sessionIdGenerator handles
  // exactly one request); @hono/mcp manages the Hono response lifecycle.
  const transport = new StreamableHTTPTransport();
  await server.connect(transport);
  return transport.handleRequest(c);
});

Bun.serve({ port: config.port, fetch: app.fetch });
console.log(`${config.serverName} listening on http://127.0.0.1:${config.port}/mcp (backend ${config.apiUrl})`);
