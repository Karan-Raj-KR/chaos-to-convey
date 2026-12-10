import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const builtRoutes = new URL("../.next/server/app/api/", import.meta.url);
const require = createRequire(import.meta.url);
const [phase, fixture] = process.argv.slice(2);

async function request(route, { body, exercise, token, search = "" } = {}) {
  const viaHub = phase === "prepare";
  const routeModule = viaHub ? "hub/[...path]" : route;
  const handler = require(fileURLToPath(new URL(`${routeModule}/route.js`, builtRoutes))).routeModule.userland;
  const urlPath = token ? `tracking/${token}` : route;
  const req = new Request(`http://localhost/api/${viaHub ? "hub/" : ""}${urlPath}${search}`, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(exercise ? { "X-Convoy-Exercise": exercise } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const params = viaHub ? { path: urlPath.split("/") } : token ? { token } : undefined;
  const context = params ? { params: Promise.resolve(params) } : undefined;
  const response = await handler[body ? "POST" : "GET"](req, context);
  assert.equal(response.status, route === "incidents" ? 201 : 200, `Unexpected response from ${route}`);
  return response.json();
}

async function track(token) {
  return request("tracking/[token]", { token });
}

async function act(receipt, incidentId, operation) {
  return request("coordinator", { exercise: receipt.demoAccess, body: { id: incidentId, operation } });
}

async function prepare(fixture) {
  const receipt = await request("incidents", { body: { demo: true } });
  assert.equal((await track(receipt.tracking)).status, "RECEIVED");
  const { queue: [entry] } = await request("coordinator", { exercise: receipt.demoAccess });
  const { incident: blocked } = await act(receipt, entry.id, {
    action: "assess", revision: 0,
    roads: [{ id: "underpass", directions: "Velachery MRTS underpass", condition: "FLOODED" }],
  });
  assert.equal(blocked.assessment.decision.status, "HOLD");
  assert.equal(blocked.assessment.decision.smsPacket, null);
  const waiting = await track(receipt.tracking);
  assert.equal(waiting.status, "WAITING");
  assert.equal(waiting.hold, "CLEARANCE");

  const { incident: reviewed } = await act(receipt, entry.id, {
    action: "assess", revision: blocked.revision,
    roads: [
      { id: "underpass", directions: "Velachery MRTS underpass", condition: "FLOODED" },
      { id: "alternate", directions: "Guindy to Velachery MRTS via Velachery Main Road", condition: "CLEAR" },
    ],
  });
  assert.equal(reviewed.assessment.decision.routeId, "alternate");
  assert.ok(reviewed.assessment.vetoes.some(({ routeId }) => routeId === "underpass"));
  assert.equal(reviewed.assessment.decision.smsPacket, null);

  const operation = { action: "assign", revision: reviewed.revision };
  const confirmed = await act(receipt, entry.id, operation);
  const replay = await act(receipt, entry.id, operation);
  const packet = confirmed.incident.assessment.decision.smsPacket;
  assert.ok(packet && packet.length <= 160);
  assert.deepEqual(replay, confirmed);
  assert.equal(confirmed.warehouse.stock.insulinPacks, 0);
  writeFileSync(fixture, JSON.stringify({ receipt, id: entry.id, packet, stock: confirmed.warehouse.stock }), { mode: 0o600 });
  console.log(`Before restart via hub: clearance hold shown, alternate selected, proposal withheld, ${packet.length}-character packet confirmed once.`);
}

async function reopen(fixture) {
  const { receipt, id, packet, stock } = JSON.parse(readFileSync(fixture, "utf8"));
  const status = await track(receipt.tracking);
  assert.equal(status.status, "ASSIGNED");
  assert.equal(status.pending.insulinPacks, 1);
  const details = await request("coordinator", { exercise: receipt.demoAccess, search: `?id=${id}` });
  assert.equal(details.incident.assessment.decision.smsPacket, packet);
  assert.deepEqual(details.warehouse.stock, stock);
  const departure = await act(receipt, id, { action: "depart" });
  assert.equal(departure.incident.status, "EN_ROUTE");
  await act(receipt, id, { action: "deliver" });
  const delivered = await track(receipt.tracking);
  assert.equal(delivered.status, "DELIVERED");
  assert.equal(delivered.pending.insulinPacks, 1);
  console.log("After restart: same private link, confirmed packet and stock. Departure, delivery and the pending pack verified.");
}

if (phase === "prepare") await prepare(fixture);
else if (phase === "reopen") await reopen(fixture);
else {
  const directory = mkdtempSync(join(tmpdir(), "convoy-restart-"));
  try {
    for (const step of ["prepare", "reopen"]) {
      const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), step, join(directory, "receipt.json")], {
        env: { ...process.env, CONVOY_DEMO_ONLY: "1", CONVOY_DB_PATH: join(directory, "convoy.sqlite"), NODE_ENV: "production" },
        stdio: "inherit",
      });
      if (child.error) throw child.error;
      if (child.status !== 0) throw new Error(`Restart smoke failed at ${step}`);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
