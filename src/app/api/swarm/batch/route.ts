import { isCoordinator } from "@/lib/coordinator-auth";
import { privateJson } from "@/lib/http";
import { checkRateLimit, extractClientKey } from "@/lib/rate-limit";
import { batchSosIntakeSchema } from "@/lib/schemas";
import { runSwarmBatch } from "@/lib/swarm";
import {
  commitWarehouseRemaining,
  getAllHubInventories,
  getInitialHubRecords,
  withWarehouseLock,
} from "@/lib/warehouse-store";

export const runtime = "nodejs";
export const maxDuration = 60;

const maxBodyBytes = 3 * 1024 * 1024;

export async function POST(request: Request): Promise<Response> {
  if (process.env.NODE_ENV !== "test") {
    const rate = checkRateLimit(`swarm-batch:${extractClientKey(request)}`, 15, 60_000);
    if (!rate.allowed) {
      return Response.json(
        { error: "Rate limit exceeded. Retry shortly." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }
  }

  const demo = new URL(request.url).searchParams.get("demo") === "1";
  if (!demo && !isCoordinator(request)) return privateJson({ error: "Coordinator access required." }, 401);
  const reader = request.body?.getReader();
  let payload: unknown;
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let json = "";
    if (reader) {
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        bytes += chunk.value.byteLength;
        if (bytes > maxBodyBytes) {
          void reader.cancel().catch(() => console.warn("Could not cancel oversized batch request"));
          return Response.json({ error: "Batch SOS request exceeds 3 MiB" }, { status: 413 });
        }
        json += decoder.decode(chunk.value, { stream: true });
      }
      json += decoder.decode();
    }
    payload = JSON.parse(json);
  } catch {
    return Response.json({ error: "Expected a valid UTF-8 JSON request body" }, { status: 400 });
  } finally {
    reader?.releaseLock();
  }

  const parsed = batchSosIntakeSchema.safeParse(payload);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(({ path, message }) => ({ path, message }));
    return Response.json({ error: "Invalid batch SOS intake", issues }, { status: 400 });
  }

  if (demo) {
    const initialHubs = getInitialHubRecords();
    const hubs = parsed.data.multiHub ? initialHubs : [initialHubs[0]!];
    const batch = await runSwarmBatch(parsed.data.requests, { demo: true, hubs });
    return Response.json(
      { mode: "DEMO", ...batch },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const batch = await withWarehouseLock(async () => {
    const currentHubs = getAllHubInventories();
    const hubs = parsed.data.multiHub ? currentHubs : [currentHubs[0]!];
    const output = await runSwarmBatch(parsed.data.requests, { demo: false, hubs });
    for (const hub of output.hubsAfterBatch) {
      commitWarehouseRemaining(hub.stock, hub.hubId);
    }
    return {
      mode: output.results.every((entry) => entry.result.mode === "LIVE") ? "LIVE" : "DEGRADED",
      ...output,
      hubsAfterBatch: getAllHubInventories(),
    };
  });

  return Response.json(batch, {
    headers: { "Cache-Control": "no-store" },
  });
}
