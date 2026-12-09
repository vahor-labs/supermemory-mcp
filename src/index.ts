import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const API_URL = process.env.SUPERMEMORY_API_URL ?? "http://127.0.0.1:6767";
const PORT = Number(process.env.PORT ?? 8080);
const SERVER_NAME = "supermemory-mcp";
const SERVER_VERSION = "0.1.0";

/** Call the self-hosted Supermemory v5 API with the caller's bearer key. */
async function api(bearer: string, path: string, body?: unknown): Promise<unknown> {
  const res = await fetch(`${API_URL}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${bearer}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`supermemory API ${res.status}: ${text.slice(0, 500)}`);
  }
  return text ? JSON.parse(text) : {};
}

function textResult(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

/** Build a fresh stateless MCP server bound to the caller's Supermemory key. */
function makeServer(bearer: string): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });

  server.registerTool(
    "search_memory",
    {
      title: "Search memories and documents",
      description:
        "Hybrid semantic search over extracted memories and source documents in one namespace.",
      inputSchema: {
        query: z.string().describe("Natural language query"),
        namespace: z.string().optional().describe("Namespace (space). Defaults to the server default."),
      },
    },
    async ({ query, namespace }) => {
      const ns = namespace ?? "sm_project_default";
      const out = await api(bearer, `/ns/${encodeURIComponent(ns)}/search`, { query });
      return textResult(out);
    },
  );

  server.registerTool(
    "add_memory",
    {
      title: "Save a memory",
      description: "Store content; Supermemory extracts and links memories from it.",
      inputSchema: {
        content: z.string().describe("Text to remember"),
        namespace: z.string().optional(),
      },
    },
    async ({ content, namespace }) => {
      const ns = namespace ?? "sm_project_default";
      const out = await api(bearer, `/ns/${encodeURIComponent(ns)}/document`, {
        content,
        dreaming: "instant",
      });
      return textResult(out);
    },
  );

  server.registerTool(
    "get_profile",
    {
      title: "Get the user profile",
      description: "Stable profile facts and recent context extracted for one namespace.",
      inputSchema: { namespace: z.string().optional() },
    },
    async ({ namespace }) => {
      const ns = namespace ?? "sm_project_default";
      const out = await api(bearer, `/ns/${encodeURIComponent(ns)}/profile`);
      return textResult(out);
    },
  );

  server.registerTool(
    "forget_memory",
    {
      title: "Forget memories",
      description: "Delete memories by ID or by content match.",
      inputSchema: {
        ids: z.array(z.string()).optional().describe("Memory IDs to delete"),
        content: z.string().optional().describe("Content whose closest memories should be forgotten"),
        namespace: z.string().optional(),
      },
    },
    async ({ ids, content, namespace }) => {
      const ns = namespace ?? "sm_project_default";
      const out = await api(bearer, `/ns/${encodeURIComponent(ns)}/forget`, { ids, content });
      return textResult(out);
    },
  );

  server.registerTool(
    "list_documents",
    {
      title: "List stored documents",
      description: "Browse source documents with their summaries.",
      inputSchema: {
        namespace: z.string().optional(),
        page: z.number().int().min(1).optional(),
        limit: z.number().int().min(1).max(50).optional(),
      },
    },
    async ({ namespace, page, limit }) => {
      const ns = namespace ?? "sm_project_default";
      const out = await api(
        bearer,
        `/ns/${encodeURIComponent(ns)}/documents?page=${page ?? 1}&limit=${limit ?? 10}`,
      );
      return textResult(out);
    },
  );

  server.registerTool(
    "list_memories",
    {
      title: "List extracted memories",
      description: "Browse recent extracted memory entries and their source documents.",
      inputSchema: {
        namespace: z.string().optional(),
        page: z.number().int().min(1).optional(),
        limit: z.number().int().min(1).max(50).optional(),
      },
    },
    async ({ namespace, page, limit }) => {
      const ns = namespace ?? "sm_project_default";
      const out = await api(
        bearer,
        `/ns/${encodeURIComponent(ns)}/memories?page=${page ?? 1}&limit=${limit ?? 10}`,
      );
      return textResult(out);
    },
  );

  return server;
}

const app = new Hono();

app.get("/health", (c) => c.json({ ok: true, api: API_URL }));

// Stateless streamable HTTP: one transport per request, no session id.
app.post("/mcp", async (c) => {
  const auth = c.req.header("authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!bearer) {
    return c.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Missing Authorization: Bearer <supermemory api key>" } },
      401,
    );
  }

  const body = await c.req.json().catch(() => undefined);
  const server = makeServer(bearer);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await server.connect(transport);
  try {
    // @hono/node-server exposes the raw Node req/res via the env.
    const { incoming, outgoing } = c.env as unknown as {
      incoming: Parameters<StreamableHTTPServerTransport["handleRequest"]>[0];
      outgoing: Parameters<StreamableHTTPServerTransport["handleRequest"]>[1];
    };
    await transport.handleRequest(incoming, outgoing, body);
  } finally {
    await server.close().catch(() => {});
  }
  // The transport wrote the JSON-RPC response straight to the raw response.
  return new Response(null, { status: 200 });
});

app.get("/mcp", (c) => c.json({ error: "use POST for MCP requests" }, 405));
app.all("/mcp", (c) => c.json({ error: "method not allowed" }, 405));

serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`${SERVER_NAME} listening on http://127.0.0.1:${info.port}/mcp (backend ${API_URL})`);
});
