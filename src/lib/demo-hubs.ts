import { initialStock, reliefHub } from "./chennai";
import type { HubWarehouseRecord } from "./types";

const INITIAL_HUBS: readonly HubWarehouseRecord[] = [
  {
    hubId: reliefHub.id,
    name: reliefHub.name,
    sector: "Guindy Industrial Estate",
    coords: [...reliefHub.point] as [number, number],
    role: "PRIMARY",
    stock: { ...initialStock },
  },
  {
    hubId: "MAA-SOUTH",
    name: "Adyar Staging Depot",
    sector: "Adyar / Sardar Patel Rd",
    coords: [13.0012, 80.2565],
    role: "STAGING",
    stock: { insulinPacks: 1, rescueBoats: 1, foodCrates: 2 },
  },
  {
    hubId: "MAA-NORTH",
    name: "Anna Nagar Staging",
    sector: "Anna Nagar West",
    coords: [13.085, 80.2101],
    role: "STAGING",
    stock: { insulinPacks: 0, rescueBoats: 2, foodCrates: 3 },
  },
];

export function getInitialHubRecords(): HubWarehouseRecord[] {
  return INITIAL_HUBS.map((hub) => ({
    ...hub,
    coords: [hub.coords[0], hub.coords[1]],
    stock: { ...hub.stock },
  }));
}
