import { isIP } from "node:net";
import { privateJson } from "./http";

const limits = { audio: 15, incidents: 30, login: 10, tracking: 60, swarm: 30, "swarm-batch": 15 };
type Endpoint = keyof typeof limits;
const windowMs = 60_000;
const maxClients = 2000;
const windows = new Map<Endpoint, { clients: Map<string, number[]>; sweptAt: number }>();

function clientKey(request: Request): string {
  // Enable only behind an ingress that overwrites this header with a single client IP.
  const header = process.env.CONVOY_TRUSTED_IP_HEADER?.trim().toLowerCase();
  if (!header || !/^[a-z0-9-]+$/.test(header)) return "shared";
  const value = request.headers.get(header)?.trim();
  if (!value || value.includes("%") || !isIP(value)) return "shared";
  return isIP(value) === 6 ? new URL(`http://[${value}]`).hostname : value;
}

export function rateLimit(request: Request, endpoint: Endpoint): Response | undefined {
  const now = Date.now();
  const cutoff = now - windowMs;
  const window = windows.get(endpoint) ?? { clients: new Map<string, number[]>(), sweptAt: 0 };
  windows.set(endpoint, window);
  const { clients } = window;
  let key = clientKey(request);
  if (!clients.has(key) && clients.size >= maxClients) {
    if (window.sweptAt <= cutoff) {
      for (const [client, times] of clients) {
        if ((times.at(-1) ?? 0) <= cutoff) clients.delete(client);
      }
      window.sweptAt = now;
    }
    // Preserve active budgets under pressure. Additional clients share one window.
    if (clients.size >= maxClients) key = "overflow";
  }
  const times = (clients.get(key) ?? []).filter((time) => time > cutoff);
  if (times.length >= limits[endpoint]) {
    const retry = Math.ceil((times[0]! - cutoff) / 1000);
    return privateJson({ error: "Too many requests. Retry shortly." }, 429, { "Retry-After": String(retry) });
  }
  times.push(now);
  clients.set(key, times);
}

export function resetRateLimits(): void {
  windows.clear();
}
