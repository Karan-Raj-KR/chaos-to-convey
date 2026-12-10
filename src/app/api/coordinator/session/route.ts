import { isDemoOnly } from "@/lib/deployment";
import { z } from "zod";
import {
  clearSessionCookie,
  coordinatorKey,
  createSessionCookie,
  isCoordinator,
  verifyAccessKey,
} from "@/lib/coordinator-auth";
import { BadRequest, privateJson, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const loginSchema = z.strictObject({
  key: z.string().min(1).max(200),
});

export async function GET(request: Request): Promise<Response> {
  return privateJson({ authenticated: isCoordinator(request) });
}

export async function POST(request: Request): Promise<Response> {
  if (isDemoOnly()) return privateJson({ error: "Open a demo exercise from Request Help." }, 403);
  const limited = rateLimit(request, "login");
  if (limited) return limited;

  try {
    if (!coordinatorKey()) {
      return privateJson(
        { error: "Coordinator access key is not configured on this server." },
        503,
      );
    }
    const body = await readJson(request);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success || !verifyAccessKey(parsed.data.key)) {
      return privateJson({ error: "Invalid coordinator access key." }, 401);
    }
    return privateJson(
      { authenticated: true },
      200,
      { "Set-Cookie": createSessionCookie() },
    );
  } catch (error) {
    if (error instanceof BadRequest) {
      return privateJson({ error: error.message }, error.status);
    }
    return privateJson({ error: "Unable to verify coordinator session." }, 503);
  }
}

export async function DELETE(request: Request): Promise<Response> {
  return privateJson(
    { authenticated: false },
    200,
    { "Set-Cookie": clearSessionCookie(request) },
  );
}
