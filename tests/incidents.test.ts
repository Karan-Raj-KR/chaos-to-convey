import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as queue, POST as act } from "@/app/api/coordinator/route";
import { POST as login } from "@/app/api/coordinator/session/route";
import { POST as intake } from "@/app/api/incidents/route";
import { GET as track } from "@/app/api/tracking/[token]/route";
import { exercise, initialStock } from "@/lib/chennai";
import { ruleBasedTriage } from "@/lib/fallbacks/swarm";
import { createIncidentStore, incidentStore } from "@/lib/incident-store";
import { resetRateLimits } from "@/lib/rate-limit";
import { decodeDispatchSms } from "@/lib/sms-codec";
import { runSwarm } from "@/lib/swarm";

const report = { sosText: exercise.sosText, languageHint: "ta" as const, pin: null, landmark: exercise.landmark };
const testKey = "for-test-only-" + "x".repeat(24);
function request(path: string, body?: unknown, headers?: HeadersInit) {
  return new Request(`http://localhost${path}`, body === undefined ? { headers } : {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
  });
}
function getTracking(token: string) {
  return track(request(`/api/tracking/${token}`), { params: Promise.resolve({ token }) });
}

const directory = mkdtempSync(join(tmpdir(), "convoy-tests-"));
beforeEach(() => vi.stubEnv("CONVOY_DB_PATH", ":memory:"));

afterEach(() => {
  incidentStore().close();
  resetRateLimits();
  vi.unstubAllEnvs();
});

