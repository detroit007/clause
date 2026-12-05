import type { AskReply } from "./types";

/**
 * Sends one question and waits for the whole answer (no streaming).
 * Goes through this app's /api/chat route, which forwards it to the API's POST /ask.
 */
export async function askAgent(
  question: string,
  threadId: string,
  signal: AbortSignal,
): Promise<AskReply> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question, thread_id: threadId }),
    signal,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  if (!data || typeof data.answer !== "string")
    throw new Error("The agent sent an answer this app can’t read.");

  return {
    answer: data.answer,
    thread_id: typeof data.thread_id === "string" ? data.thread_id : threadId,
    tool_calls: Array.isArray(data.tool_calls) ? data.tool_calls : [],
    sources: Array.isArray(data.sources) ? data.sources : [],
  };
}
