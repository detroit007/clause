import { connection } from "next/server";

import { API_URL, HEALTH_PATH } from "@/app/lib/config";

/** Reports whether the API answers its health check. */
export async function GET() {
  await connection(); // always run at request time, never prerendered

  const started = performance.now();
  try {
    const res = await fetch(`${API_URL}${HEALTH_PATH}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    const data = await res.json().catch(() => ({}));
    return Response.json({
      online: res.ok,
      latencyMs: Math.round(performance.now() - started),
      model: typeof data.model === "string" ? data.model : null,
    });
  } catch {
    return Response.json({ online: false, latencyMs: null, model: null });
  }
}
