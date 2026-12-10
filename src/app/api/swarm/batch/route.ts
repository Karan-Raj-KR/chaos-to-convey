import { isCoordinator } from "@/lib/coordinator-auth";
import { getInitialHubRecords } from "@/lib/demo-hubs";
import { BadRequest, privateJson, readJson } from "@/lib/http";
import { checkRateLimit, extractClientKey } from "@/lib/rate-limit";
import { batchSosIntakeSchema } from "@/lib/schemas";
import { runSwarmBatch } from "@/lib/swarm";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  const demo = new URL(request.url).searchParams.get("demo") === "1";
  if (!demo) {
    return isCoordinator(request)
      ? privateJson({ error: "Batch dispatch is a simulation. Open the coordinator console for live assignments." }, 403)
      : privateJson({ error: "Open the batch exercise with demo=1." }, 401);
  }

  if (process.env.NODE_ENV !== "test") {
    const rate = checkRateLimit(`swarm-batch:${extractClientKey(request)}`, 15, 60_000);
    if (!rate.allowed) {
      return privateJson({ error: "Rate limit exceeded. Retry shortly." }, 429, {
        "Retry-After": String(rate.retryAfterSeconds),
      });
    }
  }
  try {
    const parsed = batchSosIntakeSchema.safeParse(await readJson(request, 3 * 1024 * 1024));
    if (!parsed.success) {
      const issues = parsed.error.issues.map(({ path, message }) => ({ path, message }));
      return privateJson({ error: "Invalid batch SOS intake", issues }, 400);
    }
    const initialHubs = getInitialHubRecords();
    const hubs = parsed.data.multiHub ? initialHubs : initialHubs.slice(0, 1);
    const batch = await runSwarmBatch(parsed.data.requests, { demo: true, hubs });
    return privateJson({ mode: "DEMO", ...batch });
  } catch (error) {
    if (error instanceof BadRequest) return privateJson({ error: error.message }, error.status);
    console.error("Batch exercise failed", error instanceof Error ? error.name : "UnknownError");
    return privateJson({ error: "Could not run the exercise. Try again." }, 503);
  }
}
