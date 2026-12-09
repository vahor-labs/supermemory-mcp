# supermemory-mcp

A thin [Model Context Protocol](https://modelcontextprotocol.io) server (Hono +
[`@hono/mcp`](https://github.com/honojs/middleware/tree/main/packages/mcp) + MCP SDK,
stateless streamable HTTP at `/mcp`) that gives every MCP client
one shared memory backed by a **self-hosted** [Supermemory](https://supermemory.ai)
server (`supermemory-server`).

The official `mcp.supermemory.ai` endpoint is hosted-only; this gateway speaks
the same tool shape (`search_memory`, `add_memory`, `get_profile`,
`forget_memory`, `list_documents`, `list_memories`) against your own instance.

## How it works

- `POST /mcp` — streamable HTTP MCP endpoint, one stateless transport per request.
- Auth: pass the Supermemory API key (`sm_…`, printed on first server boot /
  `cat /data/api-key` in the Docker image) as `Authorization: Bearer <key>`.
  The key is forwarded to the backend, so the backend remains the only
  admission control.
- Tools call the v5 REST API (`/ns/{namespace}/document`, `/search`,
  `/profile`, …) on `SUPERMEMORY_API_URL`.

## Configuration

| Env var | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | HTTP listen port |
| `SUPERMEMORY_API_URL` | `http://127.0.0.1:6767` | Self-hosted Supermemory base URL |

## Client config

```json
{
  "mcpServers": {
    "supermemory": {
      "url": "https://memory.vahor.fr/mcp",
      "headers": { "Authorization": "Bearer sm_..." }
    }
  }
}
```

Use one `namespace` per project; `sm_project_default` is the fallback.

## Develop

```sh
bun install
bun run dev          # run from source
bun run typecheck    # tsc --noEmit
```

The Docker image runs the TypeScript directly with Bun (`bun run src/index.ts`);
`tsc --noEmit` only typechecks at build time.

## Docker

Built and pushed to `ghcr.io/vahor-labs/supermemory-mcp` on every push to
`main` (`.github/workflows/docker.yml`).
