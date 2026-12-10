import { isDemoOnly } from "@/lib/deployment";
import { BadRequest, privateJson, readJson } from "@/lib/http";
import { incidentCreateSchema } from "@/lib/incidents";
import { incidentStore } from "@/lib/incident-store";
import { checkRateLimit, extractClientKey } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  if (process.env.NODE_ENV !== "test") {
    const rate = checkRateLimit(`incidents:${extractClientKey(request)}`, 30, 60_000);
    if (!rate.allowed) {
      return privateJson(
        { error: "Too many requests. Try again shortly." },
        429,
        { "Retry-After": String(rate.retryAfterSeconds) },
      );
    }
  }

  try {
    const body = await readJson(request);
    const parsed = incidentCreateSchema.safeParse(body);
    if (!parsed.success) {
      return privateJson(
        { error: parsed.error.issues[0]?.message ?? "Invalid SOS request." },
        400,
      );
    }

    if (isDemoOnly() && !("demo" in parsed.data)) {
      return privateJson({ error: "This server runs the synthetic exercise only." }, 403);
    }
    const created = incidentStore().create(parsed.data);
    return privateJson(
      {
        reference: created.reference,
        tracking: created.tracking,
        demoAccess: created.demoAccess,
        demo: created.demo,
      },
      201,
    );
  } catch (error) {
    if (error instanceof BadRequest) {
      return privateJson({ error: error.message }, error.status);
    }
    console.error(
      "Incident intake failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return privateJson({ error: "Could not save your request." }, 503);
  }
}
