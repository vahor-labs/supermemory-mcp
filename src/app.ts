import { StreamableHTTPTransport } from "@hono/mcp";
import { Hono } from "hono";

import { createMcpServer } from "./server.js";

export const app = new Hono();

app.get("/health", (c) => c.json({ ok: true }));

app.all("/mcp", async (c) => {
  const authorization = c.req.header("authorization");
  const bearer = authorization?.match(/^Bearer +([a-z0-9._~+/-]+=*)$/i)?.[1];

  if (!bearer) {
    c.header("WWW-Authenticate", "Bearer");

    return c.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32001,
          message: "Expected Authorization: Bearer <supermemory api key>",
        },
      },
      401,
    );
  }

  const server = createMcpServer(bearer);
  const transport = new StreamableHTTPTransport();

  await server.connect(transport);

  return transport.handleRequest(c);
});
