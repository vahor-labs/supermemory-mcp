import { app } from "./app.js";
import { config } from "./config.js";

const server = Bun.serve({
  port: config.port,
  fetch: app.fetch,
});

console.log(
  `${config.serverName} listening on http://127.0.0.1:${server.port}/mcp (backend ${config.apiUrl})`,
);
