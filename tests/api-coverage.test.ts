import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as loginSession, GET as checkSession, DELETE as logoutSession } from "@/app/api/coordinator/session/route";
import { POST as createIncident } from "@/app/api/incidents/route";
import { POST as postSwarm } from "@/app/api/swarm/route";
import { POST as postSwarmBatch } from "@/app/api/swarm/batch/route";
import { GET as getWarehouse, POST as resetWarehouse } from "@/app/api/warehouse/route";
import { incidentStore } from "@/lib/incident-store";
import {
  getAllHubInventories,
  getInitialHubRecords,
  resetWarehouseInventory,
  withWarehouseLock,
} from "@/lib/warehouse-store";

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

function makeOsrmResponse(lon1 = 80.2082, lat1 = 13.0067, lon2 = 80.2209, lat2 = 12.9784) {
  return new Response(
    JSON.stringify({
      code: "Ok",
      routes: [
        {
          distance: 5400,
          duration: 780,
          geometry: {
            type: "LineString",
            coordinates: [
              [lon1, lat1],
              [(lon1 + lon2) / 2, (lat1 + lat2) / 2],
              [lon2, lat2],
            ],
          },
        },
      ],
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
    resetWarehouseInventory();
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
        return makeOsrmResponse();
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

  it("handles /api/warehouse auth, reset, /api/swarm multiHub failover, and lock serialization", async () => {
    expect((await getWarehouse(new Request("http://localhost/api/warehouse"))).status).toBe(401);
    expect((await resetWarehouse(new Request("http://localhost/api/warehouse", { method: "POST" }))).status).toBe(401);

    const loginRes = await loginSession(
      new Request("http://localhost/api/coordinator/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "chennai-ops-secret-key" }),
      }),
    );
    const cookie = extractCookiePair(loginRes.headers.get("set-cookie"));

    const initialHubs = getInitialHubRecords();
    expect(initialHubs).toHaveLength(3);

    const whRes = await getWarehouse(
      new Request("http://localhost/api/warehouse", { headers: { cookie } }),
    );
    expect(whRes.status).toBe(200);
    const whData = (await whRes.json()) as { hubId: string; stock: { insulinPacks: number }; hubs: unknown[] };
    expect(whData.hubId).toBe("MAA-RELIEF");
    expect(whData.hubs).toHaveLength(3);

    mockSwarmPipelineForChennai({ insulin: 1, routeVeto: true });
    const firstSwarm = await postSwarm(
      new Request("http://localhost/api/swarm", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          sosText: "Velachery MRTS need insulin and boat",
          multiHub: true,
          routes: [
            { id: "R1", directions: "Guindy to Velachery via Main Rd", condition: "FLOODED" },
            { id: "R2", directions: "Guindy to Velachery via OMR", condition: "CLEAR" },
          ],
        }),
      }),
    );
    expect(firstSwarm.status).toBe(200);
    const firstJson = (await firstSwarm.json()) as { decision: { hubId: string; status: string } };
    expect(firstJson.decision.status).toBe("DISPATCH");
    expect(firstJson.decision.hubId).toBe("MAA-RELIEF");

    // Second dispatch must failover insulin to MAA-SOUTH staging depot because MAA-RELIEF has 0 insulin left
    const secondSwarm = await postSwarm(
      new Request("http://localhost/api/swarm", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          sosText: "Second diabetic emergency near Velachery",
          multiHub: true,
          routes: [
            { id: "R1", directions: "Guindy to Velachery via Main Rd", condition: "FLOODED" },
            { id: "R2", directions: "Adyar to Velachery via OMR", condition: "CLEAR" },
          ],
        }),
      }),
    );
    expect(secondSwarm.status).toBe(200);
    const secondJson = (await secondSwarm.json()) as { decision: { hubId: string } };
    expect(secondJson.decision.hubId).toBe("MAA-SOUTH");

    const resetRes = await resetWarehouse(
      new Request("http://localhost/api/warehouse", { method: "POST", headers: { cookie } }),
    );
    expect(resetRes.status).toBe(200);
    expect(getAllHubInventories()[0]?.stock.insulinPacks).toBe(1);

    const order: number[] = [];
    await Promise.all([
      withWarehouseLock(async () => {
        await new Promise((r) => setTimeout(r, 15));
        order.push(1);
      }),
      withWarehouseLock(async () => {
        order.push(2);
      }),
    ]);
    expect(order).toEqual([1, 2]);
  });

  it("runs /api/swarm/batch for demo=1 and authenticated coordinators with validation", async () => {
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

    mockSwarmPipelineForChennai({ insulin: 1 });
    const liveOk = await postSwarmBatch(
      new Request("http://localhost/api/swarm/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          requests: [
            {
              sosText: "Velachery urgent insulin",
              routes: [{ id: "R2", directions: "OMR alternate", condition: "CLEAR" }],
            },
            {
              sosText: "Kotturpuram medical aid",
              routes: [{ id: "R3", directions: "Anna Salai", condition: "CLEAR" }],
            },
          ],
          multiHub: true,
        }),
      }),
    );
    expect(liveOk.status).toBe(200);
    const liveBatch = (await liveOk.json()) as {
      mode: string;
      results: unknown[];
      hubsAfterBatch: unknown[];
    };
    expect(liveBatch.mode).toBe("LIVE");
    expect(liveBatch.results).toHaveLength(2);
    expect(liveBatch.hubsAfterBatch).toHaveLength(3);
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
});
