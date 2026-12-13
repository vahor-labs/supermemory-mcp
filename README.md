# supermemory-mcp

A thin [Model Context Protocol](https://modelcontextprotocol.io) server (Hono +
[`@hono/mcp`](https://github.com/honojs/middleware/tree/main/packages/mcp) + MCP SDK,
stateless streamable HTTP at `/mcp`) that gives every MCP client
one shared memory backed by a **self-hosted** [Supermemory](https://supermemory.ai)
server (`supermemory-server`).

This independent gateway takes inspiration from the
[official Supermemory MCP server](https://github.com/supermemoryai/supermemory/tree/main/apps/mcp),
including its tool annotations, source references, and exact-match deletion behavior.
It uses the self-hosted REST API directly, with no account session or persistent active space.

## Tools

| Tool              | Purpose                                                                                                                                            |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_spaces`     | Find namespaces by description and inspect document and memory counts.                                                                             |
| `get_profile`     | Read stable facts, recent context, and custom profile sections.                                                                                    |
| `search_memory`   | Search facts and passages with source references. Set `searchMode` to `hybrid`, `memories`, or `chunks`, `limit` to 1–100, and `threshold` to 0–1. |
| `list_memories`   | List active facts. Pagination reflects the backend page before filtering forgotten and superseded entries.                                         |
| `get_memory`      | Inspect a memory by `memoryId`, including metadata, relationships, and source.                                                                     |
| `list_documents`  | Browse source summaries and processing status.                                                                                                     |
| `get_document`    | Read a source by `documentId`. Content is capped at 32,000 characters, with `contentTruncated` indicating a partial result.                        |
| `add_memory`      | Save new content for extraction.                                                                                                                   |
| `update_document` | Replace a document's full content by `documentId`, keeping its ID and metadata. Never submit a truncated excerpt as the replacement.               |
| `forget_memory`   | Forget extracted facts by ID or exact text, preserving source documents.                                                                           |

## How it works

- `POST /mcp` — streamable HTTP MCP endpoint, one stateless transport per request.
- Default auth: pass the Supermemory API key (`sm_…`, printed on first server boot /
  `cat /data/api-key` in the Docker image) as `Authorization: Bearer <key>`.
  The key is forwarded to the backend, so the backend remains the only
  admission control.
- Each request to the Supermemory v5 REST API times out after 30 seconds.
- `forget_memory` accepts up to 100 memory IDs. IDs take precedence over content.
  With content alone, the tool checks the five closest memories and forgets
  the first exact text match. Otherwise, it returns candidates for review
  and leaves the memories unchanged.

## Configuration

| Required variable               | Example                 | Purpose                                                  |
| ------------------------------- | ----------------------- | -------------------------------------------------------- |
| `PORT`                          | `8080`                  | HTTP listen port (1–65535, or 0 for an available port)   |
| `SUPERMEMORY_API_URL`           | `http://127.0.0.1:6767` | HTTP(S) base URL without credentials, query, or fragment |
| `SUPERMEMORY_DEFAULT_NAMESPACE` | `sm_project_default`    | Nonblank namespace used when a tool call omits one       |

All three variables are required at startup. Use a fixed port in Docker so the health check can reach the server.

## Restricted clients

Run a separate instance for an assistant that should only search, read profiles
and add memories. Keep the existing instance for trusted clients. On the
restricted instance set the three required variables above and all three below.

| Variable                 | Value                                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `MCP_ALLOWED_NAMESPACES` | Comma-separated exact names, e.g. `personal,personal_infrastructure,personal_project_example`. Include the default namespace. |
| `MCP_ACCESS_TOKEN`       | A distinct random bearer token, at least 32 characters from letters, digits, `_` and `-`.                                     |
| `MCP_UPSTREAM_KEY`       | The self-hosted Supermemory API key, supplied only to the gateway.                                                            |

Set `SUPERMEMORY_DEFAULT_NAMESPACE=personal` for this example. Partial
configuration stops startup. Omitting all three variables keeps the original
pass-through behavior. Use a private network or HTTPS and supply secrets via
the deployment's secret store. Give the client only its restricted endpoint
and the bearer token. Keep the upstream key and unrestricted client settings
out of the assistant's environment.

The token grants access to every listed namespace. All agents sharing it have
the same access. Each tool validates the exact namespace before contacting
Supermemory. The only tools are `search_memory`, `get_profile` and `add_memory`.
No global listing, direct ID lookup, replacement or deletion is available.
The gateway trusts the configured backend to isolate namespaces. It does
not inspect content for sensitive data. Never submit secrets or work data.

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

Use one `namespace` per project. Names can contain 1–100 ASCII letters, digits,
underscores, colons, or hyphens. Tools use `SUPERMEMORY_DEFAULT_NAMESPACE` when you omit it.

## Develop

Run `mise install` to select Bun canary for this project. Local development and CI use its built-in linter. The Docker runtime uses stable Bun.

```sh
bun install
bun fmt
bun lint
bun check

PORT=8080 SUPERMEMORY_API_URL=http://127.0.0.1:6767 SUPERMEMORY_DEFAULT_NAMESPACE=sm_project_default bun run dev
```

## Docker

Pushes to `main` and manual runs of `.github/workflows/docker.yml` build and
publish `ghcr.io/vahor-labs/supermemory-mcp` only after formatting, linting,
and type checking pass.
