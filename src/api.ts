/** Typed client for the self-hosted Supermemory v5 REST API. */

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    body: string,
  ) {
    super(`supermemory API ${status}: ${body.slice(0, 500)}`);
    this.name = "ApiError";
  }
}

export interface SupermemoryClient {
  search(namespace: string, query: string): Promise<unknown>;
  addDocument(namespace: string, content: string): Promise<unknown>;
  profile(namespace: string): Promise<unknown>;
  forget(namespace: string, args: { ids?: string[]; content?: string }): Promise<unknown>;
  documents(namespace: string, page: number, limit: number): Promise<unknown>;
  memories(namespace: string, page: number, limit: number): Promise<unknown>;
}

export function createClient(apiUrl: string, bearer: string): SupermemoryClient {
  async function call(path: string, body?: unknown): Promise<unknown> {
    const res = await fetch(`${apiUrl}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${bearer}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new ApiError(res.status, text);
    return text ? JSON.parse(text) : {};
  }

  const ns = (namespace: string) => `/ns/${encodeURIComponent(namespace)}`;

  return {
    search: (namespace, query) => call(`${ns(namespace)}/search`, { query }),
    addDocument: (namespace, content) =>
      call(`${ns(namespace)}/document`, { content, dreaming: "instant" }),
    profile: (namespace) => call(`${ns(namespace)}/profile`),
    forget: (namespace, args) => call(`${ns(namespace)}/forget`, args),
    documents: (namespace, page, limit) =>
      call(`${ns(namespace)}/documents?page=${page}&limit=${limit}`),
    memories: (namespace, page, limit) =>
      call(`${ns(namespace)}/memories?page=${page}&limit=${limit}`),
  };
}
