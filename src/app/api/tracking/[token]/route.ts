import { isDemoOnly } from "@/lib/deployment";
import { errorJson, privateJson } from "@/lib/http";
import { tokenSchema } from "@/lib/incidents";
import { incidentStore } from "@/lib/incident-store";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
): Promise<Response> {
  const limited = rateLimit(request, "tracking");
  if (limited) return limited;

  const { token } = await context.params;
  if (!tokenSchema.safeParse(token).success) {
    return errorJson("Tracking link not found.", 404);
  }

  const view = incidentStore().trackingView(token);
  if (!view || (isDemoOnly() && !view.demo)) {
    return errorJson("Tracking link not found.", 404);
  }

  return privateJson(view, 200);
}
