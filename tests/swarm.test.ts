import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as AUDIO_TRIAGE } from "@/app/api/audio-triage/route";
import { POST } from "@/app/api/swarm/route";
import { GET as GET_WAREHOUSE } from "@/app/api/warehouse/route";
import { GET as GET_WEATHER } from "@/app/api/weather/route";
import { demoIntake, ruleBasedTriage } from "@/lib/fallbacks/swarm";
import { resetRateLimits } from "@/lib/rate-limit";
import { haversineKm } from "@/lib/routing";
import { sosIntakeSchema, warehouseInventorySchema } from "@/lib/schemas";
import { decodeDispatchSms, encodeDispatchSms, inspectDispatchSms } from "@/lib/sms-codec";
import { allocateStock, chennaiWarehouse, runSwarm, runSwarmBatch } from "@/lib/swarm";
import type { SmsManifest, Supplies } from "@/lib/types";

const generateContent = vi.hoisted(() => vi.fn());
vi.mock("@google/genai/node", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

const manifest: SmsManifest = {
  convoyId: "A".repeat(36),
  route: "A".repeat(80),
  cargo: { insulinPacks: 999, rescueBoats: 999, foodCrates: 999 },
  warningCodes: ["REROUTE", "WET_ROADS", "WEATHER_UNAVAILABLE"],
  priority: "P1",
};

function post(body: string, query = "?demo=1") {
  return POST(new Request(`http://localhost/api/swarm${query}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  }));
}

function mockWeather(weatherCode = 61) {
  return vi.fn(async () => Response.json({
    current: {
      time: new Date().toISOString().slice(0, 16),
      interval: 900,
      precipitation: 1,
      rain: 1,
      weather_code: weatherCode,
      wind_speed_10m: 12,
    },
  }));
}

function queueAgentOutput(...outputs: unknown[]) {
  for (const output of outputs) {
    generateContent.mockResolvedValueOnce({ text: JSON.stringify(output) });
  }
}

const triage = {
  locality: "Bellandur",
  priority: "P1",
  incidentType: "MEDICAL",
  affectedCount: 4,
  requiredSupplies: { insulinPacks: 2, rescueBoats: 1, foodCrates: 2 },
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  generateContent.mockReset();
  resetRateLimits();
});

describe("Chaos-to-Convoy core", () => {
  it("rejects blank SOS, duplicate routes, invalid photos and invalid warehouse stock", () => {
    expect(sosIntakeSchema.safeParse({ sosText: "   " }).success).toBe(false);
    expect(sosIntakeSchema.safeParse({
      ...demoIntake, routes: [...demoIntake.routes, ...demoIntake.routes],
    }).success).toBe(false);
    expect(sosIntakeSchema.safeParse({
      ...demoIntake, photoDataUrl: "data:text/html;base64,PHNjcmlwdD4=",
    }).success).toBe(false);
    expect(sosIntakeSchema.safeParse({
      ...demoIntake, photoDataUrl: "data:image/png;base64,PHNjcmlwdD4=",
    }).success).toBe(false);
    expect(sosIntakeSchema.safeParse({ ...demoIntake, photoRouteId: "alternate" }).success).toBe(false);
    expect(warehouseInventorySchema.safeParse({
      ...chennaiWarehouse, stock: { ...chennaiWarehouse.stock, insulinPacks: -1 },
    }).success).toBe(false);
    expect(sosIntakeSchema.parse({ sosText: "ಬೆಳ್ಳಂದೂರು ದೋಣಿ ಬೇಕು" }).routes).toEqual([]);
  });

  it("validates request bodies and serves a labeled demo via the API", async () => {
    expect((await post("{")).status).toBe(400);
    expect((await post(JSON.stringify({ sosText: 123 }))).status).toBe(400);
    expect((await post(" ".repeat(3 * 1024 * 1024 + 1))).status).toBe(413);
    const response = await post("{}", "?demo=1");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      mode: "DEMO", vetoes: [{ routeId: "underpass" }],
      decision: { status: "DISPATCH", routeId: "alternate", manifest: { convoyId: "DEMO-1" } },
    });
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("round-trips the largest valid manifest through a single deterministic SMS", () => {
    const packet = encodeDispatchSms(manifest);
    expect(packet.length).toBeLessThanOrEqual(160);
    expect(packet).toMatch(/^[\x20-\x7E]+$/);
    expect(encodeDispatchSms({ ...manifest, warningCodes: [...manifest.warningCodes].reverse() })).toBe(packet);
    expect(decodeDispatchSms(packet)).toMatchObject(manifest);
    expect(decodeDispatchSms(packet).brief).toContain("999 rescue boats");
    expect(decodeDispatchSms(packet).brief).toContain("Radio control for an update");
  });

  it("rejects corrupt, oversized and unsupported SMS payloads", () => {
    const packet = encodeDispatchSms(manifest);
    expect(() => decodeDispatchSms(packet.replace(":P1:", ":P2:"))).toThrow(/checksum/);
    expect(() => decodeDispatchSms("A".repeat(161))).toThrow(/length/);
    expect(() => encodeDispatchSms({ ...manifest, route: "ಬೆಳ್ಳಂದೂರು" })).toThrow();
    expect(() => encodeDispatchSms({ ...manifest, route: "A".repeat(81) })).toThrow();
  });

  it("calculates a bounded counter-bid without negative or mutated stock", () => {
    const requested: Supplies = { insulinPacks: 4, rescueBoats: 1, foodCrates: 5 };
    const stock: Supplies = { insulinPacks: 1, rescueBoats: 2, foodCrates: 0 };
    const { cargo, shortage, remaining } = allocateStock(requested, stock);
    expect(cargo).toEqual({ insulinPacks: 1, rescueBoats: 1, foodCrates: 0 });
    expect(shortage).toEqual({ insulinPacks: 3, rescueBoats: 0, foodCrates: 5 });
    expect(remaining).toEqual({ insulinPacks: 0, rescueBoats: 1, foodCrates: 0 });
    expect(allocateStock(requested, remaining).cargo).toEqual({
      insulinPacks: 0, rescueBoats: 1, foodCrates: 0,
    });
    expect(stock).toEqual({ insulinPacks: 1, rescueBoats: 2, foodCrates: 0 });
    expect(() => allocateStock({ ...requested, foodCrates: -1 }, stock)).toThrow();
  });

  it("runs four structured agents in order and overrides a model's vetoed route", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    const fetchWeather = mockWeather();
    vi.stubGlobal("fetch", fetchWeather);
    queueAgentOutput(
      triage,
      { vetoes: [{ routeId: "canal", reason: "Flooding confirmed near canal." }], reason: "Reroute." },
      { reason: "One insulin pack is unfilled." },
      { routeId: "canal", reason: "It is the shortest route." },
    );
    const intake = sosIntakeSchema.parse({
      ...demoIntake,
      routes: [{ id: "canal", directions: "Bellandur via canal", condition: "CLEAR" }, ...demoIntake.routes],
    });
    const result = await runSwarm(intake);
    expect(generateContent.mock.calls.map(([request]) => request.config.systemInstruction.match(/\w+Agent/)?.[0]))
      .toEqual(["TriageAgent", "HazardAgent", "InventoryAgent", "DispatchAgent"]);
    expect(generateContent).toHaveBeenCalledTimes(4);
    for (const [request] of generateContent.mock.calls) {
      expect(request.config).toMatchObject({
        responseMimeType: "application/json",
        responseJsonSchema: { type: "object", additionalProperties: false },
        abortSignal: expect.any(AbortSignal),
      });
    }
    expect(fetchWeather).toHaveBeenCalledWith(
      expect.objectContaining({ hostname: "api.open-meteo.com", search: expect.stringContaining("latitude=13.0827&longitude=80.2707") }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(result.mode).toBe("LIVE");
    expect(result.vetoes.map(({ routeId }) => routeId)).toEqual(["canal", "underpass"]);
    expect(result.decision.auditTrail.map(({ state }) => state)).toEqual(["REPORT", "VETO", "COUNTER_BID", "DISPATCH"]);
    expect(result.decision).toMatchObject({ status: "DISPATCH", routeId: "alternate" });
    expect(result.decision.auditTrail[3]?.reason).toMatch(/Rejected ineligible route canal/);
    expect(decodeDispatchSms(result.decision.smsPacket ?? "")).toMatchObject({
      route: "Guindy to Velachery MRTS via Velachery Main Road",
      cargo: { insulinPacks: 1, rescueBoats: 1, foodCrates: 2 },
      warningCodes: ["REROUTE", "WET_ROADS"],
    });
  });

  it("holds when severe weather vetoes all routes even if Gemini clears one", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    vi.stubGlobal("fetch", mockWeather(95));
    queueAgentOutput(
      triage, { vetoes: [], reason: "Clear." }, { reason: "Stock is limited." },
      { routeId: "alternate", reason: "Take the alternate route." },
    );
    const result = await runSwarm(demoIntake);
    expect(result.vetoes).toHaveLength(2);
    expect(result.vetoes.find(({ routeId }) => routeId === "alternate")?.reason).toContain("WMO 95");
    expect(result.decision).toMatchObject({ status: "HOLD", smsPacket: null });
    expect(result.holdReason).toBe("WEATHER");
  });

  it("distinguishes unavailable supplies from an unparsed request", async () => {
    const noInsulin = { ...chennaiWarehouse, stock: { insulinPacks: 0, rescueBoats: 1, foodCrates: 1 } };
    const unavailable = await runSwarm({
      sosText: "Velachery need 1 insulin pack",
      routes: demoIntake.routes,
    }, { demo: true, warehouse: noInsulin });
    expect(unavailable).toMatchObject({ holdReason: "SUPPLIES", decision: { status: "HOLD", smsPacket: null } });

    const needsReview = await runSwarm({ sosText: "Velachery please help", routes: demoIntake.routes }, { demo: true });
    expect(needsReview).toMatchObject({ holdReason: "REVIEW", decision: { status: "HOLD", smsPacket: null } });
  });

  it("labels rule-based fallback after upstream timeouts and keeps the route veto", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    const timeout = new DOMException("Deadline reached", "TimeoutError");
    generateContent.mockRejectedValue(timeout);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(timeout));
    const result = await runSwarm(sosIntakeSchema.parse({
      sosText: "ಬೆಳ್ಳಂದೂರು ತುರ್ತು ೨ ದೋಣಿ ಬೇಕು", routes: demoIntake.routes,
    }));
    expect(result.mode).toBe("DEGRADED");
    expect(result.weather).toEqual({ source: "UNAVAILABLE" });
    expect(result.triage).toMatchObject({
      locality: "Bellandur", priority: "P1", requiredSupplies: { rescueBoats: 2 },
    });
    expect(result.decision.auditTrail.every(({ source }) => source === "RULES")).toBe(true);
    expect(result.vetoes).toMatchObject([{ routeId: "underpass" }]);
    expect(decodeDispatchSms(result.decision.smsPacket ?? "").warningCodes).toEqual(["REROUTE", "WEATHER_UNAVAILABLE"]);
  });

  it("keeps the assessment and warehouse endpoints protected", async () => {
    const denied = await post(JSON.stringify(demoIntake), "");
    expect(denied.status).toBe(401);
    expect((await GET_WAREHOUSE(new Request("http://localhost/api/warehouse"))).status).toBe(401);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("safely degrades when Gemini returns malformed JSON or invalid schema", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    vi.stubGlobal("fetch", mockWeather(1));
    generateContent
      .mockResolvedValueOnce({ text: "{not-valid-json" })
      .mockResolvedValueOnce({ text: JSON.stringify({ wrongField: true }) })
      .mockResolvedValueOnce({ text: JSON.stringify({ reason: 12345 }) })
      .mockResolvedValueOnce({ text: "" });

    const result = await runSwarm(demoIntake);
    expect(result.mode).toBe("DEGRADED");
    expect(result.decision.auditTrail.every((m) => m.source === "RULES")).toBe(true);
    expect(result.decision.status).toBe("DISPATCH");
  });

  it("vetoes a route when an attached road photo cannot be reviewed by vision", async () => {
    vi.stubGlobal("fetch", mockWeather(1));
    // Minimal valid 1x1 PNG header bytes encoded as base64
    const validPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const intake = sosIntakeSchema.parse({
      sosText: "Kengeri flood emergency need 1 rescue boat ASAP",
      routes: [
        { id: "nice-bypass", directions: "Kengeri via NICE Link", condition: "CLEAR" },
      ],
      photoDataUrl: validPng,
      photoRouteId: "nice-bypass",
    });

    const result = await runSwarm(intake);
    expect(result.vetoes).toMatchObject([{ routeId: "nice-bypass", reason: "Road photo could not be reviewed." }]);
    expect(result.decision.status).toBe("HOLD");
    expect(result.decision.smsPacket).toBeNull();
  });

  it("requires photo findings even when the hazard agent returns valid JSON", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    vi.stubGlobal("fetch", mockWeather(1));
    queueAgentOutput(triage, { reason: "Roads appear clear", vetoes: [] }, { reason: "In stock" },
      { routeId: "alternate", reason: "Use alternate" });
    const result = await runSwarm({
      ...demoIntake, photoDataUrl: "data:image/png;base64,iVBORw0KGgo=", photoRouteId: "alternate",
    });
    expect(result.vetoes).toContainEqual({ routeId: "alternate", reason: "Road photo could not be reviewed." });
    expect(result.decision).toMatchObject({ status: "HOLD", smsPacket: null });
  });

  it("retains known road vetoes and holds ambiguous route evidence for reassessment", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    vi.stubGlobal("fetch", mockWeather(1));
    const known = { routeId: "underpass", reason: "Responder reports flooding" };
    queueAgentOutput(triage, { reason: "Unsafe roads", vetoes: [known, { routeId: "unmapped", reason: "Closed" }] },
      { reason: "Stock ready" }, { routeId: "alternate", reason: "Use alternate" });
    const result = await runSwarm({
      ...demoIntake, routes: demoIntake.routes.map((road) => ({ ...road, condition: "CLEAR" })),
    });
    expect(result.vetoes).toContainEqual(known);
    expect(result.vetoes).toContainEqual({ routeId: "alternate", reason: expect.stringContaining("unknown road") });
    expect(result.decision).toMatchObject({ status: "HOLD", smsPacket: null });
  });

  it("holds an unsupported medical request for review without allocating insulin", async () => {
    const result = await runSwarm({ ...demoIntake, sosText: "Need oxygen near Velachery MRTS" }, { demo: true });
    expect(result.triage).toMatchObject({ priority: "P1", incidentType: "MEDICAL" });
    expect(result.allocation.cargo.insulinPacks).toBe(0);
    expect(result.holdReason).toBe("REVIEW");
    expect(result.decision).toMatchObject({ status: "HOLD", smsPacket: null });
  });

  it("prioritizes multilingual English, Hinglish, and Kannada SOS emergencies accurately", () => {
    const p1Kannada = ruleBasedTriage({
      sosText: "ಕೆಂಗೇರಿ ತುರ್ತು ಪರಿಸ್ಥಿತಿ ೨ ದೋಣಿ ಮತ್ತು ೩ ಆಹಾರ ಬೇಕು",
      routes: [],
    });
    expect(p1Kannada.locality).toBe("Kengeri");
    expect(p1Kannada.priority).toBe("P1");
    expect(p1Kannada.requiredSupplies).toEqual({ insulinPacks: 0, rescueBoats: 2, foodCrates: 3 });

    const p2Routine = ruleBasedTriage({
      sosText: "Hebbal relief camp needs 2 food crates",
      routes: [],
    });
    expect(p2Routine.locality).toBe("Hebbal");
    expect(p2Routine.priority).toBe("P2");
    expect(p2Routine.incidentType).toBe("SUPPLIES");

    const p3Ambiguous = ruleBasedTriage({
      sosText: "water rising outside apartment gate please help",
      routes: [],
    });
    expect(p3Ambiguous.locality).toBeNull();
    expect(p3Ambiguous.priority).toBe("P3");
    expect(p3Ambiguous.incidentType).toBe("UNKNOWN");
  });

  it("measures hub proximity, including the same point and antipodal locations", () => {
    expect(haversineKm([13.008, 80.215], [13.008, 80.215])).toBe(0);
    expect(haversineKm([13.008, 80.215], [12.9783, 80.2188])).toBeCloseTo(3.33, 1);
    expect(haversineKm([0, 0], [0, 180])).toBeCloseTo(20015, 0);
  });

  it("returns synthetic weather without a network request on an exercise-only host", async () => {
    vi.stubEnv("CONVOY_DEMO_ONLY", "1");
    const fetchWeather = vi.fn();
    vi.stubGlobal("fetch", fetchWeather);
    const response = await GET_WEATHER(new Request("http://localhost/api/weather"));
    expect(await response.json()).toMatchObject({ source: "DEMO" });
    expect(fetchWeather).not.toHaveBeenCalled();
  });

  it("serves Open-Meteo telemetry via /api/weather and degrades cleanly on stale or failed responses", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      current: {
        time: new Date().toISOString().slice(0, 16),
        interval: 900,
        temperature_2m: 26.5,
        relative_humidity_2m: 74,
        precipitation: 1.5,
        rain: 1.5,
        weather_code: 61,
        wind_speed_10m: 14,
      },
    })));
    const okRes = await (await GET_WEATHER(new Request("http://localhost/api/weather"))).json();
    expect(okRes).toMatchObject({
      source: "LIVE",
      temperature_2m: 26.5,
      relative_humidity_2m: 74,
      rain: 1.5,
    });

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network down")));
    const failRes = await (await GET_WEATHER(new Request("http://localhost/api/weather"))).json();
    expect(failRes).toEqual({ source: "UNAVAILABLE" });
  });

  it("inspects 7-field GSM-7 SMS anatomy", () => {
    const packet = encodeDispatchSms({
      convoyId: "DEMO-1",
      route: "Guindy to Velachery MRTS via Velachery Main Road",
      cargo: { insulinPacks: 1, rescueBoats: 1, foodCrates: 2 },
      warningCodes: ["REROUTE", "WET_ROADS"],
      priority: "P1",
    });
    const inspected = inspectDispatchSms(packet);
    expect(inspected.length).toBeLessThanOrEqual(160);
    expect(inspected.segments.map((s) => s.label)).toEqual([
      "VER", "CONVOY", "PRI", "WARN", "CARGO", "ROUTE", "CRC16",
    ]);

  });

  it("surfaces Gemini vision photoFindings and arbitrates P1 ahead of P2 in batch mode", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    vi.stubGlobal("fetch", mockWeather(61));
    const validPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    queueAgentOutput(
      triage,
      { vetoes: [{ routeId: "underpass", reason: "Submerged ramp." }], reason: "Flooded.", photoFindings: "Waist-deep muddy water blocking subway." },
      { reason: "Insulin capped at 1." },
      { routeId: "alternate", reason: "Cleared main road." },
    );
    const visionResult = await runSwarm({
      ...demoIntake,
      photoDataUrl: validPng,
      photoRouteId: "underpass",
    });
    expect(visionResult.photoFindings).toBe("Waist-deep muddy water blocking subway.");
    expect(visionResult.decision.auditTrail[1]?.reason).toContain("Waist-deep muddy water");

    const batch = await runSwarmBatch(
      [
        {
          sosText: "Adyar relief camp needs 2 food crates",
          routes: [{ id: "sp-rd", directions: "Guindy via Sardar Patel Rd", condition: "CLEAR" }],
        },
        {
          sosText: "Velachery avasaram! 1 insulin pack and 1 padagu venum",
          routes: [{ id: "main-rd", directions: "Guindy via Velachery Main Rd", condition: "CLEAR" }],
        },
      ],
      {
        demo: true,
        hubs: [
          {
            hubId: "MAA-RELIEF",
            name: "Guindy relief hub",
            sector: "Guindy",
            coords: [13.008, 80.215],
            role: "PRIMARY",
            stock: { insulinPacks: 1, rescueBoats: 1, foodCrates: 2 },
          },
        ],
      },
    );
    expect(batch.results[0]?.originalIndex).toBe(1);
    expect(batch.results[0]?.result.triage.priority).toBe("P1");
    expect(batch.results[0]?.result.allocation.cargo.insulinPacks).toBe(1);
    expect(batch.results[1]?.originalIndex).toBe(0);
  });

  it("validates and transcribes Gemini multimodal audio SOS requests", async () => {
    const badAudio = await AUDIO_TRIAGE(new Request("http://localhost/api/audio-triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audioDataUrl: "data:text/plain;base64,SGVsbG8=" }),
    }));
    expect(badAudio.status).toBe(400);

    const validAudio = "data:audio/webm;codecs=opus,pcm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwEAAAAAAA==";
    const noKeyRes = await AUDIO_TRIAGE(new Request("http://localhost/api/audio-triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audioDataUrl: validAudio }),
    }));
    expect(noKeyRes.status).toBe(503);

    vi.stubEnv("GEMINI_API_KEY", "test-only");
    generateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        transcript: "Velachery MRTS pakkam water inside house",
        detectedLanguage: "tanglish",
        landmarkHint: "Velachery MRTS",
      }),
    });
    const okAudio = await AUDIO_TRIAGE(new Request("http://localhost/api/audio-triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audioDataUrl: validAudio }),
    }));
    expect(generateContent.mock.calls.at(-1)?.[0].contents[0].parts).toEqual([
      { inlineData: { mimeType: "audio/webm", data: validAudio.split(";base64,")[1] } },
    ]);
    expect(okAudio.status).toBe(200);
    expect(await okAudio.json()).toEqual({
      transcript: "Velachery MRTS pakkam water inside house",
      detectedLanguage: "tanglish",
      landmarkHint: "Velachery MRTS",
    });

  });
});
