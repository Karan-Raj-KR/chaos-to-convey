import type { Metadata } from "next";
import { isDemoOnly } from "@/lib/deployment";
import { ConvoyShell } from "@/components/ConvoyShell";
import { Coordinator } from "@/components/Coordinator";

export const metadata: Metadata = { title: "Chennai coordinator console" };

export default async function CoordinatorPage({
  searchParams,
}: {
  searchParams: Promise<{ exercise?: string }>;
}) {
  const { exercise } = await searchParams;
  return (
    <ConvoyShell demo={Boolean(exercise)}>
      <Coordinator key={exercise ?? "live"} exercise={exercise} demoOnly={isDemoOnly()} />
    </ConvoyShell>
  );
}
