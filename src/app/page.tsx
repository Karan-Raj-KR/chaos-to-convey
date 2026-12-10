import { WarRoomClient } from "@/components/WarRoomClient";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const params = await searchParams;
  return <WarRoomClient initialDemoMode={params.demo === "1"} />;
}
