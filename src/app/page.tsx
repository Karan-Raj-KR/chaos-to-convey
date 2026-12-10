import type { Metadata } from "next";
import { isDemoOnly } from "@/lib/deployment";
import { CitizenIntake } from "@/components/CitizenIntake";
import { ConvoyShell } from "@/components/ConvoyShell";

export const metadata: Metadata = { title: "Request flood relief in Chennai" };

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const demo = (await searchParams).demo === "1" || isDemoOnly();
  return (
    <ConvoyShell demo={demo}>
      <CitizenIntake demo={demo} />
    </ConvoyShell>
  );
}
