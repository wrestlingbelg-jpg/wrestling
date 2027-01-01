// A moving background at the top of the home page, instead of the large photo.
// Row of site_content_overrides (content_key = "hero_video"):
//   { id, file, cover, bytes, on, look, dim }   dim: 0-90 = how much darker the clip is made, in percent   look: "dark" = the clip fills the whole first screen,
//   "band" = the clip only takes the place of the photo. Without a clip the row is empty.
export const HERO_VIDEO_KEY = "hero_video";

export const MAX_DIM = 90;

const LINK = /^https?:\/\//i;

// Everybody who opens the site loads this clip, so it stays short, light and without sound.
export const HERO_CLIP = { maxSeconds: 30, maxBytes: 12 * 1024 * 1024, light: 5_000_000, rate: 2_500_000, sound: false };

export const newHeroVideoId = () => `hero-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function getHeroVideo(overrides = []) {
  const row = Array.isArray(overrides) ? overrides.find((r) => r.content_key === HERO_VIDEO_KEY && r.lang === "all") : null;
  const v = row?.value_json;
  if (!v?.id || !LINK.test(v.file || "") || !LINK.test(v.cover || "")) return null;
  return { id: v.id, file: v.file, cover: v.cover, bytes: v.bytes || 0, on: v.on === true, look: v.look === "band" ? "band" : "dark", dim: Math.min(MAX_DIM, Math.max(0, Number(v.dim) || 0)) };
}
