import type { Metadata } from "next";
import { ConvoyShell } from "@/components/ConvoyShell";
import { DriverDecoder } from "@/components/DriverDecoder";

export const metadata: Metadata = { title: "Offline driver SMS decoder" };

export default async function DriverPage({
  searchParams,
}: {
  searchParams: Promise<{ sms?: string }>;
}) {
  const { sms } = await searchParams;
  return (
    <ConvoyShell>
      <DriverDecoder initialPacket={sms ?? ""} />
    </ConvoyShell>
  );
}
