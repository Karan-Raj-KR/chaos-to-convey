import { isCoordinator } from "@/lib/coordinator-auth";
import { demoIntake } from "@/lib/fallbacks/swarm";
import { BadRequest, privateJson, readJson } from "@/lib/http";
import { incidentStore } from "@/lib/incident-store";
import { rateLimit } from "@/lib/rate-limit";
import { sosIntakeSchema } from "@/lib/schemas";
import { chennaiWarehouse, runSwarm } from "@/lib/swarm";
import { errorName } from "@/lib/errors";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  const demo = new URL(request.url).searchParams.get("demo") === "1";
  if (!demo && !isCoordinator(request)) {
    return privateJson({ error: "Sign in to the coordinator console." }, 401);
  }
  const limited = rateLimit(request, "swarm");
  if (limited) return limited;

  try {
    const payload = await readJson(request, 3 * 1024 * 1024);
    const usePreset = demo && payload !== null && typeof payload === "object"
      && !Array.isArray(payload) && Object.keys(payload).length === 0;
    const intake = sosIntakeSchema.safeParse(usePreset ? demoIntake : payload);
    if (!intake.success) {
      const issues = intake.error.issues.map(({ path, message }) => ({ path, message }));
      return privateJson({ error: "Invalid SOS intake", issues }, 400);
    }
    if (!demo && intake.data.multiHub) {
      return privateJson({ error: "Multi-hub planning is available in the batch exercise." }, 400);
    }
    const warehouse = demo ? chennaiWarehouse : incidentStore().warehouse();
    return privateJson(await runSwarm(intake.data, { demo, warehouse, preview: !demo }));
  } catch (error) {
    if (error instanceof BadRequest) return privateJson({ error: error.message }, error.status);
    console.error("Swarm preview failed", errorName(error));
    return privateJson({ error: "Could not assess the request. Try again." }, 503);
  }
}
