import type { Metadata } from "next";
import { CitizenTracking } from "@/components/CitizenTracking";
import { ConvoyShell } from "@/components/ConvoyShell";

export const metadata: Metadata = { title: "Private relief request status" };

export default async function TrackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <ConvoyShell>
      <CitizenTracking key={token} token={token} />
    </ConvoyShell>
  );
}
