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

- `GET /health` returns HTTP 200 and `{"ok":true}` without contacting the Supermemory backend.
- `POST /mcp` — streamable HTTP MCP endpoint, one stateless transport per request.
- Auth: pass the Supermemory API key (`sm_…`, printed on first server boot /
  `cat /data/api-key` in the Docker image) as `Authorization: Bearer <key>`.
  The key is forwarded to the backend, so the backend remains the only
  admission control.
- Each request to the Supermemory v5 REST API times out after 30 seconds.
- Both `add_memory` and `update_document` request `dreaming: "instant"`.
  The [v5 API](https://memory.vahor.fr/openapi.json) bills one extra operation
  per document. Extraction is asynchronous even when the document status is
  `done`. Verify updated facts with `search_memory` before relying on them.
- `forget_memory` accepts up to 100 memory IDs. IDs take precedence over content.
  With content alone, the tool forgets a fact only if exactly one of the five
  closest memories matches verbatim. Otherwise it returns candidates for review.
  If none match exactly and the query fits the 2,000-character API limit,
  `semanticMatches` also lists suggestions from a read-only semantic preview
  (`dryRun: true`). Review them before submitting IDs.

## Configuration

| Required variable               | Example                 | Purpose                                                  |
| ------------------------------- | ----------------------- | -------------------------------------------------------- |
| `PORT`                          | `8080`                  | HTTP listen port (1–65535, or 0 for an available port)   |
| `SUPERMEMORY_API_URL`           | `http://127.0.0.1:6767` | HTTP(S) base URL without credentials, query, or fragment |
| `SUPERMEMORY_DEFAULT_NAMESPACE` | `sm_project_default`    | Nonblank namespace used when a tool call omits one       |

All three variables are required at startup. Use a fixed port in Docker so the health check can reach the server.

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
