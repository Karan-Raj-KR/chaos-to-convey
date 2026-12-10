import { isCoordinator } from "@/lib/coordinator-auth";
import { demoIntake } from "@/lib/fallbacks/swarm";
import { privateJson } from "@/lib/http";
import { checkRateLimit, extractClientKey } from "@/lib/rate-limit";
import { sosIntakeSchema } from "@/lib/schemas";
import { chennaiWarehouse, runSwarm } from "@/lib/swarm";
import {
  commitWarehouseRemaining,
  getAllHubInventories,
  getWarehouseInventory,
  withWarehouseLock,
} from "@/lib/warehouse-store";

export const runtime = "nodejs";
export const maxDuration = 60;

const maxBodyBytes = 3 * 1024 * 1024;

export async function POST(request: Request): Promise<Response> {
  if (process.env.NODE_ENV !== "test") {
    const rate = checkRateLimit(`swarm:${extractClientKey(request)}`, 30, 60_000);
    if (!rate.allowed) {
      return privateJson(
        { error: "Rate limit exceeded. Retry shortly." },
        429,
        { "Retry-After": String(rate.retryAfterSeconds) },
      );
    }
  }

  const demo = new URL(request.url).searchParams.get("demo") === "1";
  if (!demo && !isCoordinator(request)) {
    return privateJson({ error: "Sign in to the coordinator console." }, 401);
  }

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
          return privateJson({ error: "SOS request exceeds 3 MiB" }, 413);
        }
        json += decoder.decode(chunk.value, { stream: true });
      }
      json += decoder.decode();
    }
    payload = JSON.parse(json);
  } catch {
    return privateJson({ error: "Expected a valid UTF-8 JSON request body" }, 400);
  } finally {
    reader?.releaseLock();
  }

  const usePreset =
    demo &&
    payload !== null &&
    typeof payload === "object" &&
    !Array.isArray(payload) &&
    Object.keys(payload).length === 0;
  const intake = sosIntakeSchema.safeParse(usePreset ? demoIntake : payload);
  if (!intake.success) {
    const issues = intake.error.issues.map(({ path, message }) => ({ path, message }));
    return privateJson({ error: "Invalid SOS intake", issues }, 400);
  }

  if (demo) {
    const warehouse = {
      hubId: chennaiWarehouse.hubId,
      stock: { ...chennaiWarehouse.stock },
    };
    const result = await runSwarm(intake.data, { demo: true, warehouse });
    return privateJson(result);
  }

  const result = await withWarehouseLock(async () => {
    const useMultiHub = Boolean(intake.data.multiHub);
    const warehouse = getWarehouseInventory(chennaiWarehouse.hubId);
    const hubs = useMultiHub ? getAllHubInventories() : undefined;
    const output = await runSwarm(intake.data, { demo: false, warehouse, hubs });
    if (output.decision.status === "DISPATCH") {
      commitWarehouseRemaining(output.allocation.remaining, output.decision.hubId);
    }
    return {
      ...output,
      hubs: getAllHubInventories(),
    };
  });

  return privateJson(result);
}
