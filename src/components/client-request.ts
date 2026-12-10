export async function requestData<T>(
  url: string,
  options: {
    method?: "GET" | "POST" | "DELETE";
    body?: unknown;
    headers?: HeadersInit;
    timeoutMs?: number;
  } = {},
): Promise<{ ok: true; status: number; data: T } | { ok: false; status: number; error: string }> {
  try {
    const headers = new Headers(options.headers);
    if (options.body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const response = await fetch(url, {
      method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });

    const data = (await response.json()) as T & { error?: string };
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: data?.error ?? `Request failed with HTTP ${response.status}`,
      };
    }
    return { ok: true, status: response.status, data };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      error: error instanceof Error ? error.message : "Network request failed.",
    };
  }
}
