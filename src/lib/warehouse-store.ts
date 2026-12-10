import { suppliesSchema, warehouseInventorySchema } from "./schemas";
import type { Supplies, WarehouseInventory } from "./types";

const initialStock: Supplies = {
  insulinPacks: 1,
  rescueBoats: 2,
  foodCrates: 3,
};

let activeWarehouse: WarehouseInventory = {
  hubId: "BLR-RELIEF",
  stock: { ...initialStock },
};

export function getWarehouseInventory(): WarehouseInventory {
  return warehouseInventorySchema.parse({
    hubId: activeWarehouse.hubId,
    stock: { ...activeWarehouse.stock },
  });
}

export function commitWarehouseRemaining(remaining: Supplies): WarehouseInventory {
  const validated = suppliesSchema.parse(remaining);
  activeWarehouse = {
    hubId: activeWarehouse.hubId,
    stock: { ...validated },
  };
  return getWarehouseInventory();
}

export function resetWarehouseInventory(): WarehouseInventory {
  activeWarehouse = {
    hubId: "BLR-RELIEF",
    stock: { ...initialStock },
  };
  return getWarehouseInventory();
}
