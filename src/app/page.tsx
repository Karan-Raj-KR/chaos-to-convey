import { CitizenIntake } from "@/components/CitizenIntake";
import { ConvoyShell } from "@/components/ConvoyShell";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const demo = (await searchParams).demo === "1";
  return (
    <ConvoyShell demo={demo}>
      <CitizenIntake demo={demo} />
    </ConvoyShell>
  );
}
