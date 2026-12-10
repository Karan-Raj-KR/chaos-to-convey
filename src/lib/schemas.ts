import { z } from "zod";

export const supplyKinds = ["insulinPacks", "rescueBoats", "foodCrates"] as const;
const quantity = z.number().int().min(0).max(999);
export const suppliesSchema = z.strictObject({
  insulinPacks: quantity,
  rescueBoats: quantity,
  foodCrates: quantity,
});
export const warehouseInventorySchema = z.strictObject({
  hubId: z.string().regex(/^[A-Z0-9-]{1,20}$/),
  stock: suppliesSchema,
});

export const routeIdSchema = z.string().regex(/^[A-Za-z0-9-]{1,16}$/);
const directionsSchema = z.string().min(1).max(80)
  .regex(/^[A-Za-z0-9][A-Za-z0-9 ,.'()&/+>!-]*$/)
  .refine((value) => value === value.trim(), "Remove trailing spaces");
const noControlChars = (value: string) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value);

export const routeReportSchema = z.strictObject({
  id: routeIdSchema,
  directions: directionsSchema,
  condition: z.enum(["CLEAR", "FLOODED", "CLOSED", "UNKNOWN"]),
  note: z.string().trim().min(1).max(250).refine(noControlChars, "Invalid control characters").optional(),
});

const photoMaxBytes = 2 * 1024 * 1024;
export const photoSchema = z.string().max(4 * Math.ceil(photoMaxBytes / 3) + 23).refine((value) => {
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  const data = match?.[2];
  if (!data || data.length % 4 !== 0) return false;
  const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
  if ((data.length / 4) * 3 - padding > photoMaxBytes) return false;
  const header = atob(data.slice(0, 16));
  switch (match?.[1]) {
    case "jpeg": return header.startsWith("\xFF\xD8\xFF");
    case "png": return header.startsWith("\x89PNG\r\n\x1A\n");
    case "webp": return header.startsWith("RIFF") && header.slice(8, 12) === "WEBP";
    default: return false;
  }
}, "Expected a JPEG, PNG or WebP data URL up to 2 MiB");

export const languageSchema = z.enum(["en", "ta", "tanglish", "hinglish", "kn"]);

export const sosIntakeSchema = z.strictObject({
  sosText: z.string().trim().min(1).max(2000).refine(noControlChars, "Invalid control characters"),
  languageHint: languageSchema.optional(),
  routes: z.array(routeReportSchema).max(8).default([]),
  photoDataUrl: photoSchema.optional(),
  photoRouteId: routeIdSchema.optional(),
  multiHub: z.boolean().optional(),
}).superRefine(({ routes, photoDataUrl, photoRouteId }, context) => {
  const ids = new Set(routes.map(({ id }) => id));
  if (ids.size !== routes.length) {
    context.addIssue({ code: "custom", path: ["routes"], message: "Route IDs must be unique" });
  }
  if (photoRouteId && (!photoDataUrl || !ids.has(photoRouteId))) {
    context.addIssue({ code: "custom", path: ["photoRouteId"], message: "Provide a photo and an existing route ID" });
  }
});

export const batchSosIntakeSchema = z.strictObject({
  requests: z.array(sosIntakeSchema).min(2).max(5),
  multiHub: z.boolean().default(true),
});

export const prioritySchema = z.enum(["P1", "P2", "P3"]);
export const triageReportSchema = z.strictObject({
  locality: z.string().min(1).max(120).nullable(),
  priority: prioritySchema,
  incidentType: z.enum(["MEDICAL", "FLOOD_RESCUE", "SUPPLIES", "UNKNOWN"]),
  affectedCount: z.number().int().min(1).max(100000).nullable(),
  requiredSupplies: suppliesSchema,
  triageReasoning: z.string().min(1).max(240).optional(),
});

export const currentWeatherSchema = z.object({
  time: z.iso.datetime(),
  interval: z.number().int().positive(),
  temperature_2m: z.number().optional(),
  relative_humidity_2m: z.number().min(0).max(100).optional(),
  precipitation: z.number().nonnegative(),
  rain: z.number().nonnegative(),
  weather_code: z.number().int().min(0).max(99),
  wind_speed_10m: z.number().nonnegative(),
});
const weatherReadingSchema = currentWeatherSchema.extend({ source: z.enum(["LIVE", "DEMO"]) });
export const weatherSnapshotSchema = z.union([
  weatherReadingSchema,
  z.strictObject({ source: z.literal("UNAVAILABLE") }),
]);
export const routeVetoSchema = z.strictObject({
  routeId: routeIdSchema,
  reason: z.string().min(1).max(300),
});
export const hazardAssessmentSchema = z.strictObject({
  vetoes: z.array(routeVetoSchema).max(8),
  reason: z.string().min(1).max(300),
  photoFindings: z.string().min(1).max(240).optional(),
});

export const agentMessageSchema = z.strictObject({
  agent: z.enum(["TriageAgent", "HazardAgent", "InventoryAgent", "DispatchAgent"]),
  state: z.enum(["REPORT", "CLEAR", "VETO", "COUNTER_BID", "DISPATCH", "HOLD"]),
  source: z.enum(["GEMINI", "RULES", "DEMO", "OPERATOR"]),
  reason: z.string().min(1).max(600),
});

export const warningCodes = ["REROUTE", "WET_ROADS", "WEATHER_UNAVAILABLE"] as const;
// These characters each occupy one GSM-7 septet.
export const smsPacketSchema = z.string().min(1).max(160).regex(/^[A-Za-z0-9 ,.'()&/+>!:-]+$/);
export const smsManifestSchema = z.strictObject({
  convoyId: z.string().regex(/^[A-Z0-9-]{1,36}$/),
  route: directionsSchema,
  cargo: suppliesSchema.refine((cargo) => supplyKinds.some((kind) => cargo[kind] > 0), "Cargo is empty"),
  warningCodes: z.array(z.enum(warningCodes)).max(warningCodes.length)
    .refine((warnings) => new Set(warnings).size === warnings.length, "Duplicate warning"),
  priority: prioritySchema,
});
const dispatchAuditSchema = z.strictObject({
  hubId: warehouseInventorySchema.shape.hubId,
  auditTrail: z.array(agentMessageSchema).length(4),
});
export const dispatchDecisionSchema = z.discriminatedUnion("status", [
  dispatchAuditSchema.extend({
    status: z.literal("HOLD"),
    smsPacket: z.null(),
  }),
  dispatchAuditSchema.extend({
    status: z.literal("DISPATCH"),
    routeId: routeIdSchema,
    manifest: smsManifestSchema,
    smsPacket: smsPacketSchema,
  }),
]);

// A stored proposal carries no driver packet until its load has been reserved.
export const assessmentDecisionSchema = z.discriminatedUnion("status", [
  dispatchDecisionSchema.options[0],
  dispatchDecisionSchema.options[1].extend({ smsPacket: smsPacketSchema.nullable() }),
]);
