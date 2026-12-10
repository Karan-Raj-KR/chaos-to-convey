import { isCoordinator } from "@/lib/coordinator-auth";
import { privateJson } from "@/lib/http";
import { incidentStore } from "@/lib/incident-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  if (!isCoordinator(request)) {
    return privateJson({ error: "Sign in to the coordinator console." }, 401);
  }
  return privateJson(incidentStore().warehouse());
}
