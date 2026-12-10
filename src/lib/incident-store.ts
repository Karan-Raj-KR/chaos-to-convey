import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { exercise, initialStock, reliefHub } from "./chennai";
import {
  incidentAssessmentSchema,
  referenceFor,
  type HoldReason,
  type Incident,
  type IncidentAssessment,
  type IncidentStatus,
  type OperatorAction,
  type TrackingProjection,
} from "./incidents";
import { encodeDispatchSms } from "./sms-codec";
import { routeReportSchema, supplyKinds } from "./schemas";
import type { RouteReport, Supplies, WarehouseInventory } from "./types";

export class IncidentConflict extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IncidentConflict";
  }
}

interface IncidentRow {
  id: string;
  demo: number;
  status: string;
  hold: string | null;
  revision: number;
  assigned: number;
  assigned_revision: number | null;
  report_json: string;
  roads_json: string;
  assessment_json: string | null;
  cargo_json: string | null;
  pending_json: string | null;
  created: string;
  updated: string;
}

interface WarehouseRow {
  hub_id: string;
  insulin_packs: number;
  rescue_boats: number;
  food_crates: number;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function mapIncident(row: IncidentRow): Incident {
  const report = JSON.parse(row.report_json) as Incident["report"];
  const roads = JSON.parse(row.roads_json) as RouteReport[];
  const assessment = row.assessment_json
    ? incidentAssessmentSchema.parse(JSON.parse(row.assessment_json))
    : null;
  if (assessment && !row.assigned) assessment.decision.smsPacket = null;
  const cargo = row.cargo_json ? (JSON.parse(row.cargo_json) as Supplies) : null;
  const pending = row.pending_json
    ? (JSON.parse(row.pending_json) as Partial<Supplies>)
    : null;

  return {
    id: row.id,
    demo: Boolean(row.demo),
    status: row.status as IncidentStatus,
    hold: (row.hold as HoldReason | null) ?? null,
    revision: row.revision,
    assigned: Boolean(row.assigned),
    assignedRevision: row.assigned_revision,
    report,
    roads,
    assessment,
    cargo,
    pending,
    created: row.created,
    updated: row.updated,
  };
}

export interface IncidentCreateInput {
  demo?: boolean;
  sosText?: string;
  languageHint?: Incident["report"]["languageHint"];
  landmark?: string;
  pin?: { lat: number; lng: number } | null;
}

export interface IncidentQueueSummary {
  id: string;
  status: IncidentStatus;
  created: string;
  reference: string;
  location: string;
  priority: string | null;
}

export interface IncidentStore {
  create(input: IncidentCreateInput): {
    id: string;
    reference: string;
    tracking: string;
    demoAccess: string | null;
    demo: boolean;
  };
  get(id: string): Incident | null;
  queue(): Incident[];
  queueSummaries(): IncidentQueueSummary[];
  trackingView(trackingToken: string): TrackingProjection | null;
  exercise(demoAccessToken: string): Incident | null;
  warehouse(scope?: string): WarehouseInventory;
  beginReview(
    id: string,
    operation: Extract<OperatorAction, { action: "assess" }>,
  ): Incident;
  finishReview(
    id: string,
    revision: number,
    assessment: IncidentAssessment,
  ): Incident;
  act(id: string, operation: Exclude<OperatorAction, { action: "assess" }>): Incident;
  close(): void;
}

export function createIncidentStore(dbPath: string): IncidentStore {
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      demo INTEGER NOT NULL,
      status TEXT NOT NULL,
      hold TEXT,
      revision INTEGER NOT NULL,
      assigned INTEGER NOT NULL,
      assigned_revision INTEGER,
      tracking_hash TEXT NOT NULL UNIQUE,
      demo_access_hash TEXT UNIQUE,
      report_json TEXT NOT NULL,
      roads_json TEXT NOT NULL,
      assessment_json TEXT,
      cargo_json TEXT,
      pending_json TEXT,
      created TEXT NOT NULL,
      updated TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS warehouse_stock (
      scope TEXT PRIMARY KEY,
      hub_id TEXT NOT NULL,
      insulin_packs INTEGER NOT NULL,
      rescue_boats INTEGER NOT NULL,
      food_crates INTEGER NOT NULL
    );
  `);

  db.prepare(
    `INSERT OR IGNORE INTO warehouse_stock (scope, hub_id, insulin_packs, rescue_boats, food_crates)
     VALUES ('live', ?, ?, ?, ?)`,
  ).run(
    reliefHub.id,
    initialStock.insulinPacks,
    initialStock.rescueBoats,
    initialStock.foodCrates,
  );

  function withImmediate<T>(fn: () => T): T {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      try {
        db.exec("ROLLBACK");
      } catch {
        // Already rolled back
      }
      throw error;
    }
  }

  function getRow(id: string): IncidentRow | null {
    const row = db
      .prepare(`SELECT * FROM incidents WHERE id = ?`)
      .get(id) as IncidentRow | undefined;
    return row ?? null;
  }

  return {
    create(input) {
      const isDemo = Boolean(input.demo);
      const id = randomUUID();
      const tracking = randomBytes(24).toString("base64url");
      const demoAccess = isDemo ? randomBytes(24).toString("base64url") : null;
      const now = new Date().toISOString();

      const report: Incident["report"] = isDemo
        ? {
            sosText: exercise.sosText,
            languageHint: exercise.languageHint,
            landmark: exercise.landmark,
            pin: exercise.pin,
          }
        : {
            sosText: input.sosText ?? "",
            ...(input.languageHint ? { languageHint: input.languageHint } : {}),
            ...(input.landmark ? { landmark: input.landmark } : {}),
            pin: input.pin ?? null,
          };

      const roads: RouteReport[] = isDemo ? exercise.roads : [];

      withImmediate(() => {
        db.prepare(
          `INSERT INTO incidents (
            id, demo, status, hold, revision, assigned, assigned_revision,
            tracking_hash, demo_access_hash, report_json, roads_json,
            assessment_json, cargo_json, pending_json, created, updated
          ) VALUES (?, ?, 'RECEIVED', NULL, 0, 0, NULL, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?)`,
        ).run(
          id,
          isDemo ? 1 : 0,
          hashToken(tracking),
          demoAccess ? hashToken(demoAccess) : null,
          JSON.stringify(report),
          JSON.stringify(roads),
          now,
          now,
        );

        if (isDemo) {
          db.prepare(
            `INSERT INTO warehouse_stock (scope, hub_id, insulin_packs, rescue_boats, food_crates)
             VALUES (?, ?, ?, ?, ?)`,
          ).run(
            id,
            reliefHub.id,
            initialStock.insulinPacks,
            initialStock.rescueBoats,
            initialStock.foodCrates,
          );
        }
      });

      return {
        id,
        reference: referenceFor(id),
        tracking,
        demoAccess,
        demo: isDemo,
      };
    },

    get(id) {
      const row = getRow(id);
      return row ? mapIncident(row) : null;
    },

    queue() {
      const rows = db
        .prepare(`SELECT * FROM incidents WHERE demo = 0 ORDER BY created DESC`)
        .all() as unknown as IncidentRow[];
      return rows.map(mapIncident);
    },

    queueSummaries() {
      const rows = db
        .prepare(
          `SELECT id,
                  status,
                  created,
                  json_extract(report_json, '$.landmark') AS landmark,
                  json_extract(assessment_json, '$.triage.locality') AS locality,
                  json_extract(assessment_json, '$.triage.priority') AS priority
           FROM incidents
           WHERE demo = 0
           ORDER BY created DESC`,
        )
        .all() as Array<{
        id: string;
        status: string;
        created: string;
        landmark: string | null;
        locality: string | null;
        priority: string | null;
      }>;
      return rows.map((row) => ({
        id: row.id,
        status: row.status as IncidentStatus,
        created: row.created,
        reference: referenceFor(row.id),
        location: row.locality || row.landmark || "Pinned location",
        priority: row.priority ?? null,
      }));
    },

    trackingView(trackingToken) {
      const row = db
        .prepare(`SELECT * FROM incidents WHERE tracking_hash = ?`)
        .get(hashToken(trackingToken)) as IncidentRow | undefined;
      if (!row) return null;
      const incident = mapIncident(row);
      return {
        reference: referenceFor(incident.id),
        demo: incident.demo,
        status: incident.status,
        hold: incident.hold,
        updated: incident.updated,
        cargo: incident.cargo,
        pending: incident.pending,
      };
    },

    exercise(demoAccessToken) {
      const row = db
        .prepare(`SELECT * FROM incidents WHERE demo = 1 AND demo_access_hash = ?`)
        .get(hashToken(demoAccessToken)) as IncidentRow | undefined;
      return row ? mapIncident(row) : null;
    },

    warehouse(scope = "live") {
      const targetScope = scope === "live" ? "live" : scope;
      const row =
        (db
          .prepare(`SELECT * FROM warehouse_stock WHERE scope = ?`)
          .get(targetScope) as WarehouseRow | undefined) ??
        (db
          .prepare(`SELECT * FROM warehouse_stock WHERE scope = 'live'`)
          .get() as WarehouseRow | undefined);

      if (!row) {
        return { hubId: reliefHub.id, stock: { ...initialStock } };
      }
      return {
        hubId: row.hub_id,
        stock: {
          insulinPacks: row.insulin_packs,
          rescueBoats: row.rescue_boats,
          foodCrates: row.food_crates,
        },
      };
    },

    beginReview(id, operation) {
      return withImmediate(() => {
        const row = getRow(id);
        if (!row) throw new IncidentConflict("Incident was not found.");
        if (row.assigned) throw new IncidentConflict("Incident has already been assigned.");
        if (row.revision !== operation.revision) {
          throw new IncidentConflict("Incident changed before assessment started.");
        }

        const existingRoads = JSON.parse(row.roads_json) as RouteReport[];
        const nextRoads =
          operation.roads.length > 0
            ? operation.roads.map((r) => routeReportSchema.parse(r))
            : existingRoads;
        const now = new Date().toISOString();

        db.prepare(
          `UPDATE incidents
           SET roads_json = ?, status = 'REVIEW', hold = NULL, assessment_json = NULL, revision = ?, updated = ?
           WHERE id = ?`,
        ).run(JSON.stringify(nextRoads), row.revision + 1, now, id);

        return mapIncident(getRow(id)!);
      });
    },

    finishReview(id, revision, assessment) {
      return withImmediate(() => {
        const row = getRow(id);
        if (!row) throw new IncidentConflict("Incident was not found.");
        if (row.assigned) throw new IncidentConflict("Incident has already been assigned.");
        if (row.revision !== revision) {
          throw new IncidentConflict("Incident changed while assessment was running.");
        }
        const validated = incidentAssessmentSchema.parse(assessment);
        validated.decision.smsPacket = null;
        const hold = validated.decision.status === "HOLD" ? validated.holdReason ?? "REVIEW" : null;
        const now = new Date().toISOString();

        db.prepare(
          `UPDATE incidents
           SET status = ?, hold = ?, assessment_json = ?, revision = ?, updated = ?
           WHERE id = ?`,
        ).run(hold ? "WAITING" : "REVIEW", hold, JSON.stringify(validated), row.revision + 1, now, id);

        return mapIncident(getRow(id)!);
      });
    },

    act(id, operation) {
      return withImmediate(() => {
        const row = getRow(id);
        if (!row) throw new IncidentConflict("Incident was not found.");
        const now = new Date().toISOString();

        if (operation.action === "hold") {
          if (row.assigned) {
            throw new IncidentConflict("Cannot place an assigned convoy on hold.");
          }
          if (row.revision !== operation.revision) {
            throw new IncidentConflict("Incident changed. Refresh before placing on hold.");
          }
          db.prepare(
            `UPDATE incidents
             SET status = 'WAITING', hold = ?, revision = ?, updated = ?
             WHERE id = ?`,
          ).run(operation.reason, row.revision + 1, now, id);
          return mapIncident(getRow(id)!);
        }

        if (operation.action === "assign") {
          // Idempotent retry on the exact revision that produced the assignment
          if (row.assigned && row.assigned_revision === operation.revision) {
            return mapIncident(row);
          }
          if (row.assigned) {
            throw new IncidentConflict("Incident already has an assigned convoy.");
          }
          if (row.revision !== operation.revision) {
            throw new IncidentConflict("Incident changed. Refresh before assigning.");
          }

          const incident = mapIncident(row);
          const plan = incident.assessment;
          if (row.status !== "REVIEW" || !plan || plan.decision.status !== "DISPATCH") {
            throw new IncidentConflict("A verified dispatch plan is required before assigning.");
          }

          const chosenRouteId = plan.decision.routeId;
          const roadEntry = incident.roads.find((r) => r.id === chosenRouteId);
          const isVetoed = plan.vetoes.some((v) => v.routeId === chosenRouteId);
          if (!roadEntry || roadEntry.condition !== "CLEAR" || isVetoed) {
            throw new IncidentConflict("Proposed route is not a cleared route.");
          }

          const cargo = plan.allocation.cargo;
          if (!supplyKinds.some((k) => cargo[k] > 0)) {
            throw new IncidentConflict("No cargo available in the proposed plan.");
          }

          if (plan.decision.hubId !== reliefHub.id) {
            throw new IncidentConflict("Proposed stock does not belong to the live incident warehouse.");
          }
          const manifest = { ...plan.decision.manifest, route: roadEntry.directions, cargo };
          const confirmedAssessment: IncidentAssessment = {
            ...plan,
            decision: { ...plan.decision, manifest, smsPacket: encodeDispatchSms(manifest) },
          };
          const scope = incident.demo ? incident.id : "live";
          const stockUpdate = db
            .prepare(
              `UPDATE warehouse_stock
               SET insulin_packs = insulin_packs - ?,
                   rescue_boats = rescue_boats - ?,
                   food_crates = food_crates - ?
               WHERE scope = ?
                 AND insulin_packs >= ?
                 AND rescue_boats >= ?
                 AND food_crates >= ?`,
            )
            .run(
              cargo.insulinPacks,
              cargo.rescueBoats,
              cargo.foodCrates,
              scope,
              cargo.insulinPacks,
              cargo.rescueBoats,
              cargo.foodCrates,
            );

          if (stockUpdate.changes !== 1) {
            throw new IncidentConflict(
              "Shared warehouse stock is no longer sufficient. Reassess before assigning.",
            );
          }

          const pendingEntries = supplyKinds
            .filter((kind) => plan.allocation.shortage[kind] > 0)
            .map((kind) => [kind, plan.allocation.shortage[kind]] as const);
          const pending: Partial<Supplies> | null =
            pendingEntries.length > 0 ? Object.fromEntries(pendingEntries) : null;

          db.prepare(
            `UPDATE incidents
             SET status = 'ASSIGNED',
                 hold = NULL,
                 assigned = 1,
                 assigned_revision = ?,
                 assessment_json = ?,
                 cargo_json = ?,
                 pending_json = ?,
                 revision = ?,
                 updated = ?
             WHERE id = ?`,
          ).run(
            operation.revision,
            JSON.stringify(confirmedAssessment),
            JSON.stringify(cargo),
            pending ? JSON.stringify(pending) : null,
            row.revision + 1,
            now,
            id,
          );

          return mapIncident(getRow(id)!);
        }

        if (operation.action === "depart") {
          if (row.status !== "ASSIGNED") {
            throw new IncidentConflict("Convoy must be assigned before confirming departure.");
          }
          db.prepare(
            `UPDATE incidents
             SET status = 'EN_ROUTE', revision = ?, updated = ?
             WHERE id = ?`,
          ).run(row.revision + 1, now, id);
          return mapIncident(getRow(id)!);
        }

        if (operation.action === "deliver") {
          if (row.status !== "EN_ROUTE") {
            throw new IncidentConflict("Convoy must be en route before recording delivery.");
          }
          db.prepare(
            `UPDATE incidents
             SET status = 'DELIVERED', revision = ?, updated = ?
             WHERE id = ?`,
          ).run(row.revision + 1, now, id);
          return mapIncident(getRow(id)!);
        }

        throw new IncidentConflict("Unsupported coordinator operation.");
      });
    },

    close() {
      db.close();
    },
  };
}

let cachedStore: { path: string; store: IncidentStore } | null = null;

export function incidentStore(): IncidentStore {
  const ephemeralRuntime =
    Boolean(process.env.VERCEL) || Boolean(process.env.K_SERVICE);
  const configuredPath =
    process.env.CONVOY_DB_PATH?.trim() ||
    (ephemeralRuntime
      ? join(tmpdir(), "convoy.sqlite")
      : join(process.cwd(), ".data", "convoy.sqlite"));
  if (cachedStore && cachedStore.path === configuredPath) {
    return cachedStore.store;
  }
  if (cachedStore) {
    cachedStore.store.close();
  }
  const store = createIncidentStore(configuredPath);
  const originalClose = store.close;
  store.close = () => {
    originalClose();
    if (cachedStore?.store === store) {
      cachedStore = null;
    }
  };
  cachedStore = { path: configuredPath, store };
  return store;
}
