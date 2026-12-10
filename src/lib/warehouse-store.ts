import { initialStock, reliefHub } from "./chennai";
import { suppliesSchema, warehouseInventorySchema } from "./schemas";
import type { HubWarehouseRecord, Supplies, WarehouseInventory } from "./types";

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

let activeHubs: HubWarehouseRecord[] = cloneInitialHubs();
let lockTail: Promise<void> = Promise.resolve();

function cloneInitialHubs(): HubWarehouseRecord[] {
  return INITIAL_HUBS.map((hub) => ({
    ...hub,
    coords: [...hub.coords] as [number, number],
    stock: { ...hub.stock },
  }));
}

export function getInitialHubRecords(): HubWarehouseRecord[] {
  return cloneInitialHubs();
}

export function getAllHubInventories(): HubWarehouseRecord[] {
  return activeHubs.map((hub) => ({
    ...hub,
    coords: [...hub.coords] as [number, number],
    stock: { ...hub.stock },
  }));
}

export function getWarehouseInventory(hubId = reliefHub.id): WarehouseInventory {
  const found = activeHubs.find((hub) => hub.hubId === hubId) ?? activeHubs[0]!;
  return warehouseInventorySchema.parse({
    hubId: found.hubId,
    stock: { ...found.stock },
  });
}

export function commitWarehouseRemaining(
  remaining: Supplies,
  hubId = reliefHub.id,
): WarehouseInventory {
  const validated = suppliesSchema.parse(remaining);
  activeHubs = activeHubs.map((hub) =>
    hub.hubId === hubId ? { ...hub, stock: { ...validated } } : hub,
  );
  return getWarehouseInventory(hubId);
}

export function resetWarehouseInventory(): WarehouseInventory {
  activeHubs = cloneInitialHubs();
  return getWarehouseInventory(reliefHub.id);
}

export async function withWarehouseLock<T>(task: () => Promise<T>): Promise<T> {
  const previous = lockTail;
  let release!: () => void;
  lockTail = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await task();
  } finally {
    release();
  }
}
