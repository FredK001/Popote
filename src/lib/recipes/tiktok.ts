const HOSTS = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com"]);
// Share-sheet short links, resolved by following their redirect.
const SHORT_HOSTS = new Set(["vm.tiktok.com", "vt.tiktok.com"]);
const VIDEO_PATH = /^\/@([\w.-]+)\/(?:video|photo)\/(\d{8,25})\/?$/;

/**
 * A TikTok video link: the canonical address ("https://www.tiktok.com/@user/video/ID")
 * without tracking parameters, or a short link kept as is (the page fetch follows it).
 * Null when the link is not a TikTok video.
 */
export function tiktokVideoUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (SHORT_HOSTS.has(host) && /^\/[\w-]{5,20}\/?$/.test(url.pathname)) return `https://${host}${url.pathname}`;
  if (host === "www.tiktok.com" && /^\/t\/[\w-]{5,20}\/?$/.test(url.pathname)) return `https://www.tiktok.com${url.pathname}`;
  if (!HOSTS.has(host)) return null;
  const m = url.pathname.match(VIDEO_PATH);
  return m ? `https://www.tiktok.com/@${m[1]}/video/${m[2]}` : null;
}

/** After a short link's redirect: the canonical address, or null when it did not lead to a video. */
export function tiktokCanonical(pageUrl: string): string | null {
  const url = tiktokVideoUrl(pageUrl);
  return url && !/\/(?:vm|vt)\.|\/t\//.test(url) ? url : null;
}

export type TiktokPost = { caption: string; author: string | null; imageUrl: string | null };

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});

/**
 * The caption of a public TikTok video, read from the page's rehydration data
 * (`webapp.video-detail`). TikTok flattens line breaks: runs of spaces mark where
 * they were, so they become new lines again. Null when the page holds no video.
 */
export function tiktokCaption(html: string): TiktokPost | null {
  const script = html.match(/<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!script) return null;
  let data: unknown;
  try {
    data = JSON.parse(script);
  } catch {
    return null;
  }
  const item = obj(obj(obj(obj(obj(data).__DEFAULT_SCOPE__)["webapp.video-detail"]).itemInfo).itemStruct);
  const desc = typeof item.desc === "string" ? item.desc : "";
  if (!desc.trim()) return null;
  const video = obj(item.video);
  const cover = [video.originCover, video.cover].find((c): c is string => typeof c === "string" && /^https:\/\//.test(c)) ?? null;
  const author = obj(item.author).uniqueId;
  return {
    caption: desc
      .replace(/[ \t]{2,}/g, "\n")
      // "De l’huile <emoji> Demi poivron": an emoji before a capital also ended a line.
      .replace(/(\p{Extended_Pictographic}[\uFE0F\u200D\u{1F3FB}-\u{1F3FF}\p{Extended_Pictographic}]*)[ \t]+(?=\p{Lu})/gu, "$1\n")
      .trim(),
    author: typeof author === "string" ? author : null,
    imageUrl: cover,
  };
}
