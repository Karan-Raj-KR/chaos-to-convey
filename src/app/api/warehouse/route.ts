import { reliefHub } from "@/lib/chennai";
import { isCoordinator } from "@/lib/coordinator-auth";
import { privateJson } from "@/lib/http";
import {
  getAllHubInventories,
  getWarehouseInventory,
  resetWarehouseInventory,
} from "@/lib/warehouse-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  if (!isCoordinator(request)) {
    return privateJson({ error: "Sign in to the coordinator console." }, 401);
  }
  const primary = getWarehouseInventory(reliefHub.id);
  return privateJson({ ...primary, hubs: getAllHubInventories() });
}

export async function POST(request: Request): Promise<Response> {
  if (!isCoordinator(request)) {
    return privateJson({ error: "Sign in to the coordinator console." }, 401);
  }
  const primary = resetWarehouseInventory();
  return privateJson({ ...primary, hubs: getAllHubInventories() });
}
