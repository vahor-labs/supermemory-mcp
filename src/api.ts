import type { SearchOptions } from "./search.schemas.js";

const requestTimeoutMs = 30_000;

const statusMessages: Record<number, string> = {
  400: "Invalid request",
  401: "Authentication failed",
  403: "Access denied",
  404: "Resource not found",
  409: "Resource conflict",
  429: "Rate limit exceeded",
};

function namespacePath(namespace: string) {
  return `/ns/${encodeURIComponent(namespace)}`;
}

function documentPath(namespace: string, id: string) {
  return `${namespacePath(namespace)}/document/${encodeURIComponent(id)}`;
}

export function createClient(apiUrl: string, bearer: string) {
  const headers = {
    Authorization: `Bearer ${bearer}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  async function request(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    path: string,
    body?: Record<string, unknown>,
  ): Promise<unknown> {
    const signal = AbortSignal.timeout(requestTimeoutMs);
    let response: Response;

    try {
      response = await fetch(`${apiUrl}${path}`, {
        method,
        headers,
        signal,
        body: JSON.stringify(body),
      });

      if (response.ok) {
        return await response.json();
      }

      await response.body?.cancel();
    } catch (error) {
      if (signal.aborted) {
        throw new Error("Supermemory request timed out.", { cause: error });
      }

      if (error instanceof SyntaxError) {
        throw new Error("Invalid response from Supermemory.", { cause: error });
      }

      throw new Error("Could not reach Supermemory.", { cause: error });
    }

    const message = statusMessages[response.status] ?? "Request failed";
    throw new Error(`Supermemory (${response.status}): ${message}.`);
  }

  return {
    spaces(page: number, limit: number) {
      return request("GET", `/ns?page=${page}&limit=${limit}`);
    },

    search(namespace: string, options: SearchOptions) {
      return request("POST", `${namespacePath(namespace)}/search`, {
        ...options,
        include: { documents: true },
      });
    },

    addDocument(namespace: string, content: string) {
      return request("POST", `${namespacePath(namespace)}/document`, {
        content,
        dreaming: "instant",
      });
    },

    getDocument(namespace: string, id: string) {
      return request("GET", documentPath(namespace, id));
    },

    updateDocument(namespace: string, id: string, content: string) {
      return request("PATCH", documentPath(namespace, id), {
        content,
        dreaming: "instant",
      });
    },

    getMemory(namespace: string, id: string) {
      return request(
        "GET",
        `${namespacePath(namespace)}/memories/${encodeURIComponent(id)}?include=related,documents`,
      );
    },

    profile(namespace: string) {
      return request("POST", `${namespacePath(namespace)}/profile`, {});
    },

    findMemories(namespace: string, query: string) {
      return request("POST", `${namespacePath(namespace)}/search`, {
        query,
        searchMode: "memories",
        limit: 5,
        threshold: 0.6,
      });
    },

    previewForget(namespace: string, query: string) {
      return request(
        "DELETE",
        `${namespacePath(namespace)}/memories/semantic`,
        {
          query,
          dryRun: true,
        },
      );
    },

    forgetByIds(namespace: string, ids: string[]) {
      return request("DELETE", `${namespacePath(namespace)}/memories`, { ids });
    },

    list(
      namespace: string,
      collection: "documents" | "memories",
      page: number,
      limit: number,
    ) {
      return request(
        "POST",
        `${namespacePath(namespace)}/list/${collection}?page=${page}&limit=${limit}`,
        {},
      );
    },
  };
}

export type SupermemoryClient = ReturnType<typeof createClient>;
