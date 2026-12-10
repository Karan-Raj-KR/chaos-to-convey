import { isDemoOnly } from "@/lib/deployment";
import { z } from "zod";
import {
  clearSessionCookie,
  createSessionCookie,
  isCoordinator,
  verifyAccessKey,
} from "@/lib/coordinator-auth";
import { BadRequest, privateJson, readJson } from "@/lib/http";
import { checkRateLimit, extractClientKey } from "@/lib/rate-limit";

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
  if (process.env.NODE_ENV !== "test") {
    const rate = checkRateLimit(`login:${extractClientKey(request)}`, 10, 60_000);
    if (!rate.allowed) {
      return privateJson(
        { error: "Too many login attempts. Retry shortly." },
        429,
        { "Retry-After": String(rate.retryAfterSeconds) },
      );
    }
  }

  try {
    if (!process.env.COORDINATOR_ACCESS_KEY?.trim()) {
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

export async function DELETE(): Promise<Response> {
  return privateJson(
    { authenticated: false },
    200,
    { "Set-Cookie": clearSessionCookie() },
  );
}
