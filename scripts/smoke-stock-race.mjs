import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const script = fileURLToPath(import.meta.url);
const built = new URL("../.next/server/app/api/", import.meta.url);
function route(name) {
  return require(fileURLToPath(new URL(`${name}/route.js`, built))).routeModule.userland;
}

function post(path, body, cookie = "") {
  return route(path).POST(new Request(`http://localhost/api/${path}`, {
    method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
}

if (process.send) {
  route("coordinator");
  process.send("ready");
  const [{ id, revision, cookie }] = await once(process, "message");
  const result = await post("coordinator", { id, operation: { action: "assign", revision } }, cookie);
  process.send(result.status);
  process.disconnect();
} else {
  const dir = mkdtempSync(join(tmpdir(), "convoy-race-"));
  const children = [];
  try {
    process.env.CONVOY_DB_PATH = join(dir, "race.sqlite");
    process.env.COORDINATOR_ACCESS_KEY = randomBytes(32).toString("hex");
    process.env.GEMINI_API_KEY = "";
    process.env.CONVOY_DEMO_ONLY = "0";
    // A bounded, offline weather failure exercises the live ledger with rule-based triage.
    globalThis.fetch = async () => Response.error();
    const login = await post("coordinator/session", { key: process.env.COORDINATOR_ACCESS_KEY });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie").split(";")[0];
    for (let i = 0; i < 2; i++) {
      const res = await post("incidents", { sosText: "Need one insulin pack in Velachery", landmark: "Velachery MRTS" });
      assert.equal(res.status, 201);
    }
    const read = async (path) => {
      const res = await route(path).GET(new Request(`http://localhost/api/${path}`, { headers: { cookie } }));
      assert.equal(res.status, 200);
      return res.json();
    };
    const { queue } = await read("coordinator");
    assert.equal(queue.length, 2);
    const proposals = await Promise.all(queue.map(async ({ id }) => {
      const res = await post("coordinator", { id, operation: {
        action: "assess", revision: 0, roads: [{ id: "main", condition: "CLEAR", directions: "Velachery Main Road" }],
      } }, cookie);
      assert.equal(res.status, 200);
      const { incident } = await res.json();
      assert.equal(incident.assessment.decision.status, "DISPATCH");
      return { id, revision: incident.revision, cookie };
    }));

    // Both processes load the compiled handler before either receives permission to write.
    const timeout = AbortSignal.timeout(15_000);
    await Promise.all(proposals.map(async () => {
      const child = fork(script, [], { stdio: ["ignore", "inherit", "inherit", "ipc"] });
      children.push(child);
      const [message] = await once(child, "message", { signal: timeout });
      assert.equal(message, "ready");
    }));
    const writes = children.map((child, index) => {
      const result = once(child, "message", { signal: timeout });
      child.send(proposals[index]);
      return result;
    });
    const responses = (await Promise.all(writes)).map(([status]) => status).sort();
    assert.deepEqual(responses, [200, 409]);
    assert.deepEqual((await read("warehouse")).stock, { insulinPacks: 0, rescueBoats: 2, foodCrates: 3 });
    assert.deepEqual((await read("coordinator")).queue.map(row => row.status).sort(), ["ASSIGNED", "REVIEW"]);
    console.log("Two coordinator processes competed for the last insulin pack. One assignment committed, one returned 409, and stock balanced.");
  } finally {
    const stopped = children.map(child => {
      if (child.exitCode !== null || child.signalCode !== null) return;
      const exit = once(child, "exit");
      child.kill();
      return exit;
    });
    await Promise.all(stopped);
    rmSync(dir, { recursive: true, force: true });
  }
}
