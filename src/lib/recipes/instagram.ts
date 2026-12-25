import { decodeEntities } from "./jsonld";

const HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com"]);
// "/reel/CODE/", "/p/CODE/", "/tv/CODE/", and the "/user/reel/CODE/" form.
const POST_PATH = /^\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]{5,40})\/?/;

/**
 * Canonical address of an Instagram post or Reel ("https://www.instagram.com/reel/CODE/"),
 * without tracking parameters. Null when the link is not one.
 */
export function instagramPostUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(url.protocol) || !HOSTS.has(url.hostname.toLowerCase())) return null;
  const m = url.pathname.match(POST_PATH);
  if (!m) return null;
  const kind = m[1] === "p" || m[1] === "tv" ? m[1] : "reel";
  return `https://www.instagram.com/${kind}/${m[2]}/`;
}

function metaContent(html: string, property: string): string | null {
  const re = (attrs: string) => new RegExp(`<meta[^>]+${attrs}[^>]*>`, "i");
  const tag = html.match(re(`property=["']${property}["']`))?.[0];
  const content = tag?.match(/content="([^"]*)"/i)?.[1] ?? tag?.match(/content='([^']*)'/i)?.[1];
  return content == null ? null : decodeEntities(content);
}

/**
 * True when the post is a photo or a carousel rather than a video: its recipe, if any, may be
 * written in the pictures. Read from the page's embedded data (media_type 1 = photo,
 * 8 = carousel, 2 = video), only for this post: the page also lists others by the same author.
 */
export function isInstagramPhotoPost(html: string, postUrl: string): boolean {
  const code = postUrl.match(/\/([\w-]+)\/$/)?.[1];
  return code != null && new RegExp(`"code":"${code}"[^{}]{0,300}?"media_type":[18]\\b`).test(html);
}

export type InstagramPost = { caption: string; author: string | null };

/**
 * The caption of a public post, read from the page's og:description
 * ("110K likes, 3 comments - author on March 28, 2024: "caption"."), or og:title
 * ("Name on Instagram: "caption""). Null on a login wall, a private or deleted post.
 */
export function instagramCaption(html: string): InstagramPost | null {
  const description = metaContent(html, "og:description");
  const fromDescription = description?.match(/^[\s\S]*? - ([\w.]+) (?:on|le) [^:"“«]+:\s*["“«]\s*([\s\S]*?)\s*["”»]\.?\s*$/);
  if (fromDescription?.[2]?.trim()) return { author: fromDescription[1], caption: fromDescription[2].trim() };

  const title = metaContent(html, "og:title");
  const fromTitle = title?.match(/^[\s\S]*? (?:on|sur) Instagram\s*:\s*["“«]\s*([\s\S]*?)\s*["”»]\s*$/);
  if (fromTitle?.[1]?.trim()) return { author: null, caption: fromTitle[1].trim() };
  return null;
}
