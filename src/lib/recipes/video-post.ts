import "server-only";
import { fetchJson, fetchPage } from "@/lib/fetch-page";
import { instagramCaption, instagramPostUrl, isInstagramPhotoPost } from "./instagram";
import { recipeImageUrl } from "./jsonld";
import { tiktokCanonical, tiktokCaption, tiktokVideoUrl } from "./tiktok";
import { youtubeApiUrl, youtubeCaption, youtubeUrl, youtubeVideoId } from "./youtube";

/** A video's text, where creators write the recipe. The video itself is never downloaded. */
export type VideoPost = { caption: string; author: string | null; imageUrl: string | null; sourceUrl: string; /** Instagram photo or carousel, not a video. */ isPhotoPost?: boolean };

export type VideoResult =
  | { post: VideoPost }
  /** Private, removed, behind a login wall, or the platform did not answer. */
  | { error: "video_unreadable" }
  /** YouTube is read through its Data API: without YOUTUBE_API_KEY it is not available. */
  | { error: "youtube_unavailable" };

/**
 * Reads an Instagram, TikTok or YouTube link. Null when the link is none of them
 * (the normal web page import applies).
 */
export async function readVideoPost(raw: string): Promise<VideoResult | null> {
  const instagram = instagramPostUrl(raw);
  if (instagram) {
    try {
      const page = await fetchPage(instagram);
      const post = instagramCaption(page.html);
      return post ? { post: { ...post, imageUrl: recipeImageUrl(page.html, null, page.url), sourceUrl: instagram, isPhotoPost: isInstagramPhotoPost(page.html, instagram) } } : { error: "video_unreadable" };
    } catch {
      return { error: "video_unreadable" };
    }
  }

  const tiktok = tiktokVideoUrl(raw);
  if (tiktok) {
    try {
      // Short links (vm.tiktok.com) redirect to the video page; the guard re-checks every hop.
      const page = await fetchPage(tiktok);
      const sourceUrl = tiktokCanonical(page.url);
      const post = sourceUrl ? tiktokCaption(page.html) : null;
      return post && sourceUrl ? { post: { ...post, sourceUrl } } : { error: "video_unreadable" };
    } catch {
      return { error: "video_unreadable" };
    }
  }

  const youtube = youtubeVideoId(raw);
  if (youtube) {
    // Reading YouTube pages from a server fails most of the time (bot checks): the API is reliable.
    const key = process.env.YOUTUBE_API_KEY;
    if (!key) return { error: "youtube_unavailable" };
    try {
      const post = youtubeCaption(await fetchJson(youtubeApiUrl(youtube, key)));
      return post ? { post: { ...post, sourceUrl: youtubeUrl(youtube) } } : { error: "video_unreadable" };
    } catch {
      return { error: "video_unreadable" };
    }
  }
  return null;
}
