const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const ID = /^[\w-]{11}$/;

/** The video id of a YouTube Short or video link (shorts/ID, watch?v=ID, youtu.be/ID). Null otherwise. */
export function youtubeVideoId(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  let id: string | null = null;
  if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
  else if (HOSTS.has(host)) {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else id = url.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/)?.[1] ?? null;
  }
  return id && ID.test(id) ? id : null;
}

/** Canonical address shown as the recipe's source. */
export const youtubeUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/** YouTube Data API v3 call for one video's snippet (title, description, channel, thumbnails). */
export const youtubeApiUrl = (id: string, key: string) =>
  `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&key=${encodeURIComponent(key)}`;

export type YoutubePost = { caption: string; author: string | null; imageUrl: string | null };

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const str = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * The API answer as a caption: the video title as first line (it names the dish),
 * then the description where creators write the recipe. Null when the video is gone.
 */
export function youtubeCaption(apiAnswer: unknown): YoutubePost | null {
  const items = obj(apiAnswer).items;
  const snippet = obj(Array.isArray(items) ? obj(items[0]).snippet : undefined);
  const title = str(snippet.title).trim();
  const description = str(snippet.description).trim();
  if (!title && !description) return null;
  const thumbs = obj(snippet.thumbnails);
  const imageUrl =
    ["maxres", "standard", "high", "medium", "default"].map((k) => str(obj(thumbs[k]).url)).find((u) => u.startsWith("https://")) ?? null;
  return { caption: `${title}\n${description}`.trim(), author: str(snippet.channelTitle) || null, imageUrl };
}
