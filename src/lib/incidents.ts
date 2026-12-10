import { z } from "zod";
import {
  assessmentDecisionSchema,
  languageSchema,
  photoSchema,
  prioritySchema,
  routeIdSchema,
  routeReportSchema,
  routeVetoSchema,
  suppliesSchema,
  triageReportSchema,
  weatherSnapshotSchema,
} from "./schemas";
import type { Supplies } from "./types";

const noControlChars = (value: string) =>
  !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value);

export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{16,128}$/);

export const pinSchema = z.strictObject({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const citizenReportSchema = z
  .strictObject({
    sosText: z
      .string()
      .trim()
      .min(1, "Describe what happened so responders can triage your request.")
      .max(2000)
      .refine(noControlChars, "Invalid control characters"),
    languageHint: languageSchema.optional(),
    landmark: z
      .string()
      .trim()
      .max(120)
      .refine(noControlChars, "Invalid control characters")
      .optional(),
    pin: pinSchema.nullable().default(null),
  })
  .superRefine(({ landmark, pin }, ctx) => {
    const hasLandmark = Boolean(landmark && landmark.length > 0);
    if (!hasLandmark && !pin) {
      ctx.addIssue({
        code: "custom",
        path: ["landmark"],
        message: "Provide a landmark or drop a location pin.",
      });
    }
  });

export const incidentCreateSchema = z.union([
  z.strictObject({ demo: z.literal(true) }),
  citizenReportSchema,
]);

export const holdReasonSchema = z.enum(["CLEARANCE", "SUPPLIES", "WEATHER", "REVIEW"]);
export type HoldReason = z.infer<typeof holdReasonSchema>;

export const incidentStatusSchema = z.enum([
  "RECEIVED",
  "WAITING",
  "REVIEW",
  "ASSIGNED",
  "EN_ROUTE",
  "DELIVERED",
]);
export type IncidentStatus = z.infer<typeof incidentStatusSchema>;

export const triageCorrectionSchema = z.strictObject({
  locality: z.string().trim().min(1).max(120).nullable().optional(),
  priority: prioritySchema.optional(),
  incidentType: z.enum(["MEDICAL", "FLOOD_RESCUE", "SUPPLIES", "UNKNOWN"]).optional(),
  requiredSupplies: suppliesSchema.optional(),
});
export type TriageCorrection = z.infer<typeof triageCorrectionSchema>;

export const operatorActionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("assess"),
    revision: z.number().int().min(0),
    roads: z.array(routeReportSchema).max(8).default([]),
    correction: triageCorrectionSchema.optional(),
    photoDataUrl: photoSchema.optional(),
    photoRouteId: routeIdSchema.optional(),
  }),
  z.strictObject({
    action: z.literal("hold"),
    revision: z.number().int().min(0),
    reason: holdReasonSchema,
  }),
  z.strictObject({
    action: z.literal("assign"),
    revision: z.number().int().min(0),
  }),
  z.strictObject({
    action: z.literal("depart"),
  }),
  z.strictObject({
    action: z.literal("deliver"),
  }),
]);
export type OperatorAction = z.infer<typeof operatorActionSchema>;

export const incidentAssessmentSchema = z.object({
  mode: z.enum(["LIVE", "DEGRADED", "DEMO"]),
  triage: triageReportSchema,
  weather: weatherSnapshotSchema,
  vetoes: z.array(routeVetoSchema),
  photoFindings: z.string().nullable().optional(),
  holdReason: holdReasonSchema.nullable().optional(),
  allocation: z.object({
    cargo: suppliesSchema,
    shortage: suppliesSchema,
    remaining: suppliesSchema,
  }),
  decision: assessmentDecisionSchema,
});
export type IncidentAssessment = z.infer<typeof incidentAssessmentSchema>;

export type IncidentCreateInput = z.input<typeof incidentCreateSchema>;
export interface IncidentQueueSummary {
  id: string;
  status: IncidentStatus;
  created: string;
  reference: string;
  location: string;
  priority: string | null;
}

export interface Incident {
  id: string;
  demo: boolean;
  status: IncidentStatus;
  hold: HoldReason | null;
  revision: number;
  assigned: boolean;
  assignedRevision: number | null;
  report: z.infer<typeof citizenReportSchema>;
  roads: z.infer<typeof routeReportSchema>[];
  assessment: IncidentAssessment | null;
  cargo: Supplies | null;
  pending: Partial<Supplies> | null;
  created: string;
  updated: string;
}

export interface TrackingProjection {
  reference: string;
  demo: boolean;
  status: IncidentStatus;
  hold: HoldReason | null;
  updated: string;
  cargo: Supplies | null;
  pending: Partial<Supplies> | null;
}

export function referenceFor(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return `CNV-${clean.slice(0, 6).padEnd(6, "0")}`;
}
