import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as loginSession, GET as checkSession, DELETE as logoutSession } from "@/app/api/coordinator/session/route";
import { DELETE as hubDelete, GET as hubGet, POST as hubPost } from "@/app/api/hub/[...path]/route";
import { POST as createIncident } from "@/app/api/incidents/route";
import { POST as postSwarm } from "@/app/api/swarm/route";
import { POST as postSwarmBatch } from "@/app/api/swarm/batch/route";
import { GET as getWarehouse } from "@/app/api/warehouse/route";
import { GET as getTracking } from "@/app/api/tracking/[token]/route";
import { exercise } from "@/lib/chennai";
import { createSessionCookie, isCoordinator, verifyAccessKey } from "@/lib/coordinator-auth";
import { runSwarm } from "@/lib/swarm";
import { incidentStore } from "@/lib/incident-store";
import { checkRateLimit, extractClientKey, resetRateLimits } from "@/lib/rate-limit";


const mockGenerateContent = vi.hoisted(() => vi.fn());

vi.mock("@google/genai/node", () => ({
  GoogleGenAI: class {
    models = {
      generateContent: mockGenerateContent,
    };
  },
}));

function makeWeatherResponse() {
  const recentLocalIso = new Date(Date.now() - 60_000).toISOString().slice(0, 19);
  return new Response(
    JSON.stringify({
      current: {
        time: recentLocalIso,
        interval: 900,
        temperature_2m: 27.4,
        relative_humidity_2m: 91,
        precipitation: 6.4,
        rain: 6.4,
        weather_code: 63,
        wind_speed_10m: 22.5,
      },
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

function mockSwarmPipelineForChennai(options?: { insulin?: number; routeVeto?: boolean }) {
  const insulin = options?.insulin ?? 1;
  const routeVeto = options?.routeVeto ?? false;
  mockGenerateContent.mockImplementation(async ({ config }: { config?: { systemInstruction?: string } }) => {
    const prompt = config?.systemInstruction ?? "";
    if (prompt.includes("TriageAgent")) {
      return {
        text: JSON.stringify({
          locality: "Velachery",
          priority: "P1",
          incidentType: "MEDICAL",
          affectedCount: 3,
          requiredSupplies: { insulinPacks: insulin, rescueBoats: 1, foodCrates: 0 },
          triageReasoning: "Diabetic patient stranded near Velachery MRTS.",
        }),
      };
    }
    if (prompt.includes("HazardAgent")) {
      return {
        text: JSON.stringify({
          vetoes: routeVeto
            ? [{ routeId: "R1", reason: "Velachery Main Rd waist-deep flooding." }]
            : [],
          reason: "Heavy rain across South Chennai; R1 excluded when flooded.",
        }),
      };
    }
    if (prompt.includes("InventoryAgent")) {
      return {
        text: JSON.stringify({
          reason: "Verified stock against Chennai hub reserve.",
        }),
      };
    }
    return {
      text: JSON.stringify({
        routeId: "R2",
        reason: "Cleared alternate OMR route selected.",
      }),
    };
  });
}

function extractCookiePair(setCookie: string | null): string {
  expect(setCookie).toBeTruthy();
  return (setCookie ?? "").split(";")[0] ?? "";
}

describe("API routes & stores coverage", () => {
  const originalKey = process.env.COORDINATOR_ACCESS_KEY;
  const originalSecret = process.env.COORDINATOR_SESSION_SECRET;
  const originalGemini = process.env.GEMINI_API_KEY;
  const originalDb = process.env.CONVOY_DB_PATH;
  const tempDir = mkdtempSync(join(tmpdir(), "convoy-api-cov-"));

  beforeEach(() => {
    mockGenerateContent.mockReset();
    process.env.COORDINATOR_ACCESS_KEY = "chennai-ops-secret-key";
    process.env.COORDINATOR_SESSION_SECRET = "session-signing-secret-for-tests";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.CONVOY_DB_PATH = join(tempDir, "incidents.sqlite");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.includes("open-meteo.com")) return makeWeatherResponse();
        throw new Error("Unexpected network request in API test");
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    if (originalKey === undefined) delete process.env.COORDINATOR_ACCESS_KEY;
    else process.env.COORDINATOR_ACCESS_KEY = originalKey;
    if (originalSecret === undefined) delete process.env.COORDINATOR_SESSION_SECRET;
    else process.env.COORDINATOR_SESSION_SECRET = originalSecret;
    if (originalGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGemini;
    if (originalDb === undefined) delete process.env.CONVOY_DB_PATH;
    else process.env.CONVOY_DB_PATH = originalDb;
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("enforces coordinator session login, validation, and cookie clearing", async () => {
    const savedKey = process.env.COORDINATOR_ACCESS_KEY;
    delete process.env.COORDINATOR_ACCESS_KEY;
    const missingRes = await loginSession(
      new Request("http://localhost/api/coordinator/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "anything" }),
      }),
    );
    expect(missingRes.status).toBe(503);
    process.env.COORDINATOR_ACCESS_KEY = savedKey;

    const badJsonRes = await loginSession(
      new Request("http://localhost/api/coordinator/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
    );
    expect(badJsonRes.status).toBe(400);

    const wrongKeyRes = await loginSession(
      new Request("http://localhost/api/coordinator/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "wrong-key" }),
      }),
    );
    expect(wrongKeyRes.status).toBe(401);

    const okRes = await loginSession(
      new Request("http://localhost/api/coordinator/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "chennai-ops-secret-key" }),
      }),
    );
    expect(okRes.status).toBe(200);
    const cookie = extractCookiePair(okRes.headers.get("set-cookie"));

    const authedCheck = await checkSession(
      new Request("http://localhost/api/coordinator/session", {
        headers: { cookie },
      }),
    );
    expect(await authedCheck.json()).toEqual({ authenticated: true });

    const unauthedCheck = await checkSession(
      new Request("http://localhost/api/coordinator/session"),
    );
    expect(await unauthedCheck.json()).toEqual({ authenticated: false });

    const logoutRes = await logoutSession();
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("reads the coordinator ledger from both live endpoints and keeps previews read-only", async () => {
    expect((await getWarehouse(new Request("http://localhost/api/warehouse"))).status).toBe(401);
    const loginRes = await loginSession(new Request("http://localhost/api/coordinator/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: "chennai-ops-secret-key" }),
    }));
    const cookie = extractCookiePair(loginRes.headers.get("set-cookie"));
    const warehouse = () => getWarehouse(new Request("http://localhost/api/warehouse", { headers: { cookie } }));
    const routes = [
      { id: "R1", directions: "Guindy to Velachery via Main Rd", condition: "FLOODED" },
      { id: "R2", directions: "Guindy to Velachery via OMR", condition: "CLEAR" },
    ];
    const preview = (multiHub = false) => postSwarm(new Request("http://localhost/api/swarm", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ sosText: "Velachery MRTS need insulin and boat", multiHub, routes }),
    }));

    mockSwarmPipelineForChennai({ insulin: 1, routeVeto: true });
    expect(await (await preview()).json()).toMatchObject({
      decision: { status: "DISPATCH", hubId: "MAA-RELIEF", smsPacket: null },
      allocation: { cargo: { insulinPacks: 1 } },
    });
    expect(await (await warehouse()).json()).toMatchObject({ stock: { insulinPacks: 1 } });
    expect((await preview(true)).status).toBe(400);

    const store = incidentStore();
    const { id } = store.create({ sosText: exercise.sosText, landmark: exercise.landmark });
    const reviewing = store.beginReview(id, { action: "assess", revision: 0, roads: exercise.roads });
    const plan = await runSwarm({ sosText: exercise.sosText, routes: exercise.roads }, { demo: true, preview: true });
    const assessed = store.finishReview(id, reviewing.revision, plan);
    store.act(id, { action: "assign", revision: assessed.revision });

    expect(await (await warehouse()).json()).toMatchObject({ stock: { insulinPacks: 0 } });
    expect(await (await preview()).json()).toMatchObject({
      allocation: { cargo: { insulinPacks: 0 }, shortage: { insulinPacks: 1 } },
    });
    expect(await (await warehouse()).json()).toMatchObject({ stock: { insulinPacks: 0 } });
  });

  it("keeps batch arbitration confined to the isolated simulation", async () => {
    const unauth = await postSwarmBatch(
      new Request("http://localhost/api/swarm/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requests: [] }),
      }),
    );
    expect(unauth.status).toBe(401);

    const demoBad = await postSwarmBatch(
      new Request("http://localhost/api/swarm/batch?demo=1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requests: [{ sosText: "Only one request fails min(2)" }] }),
      }),
    );
    expect(demoBad.status).toBe(400);

    const demoOk = await postSwarmBatch(
      new Request("http://localhost/api/swarm/batch?demo=1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: [
            {
              sosText: "Velachery diabetic urgent insulin",
              routes: [{ id: "R1", directions: "Guindy to Velachery", condition: "CLEAR" }],
            },
            {
              sosText: "Saidapet senior citizen stranded food packets",
              routes: [{ id: "R2", directions: "Guindy to Saidapet", condition: "CLEAR" }],
            },
          ],
          multiHub: true,
        }),
      }),
    );
    expect(demoOk.status).toBe(200);
    const demoBatch = (await demoOk.json()) as { mode: string; results: unknown[] };
    expect(demoBatch.mode).toBe("DEMO");
    expect(demoBatch.results).toHaveLength(2);

    const loginRes = await loginSession(
      new Request("http://localhost/api/coordinator/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "chennai-ops-secret-key" }),
      }),
    );
    const cookie = extractCookiePair(loginRes.headers.get("set-cookie"));

    const rejected = await postSwarmBatch(new Request("http://localhost/api/swarm/batch", {
      method: "POST", headers: { cookie },
    }));
    expect(rejected.status).toBe(403);
    expect(mockGenerateContent).not.toHaveBeenCalled();
  });

  it("validates /api/incidents payload errors and returns queueSummaries()", async () => {
    const badJson = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{invalid",
      }),
    );
    expect(badJson.status).toBe(400);

    const missingLocation = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sosText: "Need help immediately near flooded street" }),
      }),
    );
    expect(missingLocation.status).toBe(400);

    const oversized = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sosText: "x".repeat(1_050_000),
          landmark: "Velachery",
        }),
      }),
    );
    expect(oversized.status).toBe(413);

    const valid = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sosText: "Velachery water rising inside house, need insulin.",
          languageHint: "en",
          landmark: "Velachery MRTS",
        }),
      }),
    );
    expect(valid.status).toBe(201);

    const summaries = incidentStore().queueSummaries();
    expect(summaries.length).toBeGreaterThanOrEqual(1);
    expect(summaries[0]?.location).toBe("Velachery MRTS");
    expect(summaries[0]?.reference).toMatch(/^CNV-/);
  });

  it("routes /api/hub/[...path] across incidents, tracking, coordinator, session, weather, and 404", async () => {
    const weatherRes = await hubGet(new Request("http://localhost/api/hub/weather"), {
      params: Promise.resolve({ path: ["weather"] }),
    });
    expect(weatherRes.status).toBe(200);

    const createdRes = await hubPost(
      new Request("http://localhost/api/hub/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demo: true }),
      }),
      { params: Promise.resolve({ path: ["incidents"] }) },
    );
    expect(createdRes.status).toBe(201);
    const created = (await createdRes.json()) as { tracking: string; demoAccess: string };

    const trackRes = await hubGet(
      new Request(`http://localhost/api/hub/tracking/${created.tracking}`),
      { params: Promise.resolve({ path: ["tracking", created.tracking] }) },
    );
    expect(trackRes.status).toBe(200);

    const coordRes = await hubGet(
      new Request("http://localhost/api/hub/coordinator", {
        headers: { "X-Convoy-Exercise": created.demoAccess },
      }),
      { params: Promise.resolve({ path: ["coordinator"] }) },
    );
    expect(coordRes.status).toBe(200);

    const logoutRes = await hubDelete(
      new Request("http://localhost/api/hub/coordinator/session", { method: "DELETE" }),
      { params: Promise.resolve({ path: ["coordinator", "session"] }) },
    );
    expect(logoutRes.status).toBe(200);

    const notFoundGet = await hubGet(new Request("http://localhost/api/hub/unknown"), {
      params: Promise.resolve({ path: ["unknown"] }),
    });
    expect(notFoundGet.status).toBe(404);
    const notFoundPost = await hubPost(
      new Request("http://localhost/api/hub/unknown", { method: "POST" }),
      { params: Promise.resolve({ path: ["unknown"] }) },
    );
    expect(notFoundPost.status).toBe(404);
  });

  it("enforces constant-time auth verification, bounded rate limiting, and tracking rejection", async () => {
    expect(verifyAccessKey("short")).toBe(false);
    expect(verifyAccessKey("chennai-ops-secret-key-wrong-length-attempt")).toBe(false);
    expect(verifyAccessKey("chennai-ops-secret-key")).toBe(true);

    const validCookie = createSessionCookie().split(";")[0] ?? "";
    expect(
      isCoordinator(new Request("http://localhost/api/coordinator", { headers: { cookie: validCookie } })),
    ).toBe(true);

    const [payload] = validCookie.replace("convoy_coord_session=", "").split(".");
    expect(
      isCoordinator(
        new Request("http://localhost/api/coordinator", {
          headers: { cookie: `convoy_coord_session=${payload}.tamperedSig` },
        }),
      ),
    ).toBe(false);

    resetRateLimits();
    for (let i = 0; i < 2050; i += 1) {
      checkRateLimit(`ip-${i}`, 5, 60_000, 10_000);
    }
    const blocked = checkRateLimit("burst-ip", 1, 60_000, 10_000);
    expect(blocked.allowed).toBe(true);
    const second = checkRateLimit("burst-ip", 1, 60_000, 10_500);
    expect(second.allowed).toBe(false);
    expect(second.retryAfterSeconds).toBeGreaterThan(0);

    expect(
      extractClientKey(
        new Request("http://localhost/", {
          headers: { "x-forwarded-for": `${"1.2.3.4,".repeat(20)}5.6.7.8` },
        }),
      ).length,
    ).toBeLessThanOrEqual(64);

    const invalidTrack = await getTracking(new Request("http://localhost/api/tracking/bad"), {
      params: Promise.resolve({ token: "bad" }),
    });
    expect(invalidTrack.status).toBe(404);
  });
});
