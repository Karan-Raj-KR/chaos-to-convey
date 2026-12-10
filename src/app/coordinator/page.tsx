import { ConvoyShell } from "@/components/ConvoyShell";
import { Coordinator } from "@/components/Coordinator";

export default async function CoordinatorPage({
  searchParams,
}: {
  searchParams: Promise<{ exercise?: string }>;
}) {
  const { exercise } = await searchParams;
  return (
    <ConvoyShell demo={Boolean(exercise)}>
      <Coordinator exercise={exercise} />
    </ConvoyShell>
  );
}
