"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestData } from "./client-request";

export function CoordinatorSignIn({ demoOnly, onAuthenticated }: {
  demoOnly: boolean;
  onAuthenticated: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<"login" | "exercise" | null>(null);
  const [error, setError] = useState("");
  const button = "rounded-xl bg-[#473daf] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60";

  const launchExercise = async () => {
    setError("");
    setPending("exercise");
    const res = await requestData<{ demoAccess: string }>("/api/incidents", { body: { demo: true } });
    if (res.ok) {
      router.push(`/coordinator?exercise=${encodeURIComponent(res.data.demoAccess)}`);
    } else {
      setError(res.error);
      setPending(null);
    }
  };

  const signIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const key = new FormData(event.currentTarget).get("key");
    setError("");
    setPending("login");
    const res = await requestData("/api/coordinator/session", { body: { key } });
    if (res.ok) onAuthenticated();
    else {
      setError(res.error);
      setPending(null);
    }
  };

  return (
    <section className="mx-auto grid max-w-2xl gap-6 rounded-2xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold">Coordinator console</h1>
      <div className="grid justify-items-start gap-3">
        <h2 className="text-base font-bold">Stage Demo exercise</h2>
        <p className="text-sm text-slate-700">Review a Tamil SOS from Velachery, choose a cleared road, and reserve the available cargo. Each exercise has its own stock.</p>
        <button type="button" className={button} onClick={launchExercise} disabled={pending !== null}>
          {pending === "exercise" ? "Opening exercise…" : "Launch Stage Demo Console"}
        </button>
      </div>
      {!demoOnly && (
        <form onSubmit={signIn} className="grid gap-3 border-t border-slate-200 pt-5">
          <h2 className="text-base font-bold">Live coordinator sign-in</h2>
          <label htmlFor="coord-key" className="text-sm font-medium">Coordinator access key</label>
          <input id="coord-key" name="key" type="password" autoComplete="current-password" required
            maxLength={200} className="rounded-xl border border-slate-500 px-3 py-2" />
          <button className={button} disabled={pending !== null}>
            {pending === "login" ? "Signing in…" : "Unlock Live Console"}
          </button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
    </section>
  );
}
