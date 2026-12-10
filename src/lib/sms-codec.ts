import { smsManifestSchema, smsPacketSchema, supplyKinds, warningCodes } from "./schemas";
import type { SmsManifest, SupplyKind, WarningCode } from "./types";

const version = "C1";
const supplyLabels: Record<SupplyKind, string> = {
  insulinPacks: "insulin pack",
  rescueBoats: "rescue boat",
  foodCrates: "food crate",
};
const warningLabels: Record<WarningCode, string> = {
  REROUTE: "Other routes were vetoed. Stay on the assigned route.",
  WET_ROADS: "Rain or wet roads possible. Check conditions before departure.",
  WEATHER_UNAVAILABLE: "Live weather unavailable. Radio control for an update.",
};
const priorityLabels: Record<SmsManifest["priority"], string> = {
  P1: "Immediate",
  P2: "Urgent",
  P3: "Routine",
};

function checksum(value: string): string {
  // CRC-16/CCITT-FALSE detects transmission errors.
  let crc = 0xffff;
  for (const char of value) {
    crc ^= char.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function encodeDispatchSms(manifest: SmsManifest): string {
  const { convoyId, route, cargo, warningCodes: warnings, priority } = smsManifestSchema.parse(manifest);
  const mask = warningCodes.reduce((value, code, index) => (
    warnings.includes(code) ? value | (1 << index) : value
  ), 0);
  const payload = [
    version, convoyId, priority, mask, supplyKinds.map((kind) => cargo[kind]).join(","), route,
  ].join(":");
  const packet = [payload, checksum(payload)].join(":");
  return smsPacketSchema.parse(packet);
}

export function decodeDispatchSms(packet: string) {
  if (!smsPacketSchema.safeParse(packet).success) {
    throw new Error("Invalid SMS packet length or characters");
  }
  const parts = packet.split(":");
  const [format, convoyId, priority, mask, cargo, route, crc] = parts;
  if (parts.length !== 7 || format !== version || !mask || !/^[0-7]$/.test(mask)
    || !cargo || !/^\d{1,3},\d{1,3},\d{1,3}$/.test(cargo)
    || crc !== checksum(parts.slice(0, -1).join(":"))) {
    throw new Error("Invalid SMS packet format or checksum");
  }
  const [insulinPacks, rescueBoats, foodCrates] = cargo.split(",").map(Number);
  const manifest = smsManifestSchema.parse({
    convoyId, route, priority,
    cargo: { insulinPacks, rescueBoats, foodCrates },
    warningCodes: warningCodes.filter((_, index) => Number(mask) & (1 << index)),
  });
  const cargoBrief = supplyKinds.filter((kind) => manifest.cargo[kind] > 0).map((kind) => {
    const count = manifest.cargo[kind];
    return `${count} ${supplyLabels[kind]}${count === 1 ? "" : "s"}`;
  }).join(", ");
  return {
    ...manifest,
    brief: [
      ...(manifest.convoyId.startsWith("DEMO-") ? ["Stage demo drill"] : []),
      `Convoy ${manifest.convoyId} (${priorityLabels[manifest.priority]})`,
      `Route: ${manifest.route}`,
      `Cargo: ${cargoBrief}`,
      ...manifest.warningCodes.map((warning) => warningLabels[warning]),
    ].join("\n"),
  };
}

export interface SmsFieldSegment {
  label: string;
  value: string;
}

export function inspectDispatchSms(packet: string): {
  length: number;
  maxLength: number;
  segments: SmsFieldSegment[];
} {
  decodeDispatchSms(packet);
  const [format, convoyId, priority, mask, cargo, route, crc] = packet.split(":");
  return {
    length: packet.length,
    maxLength: 160,
    segments: [
      { label: "VER", value: format ?? "" },
      { label: "CONVOY", value: convoyId ?? "" },
      { label: "PRI", value: priority ?? "" },
      { label: "WARN", value: mask ?? "" },
      { label: "CARGO", value: cargo ?? "" },
      { label: "ROUTE", value: route ?? "" },
      { label: "CRC16", value: crc ?? "" },
    ],
  };
}
