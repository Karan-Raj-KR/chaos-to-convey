import type { z } from "zod";
import type {
  agentMessageSchema,
  batchSosIntakeSchema,
  dispatchDecisionSchema,
  hazardAssessmentSchema,
  routeReportSchema,
  routeVetoSchema,
  smsManifestSchema,
  sosIntakeSchema,
  suppliesSchema,
  supplyKinds,
  triageReportSchema,
  warehouseInventorySchema,
  warningCodes,
  weatherSnapshotSchema,
} from "./schemas";

export type SosIntake = z.infer<typeof sosIntakeSchema>;
export type BatchSosIntake = z.infer<typeof batchSosIntakeSchema>;
export type SupplyKind = (typeof supplyKinds)[number];
export type Supplies = z.infer<typeof suppliesSchema>;
export type WarehouseInventory = z.infer<typeof warehouseInventorySchema>;
export type RouteReport = z.infer<typeof routeReportSchema>;
export type RouteVeto = z.infer<typeof routeVetoSchema>;
export type WeatherSnapshot = z.infer<typeof weatherSnapshotSchema>;
export type TriageReport = z.infer<typeof triageReportSchema>;
export type HazardAssessment = z.infer<typeof hazardAssessmentSchema>;
export type AgentMessage = z.infer<typeof agentMessageSchema>;
export type SmsManifest = z.infer<typeof smsManifestSchema>;
export type WarningCode = (typeof warningCodes)[number];
export type DispatchDecision = z.infer<typeof dispatchDecisionSchema>;

export interface StockAllocation {
  cargo: Supplies;
  shortage: Supplies;
  remaining: Supplies;
}

export interface HubWarehouseRecord extends WarehouseInventory {
  name: string;
  sector: string;
  coords: [number, number];
  role: "PRIMARY" | "STAGING";
}
