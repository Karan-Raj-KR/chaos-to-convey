import { isDemoOnly } from "@/lib/deployment";
import { BadRequest, errorJson, privateJson, readJson } from "@/lib/http";
import { incidentCreateSchema } from "@/lib/incidents";
import { incidentStore } from "@/lib/incident-store";
import { rateLimit } from "@/lib/rate-limit";
import { errorName } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const limited = rateLimit(request, "incidents");
  if (limited) return limited;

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
      return errorJson("This server runs the synthetic exercise only.", 403);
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
      return errorJson(error.message, error.status);
    }
    console.error(
      "Incident intake failed",
      errorName(error),
    );
    return errorJson("Could not save your request.", 503);
  }
}
