import { ASK_PATH, API_URL } from "@/app/lib/config";

const MAX_QUESTION = 2000;

/**
 * Forwards a question to the API's POST /ask and returns its JSON reply.
 * One request, one complete answer: no streaming. Keeping the backend URL on the
 * server means no CORS setup and no backend address in the browser.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { question, thread_id } = (body ?? {}) as {
    question?: unknown;
    thread_id?: unknown;
  };
  if (typeof question !== "string" || !question.trim()) {
    return Response.json({ error: "Question is required." }, { status: 400 });
  }
  if (question.length > MAX_QUESTION) {
    return Response.json(
      { error: `Question must be ${MAX_QUESTION} characters or fewer.` },
      { status: 400 },
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}${ASK_PATH}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        question: question.trim(),
        thread_id: typeof thread_id === "string" ? thread_id : null,
      }),
      cache: "no-store",
      // Stopping in the UI aborts the browser request, which aborts this one.
      signal: request.signal,
    });
  } catch {
    return Response.json(
      { error: "The support agent is unreachable. Is the API running?" },
      { status: 502 },
    );
  }

  const data = await upstream.json().catch(() => null);
  if (!upstream.ok) {
    // FastAPI puts its reason in "detail" (a string, or a list of validation errors)
    const detail = data?.detail;
    const reason =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail) && typeof detail[0]?.msg === "string"
          ? detail[0].msg
          : `The support agent returned ${upstream.status}.`;
    return Response.json({ error: reason }, { status: 502 });
  }
  if (!data || typeof data.answer !== "string") {
    return Response.json(
      { error: "The support agent sent a reply without an answer." },
      { status: 502 },
    );
  }

  return Response.json(data);
}
