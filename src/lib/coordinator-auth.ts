import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isDemoOnly } from "./deployment";
import { incidentStore } from "./incident-store";

const cookieName = "convoy_coord_session";
const ttlSeconds = 8 * 60 * 60;
// Reject placeholders from earlier versions of the public setup instructions.
const exampleKeys = new Set(["replace_with_long_random_coordinator_secret", "your_long_random_coordinator_secret"]);

export function coordinatorKey(): string | undefined {
  const key = process.env.COORDINATOR_ACCESS_KEY?.trim();
  if (isDemoOnly() || !key || exampleKeys.has(key)) return undefined;
  return key;
}

export function verifyAccessKey(candidate: string): boolean {
  const key = coordinatorKey();
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return Boolean(key && candidate && timingSafeEqual(hash(candidate), hash(key)));
}

function sessionDigest(token: string, key: string): string {
  return createHmac("sha256", key).update(process.env.COORDINATOR_SESSION_SECRET ?? "")
    .update("\0").update(token).digest("hex");
}

function cookie(value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function requestDigest(request: Request): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  const pair = header.split(";").map(part => part.trim()).find(part => part.startsWith(`${cookieName}=`));
  const token = pair?.slice(cookieName.length + 1);
  const key = coordinatorKey();
  if (key && token && /^[a-zA-Z0-9_-]{43}$/.test(token)) return sessionDigest(token, key);
}

export function createSessionCookie(): string {
  const key = coordinatorKey();
  if (!key) throw new Error("Coordinator login is unavailable.");
  const token = randomBytes(32).toString("base64url");
  incidentStore().saveSession(sessionDigest(token, key), Date.now() + ttlSeconds * 1000);
  return cookie(token, ttlSeconds);
}

export function clearSessionCookie(request: Request): string {
  const digest = requestDigest(request);
  if (digest) incidentStore().revokeSession(digest);
  return cookie("", 0);
}

export function isCoordinator(request: Request): boolean {
  const digest = requestDigest(request);
  return Boolean(digest && incidentStore().hasSession(digest));
}
