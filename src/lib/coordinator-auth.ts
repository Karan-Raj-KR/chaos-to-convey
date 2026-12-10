import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { isDemoOnly } from "./deployment";

const COOKIE_NAME = "convoy_coord_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const fallbackSigningSecret = randomBytes(32).toString("hex");

function signingKey(): Buffer {
  const raw =
    process.env.COORDINATOR_SESSION_SECRET?.trim() ||
    process.env.COORDINATOR_ACCESS_KEY?.trim() ||
    fallbackSigningSecret;
  return createHmac("sha256", "convoy-session-key-v1").update(raw).digest();
}

function sha256Digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function parseCookies(header: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = val;
  }
  return result;
}

function sign(payload: string): string {
  return createHmac("sha256", signingKey()).update(payload).digest("base64url");
}

export function verifyAccessKey(candidate: string): boolean {
  const expected = process.env.COORDINATOR_ACCESS_KEY?.trim();
  if (isDemoOnly() || !expected || !candidate) return false;
  return timingSafeEqual(sha256Digest(candidate), sha256Digest(expected));
}

export function createSessionCookie(): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role: "coordinator", exp })).toString("base64url");
  const sig = sign(payload);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${payload}.${sig}; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800${secure}`;
}

export function clearSessionCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}

export function isCoordinator(request: Request): boolean {
  if (isDemoOnly()) return false;
  const cookies = parseCookies(request.headers.get("cookie"));
  const raw = cookies[COOKIE_NAME];
  if (!raw) return false;
  const [payload, sig] = raw.split(".", 2);
  if (!payload || !sig) return false;
  const expectedSig = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8")) as {
      role?: string;
      exp?: number;
    };
    const now = Date.now();
    return (
      parsed.role === "coordinator" &&
      typeof parsed.exp === "number" &&
      parsed.exp > now &&
      parsed.exp <= now + SESSION_TTL_MS + 60_000
    );
  } catch {
    return false;
  }
}
