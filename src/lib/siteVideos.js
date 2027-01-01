// Videos live on YouTube; the site stores only the video code and the titles
// in site_content_overrides (content_key = "videos"): { items: [{ id, title: { nl, en, ru }, added, short }] }
// short = a vertical video (YouTube Shorts)
// Instagram: { id: "ig-CODE", ig: "CODE", cover, short: true, title, added }. Instagram does not give
// the cover to other sites, so the admin adds a picture.
// Own clip: { id: "own-...", file, cover, short, bytes, title, added }. The files are in the site-media storage.
export const VIDEOS_KEY = "videos";

const ID = /^[\w-]{11}$/;

// Accepts every usual form of a YouTube link, or the bare code of the video.
export function parseYouTubeId(input) {
  const text = String(input || "").trim();
  if (ID.test(text)) return text;
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch (_err) {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  let id = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = url.searchParams.get("v") || url.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1];
  }
  return ID.test(id || "") ? id : null;
}

// A post or reel of Instagram. Links of the form /share/... hide the real code and are not accepted.
export function parseInstagram(input) {
  const match = String(input || "").trim().match(/^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/(?!share\/|stories\/)(?:[\w.]+\/)?(?:reels?|p|tv)\/([\w-]{5,40})(?:[/?#]|$)/i);
  return match && match[1].toLowerCase() !== "audio" ? match[1] : null;
}
export const instagramUrl = (code) => `https://www.instagram.com/p/${code}/`;
export const instagramEmbedUrl = (code) => `https://www.instagram.com/p/${code}/embed/`;

const LINK = /^https?:\/\//i;
export const isOwn = (video) => LINK.test(video?.file || "");
export const ownVideoPaths = (id) => [`videos/${id}.mp4`, `videos/${id}.jpg`];

export const videoThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
// From sharp to small. Not every video has the sharp ones.
export const videoCovers = (id) => ["maxresdefault", "sddefault", "hqdefault"].map((size) => `https://i.ytimg.com/vi/${id}/${size}.jpg`);
// The upright cover that YouTube makes for Shorts. Other videos do not have it.
export const shortThumb = (id) => `https://i.ytimg.com/vi/${id}/oardefault.jpg`;
export const isUpright = (img) => img.naturalWidth > 120 && img.naturalHeight > img.naturalWidth;

// Shorts are recognised by the link, or else by their upright cover.
export function isShort(link, id) {
  if (/\/shorts\//i.test(link)) return Promise.resolve(true);
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(false), 4000);
    const done = (result) => { clearTimeout(timer); resolve(result); };
    img.onload = () => done(isUpright(img));
    img.onerror = () => done(false);
    img.src = shortThumb(id);
  });
}

export const videoWatchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
export const videoEmbedUrl = (id) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;

export function getVideos(overrides = []) {
  const row = Array.isArray(overrides)
    ? overrides.find((r) => r.content_key === VIDEOS_KEY && r.lang === "all")
    : null;
  const items = Array.isArray(row?.value_json?.items) ? row.value_json.items : [];
  return items.filter((item) => ID.test(item?.id || "") || /^[\w-]{5,40}$/.test(item?.ig || "") || Boolean(isOwn(item) && item.id));
}

export function videoTitle(video, lang) {
  const title = video?.title || {};
  return title[lang] || title.nl || title.en || title.ru || "";
}

// "Wrestling Gym | Khairulla #shorts" -> { main: "Khairulla" }; "A | B" -> main A, sub B.
// On the site of the club its own name is not repeated, hashtags are for YouTube only.
export function videoName(video, lang) {
  const full = videoTitle(video, lang).replace(/(^|\s)#[\p{L}\p{N}_]+/gu, " ").replace(/\s+/g, " ").trim();
  const parts = full.split(/\s*[|｜]\s*/).filter(Boolean);
  const own = parts.filter((part) => !/^@?wrestling[\s_]gym$/i.test(part));
  const [main = parts[0] || "", ...rest] = own;
  return { full: parts.join(", "), main, sub: rest.join(", ") };
}

// Asks YouTube for the title. No answer is not a problem: the admin types it.
export async function fetchVideoTitle(id) {
  const link = encodeURIComponent(videoWatchUrl(id));
  const sources = [
    `https://www.youtube.com/oembed?format=json&url=${link}`,
    `https://noembed.com/embed?url=${link}`,
  ];
  for (const source of sources) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 4000);
    try {
      const res = await fetch(source, { signal: stop.signal });
      const title = res.ok ? (await res.json())?.title : "";
      if (title) return String(title);
    } catch (_err) {
      // try the next one
    } finally {
      clearTimeout(timer);
    }
  }
  return "";
}
