import { demoIntake } from "@/lib/fallbacks/swarm";
import { sosIntakeSchema } from "@/lib/schemas";
import { bengaluruWarehouse, runSwarm } from "@/lib/swarm";
import {
  commitWarehouseRemaining,
  getWarehouseInventory,
} from "@/lib/warehouse-store";

export const runtime = "nodejs";
export const maxDuration = 60;

const maxBodyBytes = 3 * 1024 * 1024;

export async function POST(request: Request): Promise<Response> {
  const demo = new URL(request.url).searchParams.get("demo") === "1";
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
          void reader.cancel().catch(() => console.warn("Could not cancel oversized swarm request"));
          return Response.json({ error: "SOS request exceeds 3 MiB" }, { status: 413 });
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

  const usePreset = demo && payload !== null && typeof payload === "object"
    && !Array.isArray(payload) && Object.keys(payload).length === 0;
  const intake = sosIntakeSchema.safeParse(usePreset ? demoIntake : payload);
  if (!intake.success) {
    const issues = intake.error.issues.map(({ path, message }) => ({ path, message }));
    return Response.json({ error: "Invalid SOS intake", issues }, { status: 400 });
  }

  const warehouse = demo
    ? { hubId: bengaluruWarehouse.hubId, stock: { ...bengaluruWarehouse.stock } }
    : getWarehouseInventory();

  const result = await runSwarm(intake.data, { demo, warehouse });
  if (!demo && result.decision.status === "DISPATCH") {
    commitWarehouseRemaining(result.allocation.remaining);
  }

  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
