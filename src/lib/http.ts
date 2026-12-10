export class BadRequest extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function privateJson(body: unknown, status = 200, headers?: HeadersInit): Response {
  const out = new Headers(headers);
  out.set("Cache-Control", "no-store");
  out.set("Referrer-Policy", "no-referrer");
  return Response.json(body, { status, headers: out });
}

/** Private, uncached JSON error envelope shared by every API route. */
export function errorJson(message: string, status: number, headers?: HeadersInit): Response {
  return privateJson({ error: message }, status, headers);
}

const MAX_BODY_BYTES = 1024 * 1024;

export async function readJson(request: Request, maxBytes = MAX_BODY_BYTES): Promise<unknown> {
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (mediaType !== "application/json") throw new BadRequest("Send an application/json body.", 415);
  const reader = request.body?.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    if (reader) {
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        bytes += chunk.value.byteLength;
        if (bytes > maxBytes) {
          void reader.cancel().catch(() => console.warn("Could not cancel oversized JSON request"));
          throw new BadRequest("Request body exceeds the allowed size.", 413);
        }
        text += decoder.decode(chunk.value, { stream: true });
      }
      text += decoder.decode();
    }
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof BadRequest) throw error;
    throw new BadRequest("Expected a valid UTF-8 JSON body.", 400);
  } finally {
    reader?.releaseLock();
  }
}
