import { isDemoOnly } from "@/lib/deployment";
import { privateJson } from "@/lib/http";
import { tokenSchema } from "@/lib/incidents";
import { incidentStore } from "@/lib/incident-store";
import { checkRateLimit, extractClientKey } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
): Promise<Response> {
  if (process.env.NODE_ENV !== "test") {
    const rate = checkRateLimit(`tracking:${extractClientKey(request)}`, 60, 60_000);
    if (!rate.allowed) {
      return privateJson(
        { error: "Too many status requests. Retry shortly." },
        429,
        { "Retry-After": String(rate.retryAfterSeconds) },
      );
    }
  }

  const { token } = await context.params;
  if (!tokenSchema.safeParse(token).success) {
    return privateJson({ error: "Tracking link not found." }, 404);
  }

  const view = incidentStore().trackingView(token);
  if (!view || (isDemoOnly() && !view.demo)) {
    return privateJson({ error: "Tracking link not found." }, 404);
  }

  return privateJson(view, 200);
}
