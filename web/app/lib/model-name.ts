/**
 * Turns a model id into a display name split like "Opus 5.5 · Extra":
 * "gemini-3.5-flash-lite" -> { name: "Gemini 3.5", variant: "Flash Lite" }
 * "gemma3:1b"             -> { name: "Gemma3", variant: "1B" }
 */
export function modelName(id: string): { name: string; variant: string } {
  const words = id
    .split(/[\s:/_-]+/)
    .filter(Boolean)
    .map((w) =>
      /^\d+(\.\d+)?[bkm]$/i.test(w)
        ? w.toUpperCase() // sizes: 1b -> 1B
        : w.charAt(0).toUpperCase() + w.slice(1),
    );
  const cut = words.findIndex((w) => /\d/.test(w)) + 1 || words.length;
  return {
    name: words.slice(0, cut).join(" "),
    variant: words.slice(cut).join(" "),
  };
}
