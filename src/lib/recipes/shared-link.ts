/**
 * The link shared to the app from another app's share sheet (Web Share Target):
 * Android puts it in `url`, or more often inside `text` ("Regarde ça https://…").
 * Returns the first http(s) address, or null.
 */
export function sharedLink(params: { url?: unknown; text?: unknown; title?: unknown }): string | null {
  for (const value of [params.url, params.text, params.title]) {
    if (typeof value !== "string") continue;
    for (const candidate of value.match(/https?:\/\/[^\s<>"']+/gi) ?? []) {
      try {
        const url = new URL(candidate.replace(/[),.;!?]+$/, ""));
        if (url.protocol === "http:" || url.protocol === "https:") return url.toString();
      } catch {
        // Not an address: try the next one.
      }
    }
  }
  return null;
}
