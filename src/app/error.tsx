"use client";

import { useEffect } from "react";
import { ConvoyShell } from "@/components/ConvoyShell";

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { console.error("Relief app rendering failed", error.name); }, [error]);

  return <ConvoyShell><section className="receipt stack">
    <h1>This page couldn’t load.</h1><p>Try again to reconnect to the relief app.</p>
    <button type="button" className="button primary" onClick={reset}>Retry</button>
  </section></ConvoyShell>;
}
