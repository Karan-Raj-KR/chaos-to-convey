import { CitizenTracking } from "@/components/CitizenTracking";
import { ConvoyShell } from "@/components/ConvoyShell";

export default async function TrackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <ConvoyShell>
      <CitizenTracking token={token} />
    </ConvoyShell>
  );
}
