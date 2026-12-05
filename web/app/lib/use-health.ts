"use client";

import { useEffect, useState } from "react";

export type Health = {
  status: "checking" | "online" | "offline";
  latencyMs: number | null;
  /** Chat model id the API runs, e.g. "gemini-3.5-flash-lite". */
  model: string | null;
};

/** Polls /api/health so the UI can show whether the agent is reachable. */
export function useHealth(intervalMs = 15000): Health {
  const [health, setHealth] = useState<Health>({
    status: "checking",
    latencyMs: null,
    model: null,
  });

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled)
          setHealth({
            status: data.online ? "online" : "offline",
            latencyMs: data.latencyMs,
            model: data.model ?? null,
          });
      } catch {
        if (!cancelled)
          setHealth({ status: "offline", latencyMs: null, model: null });
      }
    };

    check();
    const timer = setInterval(check, intervalMs);
    // re-check at once when the tab regains focus or the network comes and goes
    const onChange = () => check();
    const events = ["focus", "online", "offline"] as const;
    events.forEach((e) => window.addEventListener(e, onChange));
    return () => {
      cancelled = true;
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, onChange));
    };
  }, [intervalMs]);

  return health;
}
