/** Server-side only (used by app/api/*): the browser never sees these. */

/** Where the FastAPI backend lives. */
export const API_URL = (
  process.env.CLAUSE_API_URL ?? "http://127.0.0.1:8000"
).replace(/\/+$/, "");

/** The API's question endpoint: takes { question, thread_id }, returns the full answer as JSON. */
export const ASK_PATH = process.env.CLAUSE_ASK_PATH ?? "/ask";

/** The API's health check: any 2xx means online; a "model" field is shown in the UI. */
export const HEALTH_PATH = process.env.CLAUSE_HEALTH_PATH ?? "/";