describe("Chennai citizen-to-responder workflow", () => {
  it("recognizes Tamil numerals and common Tanglish quantities without Gemini", () => {
    expect(ruleBasedTriage({ sosText: "வேளச்சேரி அவசரம் ௨ படகு வேண்டும்", routes: [] }))
      .toMatchObject({ locality: "Velachery", priority: "P1", requiredSupplies: { rescueBoats: 2 } });
    expect(ruleBasedTriage({ sosText: "Velachery la maatikitom, rendu padagu venum", routes: [] }))
      .toMatchObject({ locality: "Velachery", priority: "P1", requiredSupplies: { rescueBoats: 2 } });
  });

  it("keeps citizen and exercise capabilities separate and publishes the convoy lifecycle", async () => {
    const created = await intake(request("/api/incidents", { demo: true }));
    expect(created.status).toBe(201);
    const { reference, tracking, demoAccess } = await created.json();
    const received = await (await getTracking(tracking)).json();
    expect(received).toEqual({
      reference, demo: true, status: "RECEIVED", hold: null, updated: expect.any(String), cargo: null, pending: null,
    });
    expect((await getTracking(demoAccess)).status).toBe(404);
    expect((await queue(request("/api/coordinator", undefined, { "X-Convoy-Exercise": tracking }))).status).toBe(404);
    expect((await queue(request("/api/coordinator"))).status).toBe(401);

    const headers = { "X-Convoy-Exercise": demoAccess };
    const { queue: rows } = await (await queue(request("/api/coordinator", undefined, headers))).json();
    expect(rows).toHaveLength(1);
    const [{ id }] = rows;
    const action = (operation: unknown) => act(request("/api/coordinator", { id, operation }, headers));

    expect((await action({ action: "depart" })).status).toBe(409);
    const held = await action({ action: "hold", revision: 0, reason: "CLEARANCE" });
    expect(held.status).toBe(200);
    expect(await (await getTracking(tracking)).json()).toMatchObject({ status: "WAITING", hold: "CLEARANCE" });
    const reviewed = await action({ action: "assess", revision: 1, roads: [] });
    expect(reviewed.status).toBe(200);
    const { incident } = await reviewed.json();
    expect(incident.assessment.vetoes).toEqual([{ routeId: "underpass", reason: expect.any(String) }]);
    expect(incident.assessment.decision).toMatchObject({ status: "DISPATCH", routeId: "alternate", smsPacket: null });
    expect(incident.assessment.decision.auditTrail.map(({ state }: { state: string }) => state)).toEqual(["REPORT", "VETO", "COUNTER_BID", "DISPATCH"]);
    expect(await (await getTracking(tracking)).json()).toMatchObject({ status: "REVIEW", cargo: null });

    const [first, retry] = await Promise.all([
      action({ action: "assign", revision: incident.revision }), action({ action: "assign", revision: incident.revision }),
    ]);
    expect(first.status).toBe(200);
    expect(retry.status).toBe(200);
    const confirmation = await first.json();
    expect(await retry.json()).toEqual(confirmation);
    expect(confirmation.warehouse.stock).toEqual({ insulinPacks: 0, rescueBoats: 1, foodCrates: 1 });
    const assigned = await (await getTracking(tracking)).json();
    expect(assigned).toMatchObject({ status: "ASSIGNED", pending: { insulinPacks: 1 } });
    expect(assigned).not.toHaveProperty("assessment");
    const sms = confirmation.incident.assessment.decision.smsPacket;
    expect(sms.length).toBeLessThanOrEqual(160);
    expect(decodeDispatchSms(sms).brief).toContain("Velachery Main Road");

    expect((await action({ action: "deliver" })).status).toBe(409);
    expect((await action({ action: "depart" })).status).toBe(200);
    expect(await (await getTracking(tracking)).json()).toMatchObject({ status: "EN_ROUTE" });
    expect((await action({ action: "deliver" })).status).toBe(200);
    expect(await (await getTracking(tracking)).json()).toMatchObject({ status: "DELIVERED", pending: { insulinPacks: 1 } });
    expect(incidentStore().warehouse().stock).toEqual(initialStock);
  });

  it("rejects conflicting roads or a photo for another route before changing the request", async () => {
    const receipt = await (await intake(request("/api/incidents", { demo: true }))).json();
    const headers = { "X-Convoy-Exercise": receipt.demoAccess };
    const { queue: [{ id }] } = await (await queue(request("/api/coordinator", undefined, headers))).json();
    const assess = (values: object) => act(request("/api/coordinator", {
      id, operation: { action: "assess", revision: 0, ...values },
    }, headers));

    const firstRoad = exercise.roads[0]!;
    const duplicate = await assess({ roads: [firstRoad, { ...firstRoad, condition: "CLEAR" }] });
    expect(duplicate.status).toBe(400);
    expect(await duplicate.json()).toMatchObject({ error: "Route IDs must be unique" });

    const wrongPhoto = await assess({
      roads: [],
      photoDataUrl: "data:image/png;base64,iVBORw0KGgo=",
      photoRouteId: "unknown-road",
    });
    expect(wrongPhoto.status).toBe(400);
    expect(await wrongPhoto.json()).toMatchObject({ error: "Provide a photo and an existing route ID" });
    expect(incidentStore().get(id)).toMatchObject({ status: "RECEIVED", revision: 0, assessment: null });
  });

  it("uses the coordinator’s corrected priority and supply quantity for the confirmed packet", async () => {
    const { id, demoAccess } = incidentStore().create({ demo: true });
    const action = (operation: unknown) => act(request("/api/coordinator", { id, operation }, {
      "X-Convoy-Exercise": demoAccess!,
    }));
    const correction = { priority: "P2", requiredSupplies: { insulinPacks: 0, rescueBoats: 1, foodCrates: 0 } };
    const review = await action({ action: "assess", roads: [], revision: 0, correction });
    expect(review.status).toBe(200);
    const { incident } = await review.json();
    expect(incident.assessment.decision.auditTrail[0]).toMatchObject({ source: "OPERATOR" });
    const assigned = await action({ action: "assign", revision: incident.revision });
    const { incident: confirmed, warehouse } = await assigned.json();
    expect(decodeDispatchSms(confirmed.assessment.decision.smsPacket)).toMatchObject({
      priority: "P2", cargo: correction.requiredSupplies,
    });
    expect(warehouse.stock).toEqual({ insulinPacks: 1, rescueBoats: 1, foodCrates: 3 });
  });

  it("never substitutes a different warehouse for a missing stock scope", () => {
    const store = createIncidentStore(":memory:");
    try {
      expect(() => store.warehouse("missing-exercise")).toThrow(/warehouse stock/);
      expect(store.warehouse().stock).toEqual(initialStock);
    } finally { store.close(); }
  });

  it("accepts a Tamil landmark report without a pin and protects the live incident queue", async () => {
    vi.stubEnv("COORDINATOR_ACCESS_KEY", testKey);
    expect((await intake(request("/api/incidents", { ...report, landmark: "" }))).status).toBe(400);
    const created = await intake(request("/api/incidents", report));
    expect(created.status).toBe(201);
    const receipt = await created.json();
    expect(receipt.demoAccess).toBeNull();
    expect(await (await getTracking(receipt.tracking)).json()).toMatchObject({ status: "RECEIVED", demo: false });
    expect((await login(request("/api/coordinator/session", { key: "y".repeat(30) }))).status).toBe(401);
    const signedIn = await login(request("/api/coordinator/session", { key: testKey }));
    expect(signedIn.status).toBe(200);
    const cookie = signedIn.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Strict");
    const headers = { Cookie: cookie.split(";")[0] ?? "" };
    const response = await queue(request("/api/coordinator", undefined, headers));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ queue: [{ reference: receipt.reference, status: "RECEIVED" }] });
  });

  it("keeps exercise capabilities scoped to their incident for both reads and writes", async () => {
    const first = incidentStore().create({ demo: true });
    const second = incidentStore().create({ demo: true });
    const live = incidentStore().create(report);
    const headers = { "X-Convoy-Exercise": first.demoAccess! };
    for (const other of [second, live]) {
      expect((await queue(request(`/api/coordinator?id=${other.id}`, undefined, headers))).status).toBe(404);
      expect((await act(request("/api/coordinator", {
        id: other.id, operation: { action: "hold", reason: "REVIEW", revision: 0 },
      }, headers))).status).toBe(404);
      expect(incidentStore().get(other.id)?.revision).toBe(0);
    }
  });

  it("rejects a stale stock snapshot read by a second database connection", async () => {
    const path = join(directory, "competition.sqlite");
    const firstClient = createIncidentStore(path);
    const secondClient = createIncidentStore(path);
    try {
      const first = firstClient.create(report);
      const second = secondClient.create(report);
      const reports = exercise.roads;
      const a = firstClient.beginReview(first.id, { action: "assess", revision: 0, roads: reports });
      const b = secondClient.beginReview(second.id, { action: "assess", revision: 0, roads: reports });
      const plan = await runSwarm({ sosText: report.sosText, routes: reports }, { demo: true });
      const readyA = firstClient.finishReview(a.id, a.revision, plan);
      const readyB = secondClient.finishReview(b.id, b.revision, plan);
      firstClient.act(a.id, { action: "assign", revision: readyA.revision });
      expect(() => secondClient.act(b.id, { action: "assign", revision: readyB.revision })).toThrow(/stock/);
      expect(secondClient.warehouse().stock).toEqual({ insulinPacks: 0, rescueBoats: 1, foodCrates: 1 });
      expect(secondClient.get(a.id)?.assigned).toBe(true);
      expect(firstClient.get(b.id)).toMatchObject({ assigned: false, assessment: { decision: { smsPacket: null } } });
    } finally { firstClient.close(); secondClient.close(); }
  });

  it("invalidates the previous proposal during reassessment and blocks held assignments", async () => {
    const store = createIncidentStore(":memory:");
    try {
      const { id } = store.create(report);
      const plan = await runSwarm({ sosText: report.sosText, routes: exercise.roads }, { demo: true });
      const first = store.beginReview(id, { action: "assess", revision: 0, roads: exercise.roads });
      const proposed = store.finishReview(id, first.revision, plan);
      expect(proposed.assessment?.decision.smsPacket).toBeNull();
      const held = store.act(id, { action: "hold", revision: proposed.revision, reason: "REVIEW" });
      expect(() => store.act(id, { action: "assign", revision: held.revision })).toThrow(/verified dispatch/);
      const reassessing = store.beginReview(id, { action: "assess", revision: held.revision, roads: exercise.roads });
      expect(reassessing.assessment).toBeNull();
      expect(() => store.act(id, { action: "assign", revision: reassessing.revision })).toThrow(/verified dispatch/);
      expect(store.warehouse().stock).toEqual(initialStock);
    } finally { store.close(); }
  });

  it("rejects live intake and sign-in on the disposable demo host", async () => {
    vi.stubEnv("CONVOY_DEMO_ONLY", "1");
    vi.stubEnv("COORDINATOR_ACCESS_KEY", testKey);
    expect((await intake(request("/api/incidents", report))).status).toBe(403);
    expect((await login(request("/api/coordinator/session", { key: testKey }))).status).toBe(403);
    expect((await intake(request("/api/incidents", { demo: true }))).status).toBe(201);
  });

  it("rejects stale reviews and cannot assign a stored plan for a vetoed road", async () => {
    const store = createIncidentStore(":memory:");
    try {
      const incident = store.create(report);
      const review = store.beginReview(incident.id, { action: "assess", revision: 0, roads: exercise.roads });
      expect(() => store.beginReview(incident.id, { action: "assess", revision: 0, roads: [] })).toThrow(/changed/);
      const plan = await runSwarm({ sosText: report.sosText, routes: exercise.roads }, { demo: true });
      if (plan.decision.status !== "DISPATCH") throw new Error("Expected a proposal.");
      const reviewed = store.finishReview(incident.id, review.revision, {
        ...plan, decision: { ...plan.decision, routeId: "underpass" },
      });
      expect(() => store.act(incident.id, { action: "assign", revision: reviewed.revision })).toThrow(/cleared route/);
      expect(store.warehouse().stock).toEqual(initialStock);
    } finally { store.close(); }
  });
});

afterAll(() => {
  rmSync(directory, { recursive: true, force: true });
});
