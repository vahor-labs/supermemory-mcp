import { timingSafeEqual } from "node:crypto";

import { StreamableHTTPTransport } from "@hono/mcp";
import { Hono } from "hono";

import { config } from "./config.js";
import { createMcpServer } from "./server.js";

export const app = new Hono();

app.get("/health", (c) => c.json({ ok: true }));

app.all("/mcp", async (c) => {
  const authorization = c.req.header("authorization");
  const bearer = authorization?.match(/^Bearer +([a-z0-9._~+/-]+=*)$/i)?.[1];

  const { restricted } = config;
  if (
    !bearer ||
    (restricted &&
      (bearer.length !== restricted.token.length ||
        !timingSafeEqual(Buffer.from(bearer), restricted.token)))
  ) {
    c.header("WWW-Authenticate", "Bearer");

    return c.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32001,
          message: "Expected a valid bearer token.",
        },
      },
      401,
    );
  }

  const server = createMcpServer(restricted?.apiKey ?? bearer);
  const transport = new StreamableHTTPTransport();

  await server.connect(transport);

  return transport.handleRequest(c);
});
