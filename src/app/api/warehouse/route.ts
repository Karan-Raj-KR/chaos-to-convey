import {
  getWarehouseInventory,
  resetWarehouseInventory,
} from "@/lib/warehouse-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return Response.json(getWarehouseInventory(), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(): Promise<Response> {
  return Response.json(resetWarehouseInventory(), {
    headers: { "Cache-Control": "no-store" },
  });
}
