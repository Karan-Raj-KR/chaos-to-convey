import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as login } from "@/app/api/coordinator/session/route";
import { readJson } from "@/lib/http";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";

afterEach(() => {
  resetRateLimits();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("HTTP boundaries", () => {
  it("applies the login budget through the public handler and reopens it at the window boundary", async () => {
    vi.useFakeTimers();
    vi.stubEnv("COORDINATOR_ACCESS_KEY", "local-test-key");
    vi.stubEnv("CONVOY_TRUSTED_IP_HEADER", "");
    const attempt = (index: number) => login(new Request("http://localhost/api/coordinator/session", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Real-IP": `192.0.2.${index}` },
      body: JSON.stringify({ key: "wrong" }),
    }));
    for (let i = 0; i < 10; i++) expect((await attempt(i)).status).toBe(401);
    const limited = await attempt(10);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("60");
    vi.advanceTimersByTime(59_999);
    expect((await attempt(11)).headers.get("Retry-After")).toBe("1");
    vi.advanceTimersByTime(1);
    expect((await attempt(12)).status).toBe(401);
  });

  it("isolates trusted client and endpoint budgets and keeps active limits under capacity pressure", () => {
    vi.stubEnv("CONVOY_TRUSTED_IP_HEADER", "x-real-ip");
    const client = (ip: string) => new Request("http://localhost", { headers: { "x-real-ip": ip } });
    for (let i = 0; i < 10; i++) expect(rateLimit(client("2001:db8::1"), "login")).toBeUndefined();
    for (let i = 0; i < 2010; i++) rateLimit(client(`2001:db8:1::${i.toString(16)}`), "login");
    expect(rateLimit(client("2001:db8:0:0:0:0:0:1"), "login")?.status).toBe(429);
    expect(rateLimit(client("2001:db8::1"), "incidents")).toBeUndefined();
  });

  it("checks the media type, UTF-8 and cumulative byte limit on streamed JSON", async () => {
    const stream = (chunks: Uint8Array[], type = "application/json") => new Request("http://localhost", {
      method: "POST", headers: { "Content-Type": type },
      body: new ReadableStream({ start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      } }), duplex: "half",
    } as RequestInit);
    const bytes = new TextEncoder().encode('"சென்னை"');
    const chunks = [bytes.slice(0, 3), bytes.slice(3)];
    await expect(readJson(stream(chunks), bytes.length)).resolves.toBe("சென்னை");
    await expect(readJson(stream(chunks), bytes.length - 1)).rejects.toMatchObject({ status: 413 });
    await expect(readJson(stream([Uint8Array.of(0xff)]))).rejects.toMatchObject({ status: 400 });
    await expect(readJson(stream(chunks, "text/plain"))).rejects.toMatchObject({ status: 415 });
  });
});
