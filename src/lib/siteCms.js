import { supabase, isSupabaseConfigured } from "./supabase";

// Texts of content_key "pages": name in the database -> place in the language pack.
export const PAGE_TEXTS = {
  ctaTitle: [null, "ctaTitle"],
  newsTitle: ["newsSection", "title"],
  newsDesc: ["newsSection", "desc"],
  videoTitle: ["videoSection", "title"],
  videoDesc: ["videoSection", "desc"],
  galleryTitle: ["gallerySection", "title"],
  galleryDesc: ["gallerySection", "desc"],
  sponsorTitle: ["sponsorSection", "title"],
  sponsorDesc: ["sponsorSection", "desc"],
  visitTitle: ["bookingSection", "visitTitle"],
  visitDesc: ["bookingSection", "visitDesc"],
  trialTitle: ["bookingSection", "title"],
  trialDesc: ["bookingSection", "desc"],
};

export function applyContentOverrides(baseTranslations, overrides = [], currentLang = "nl") {
  if (!baseTranslations || !Array.isArray(overrides) || overrides.length === 0) {
    return baseTranslations;
  }

  const next = {
    ...baseTranslations,
    hero: { ...baseTranslations.hero },
    panel: { ...baseTranslations.panel },
    scheduleSection: {
      ...baseTranslations.scheduleSection,
      items: [...(baseTranslations.scheduleSection?.items || [])],
    },
    clubSection: {
      ...baseTranslations.clubSection,
      features: [...(baseTranslations.clubSection?.features || [])],
    },
    newsSection: { ...baseTranslations.newsSection },
    videoSection: { ...baseTranslations.videoSection },
    gallerySection: { ...baseTranslations.gallerySection },
    sponsorSection: { ...baseTranslations.sponsorSection },
    bookingSection: { ...baseTranslations.bookingSection },
  };

  const applicable = overrides.filter(
    (row) => row.lang === "all" || row.lang === currentLang
  );
  // Apply "all" first, then specific language on top
  applicable.sort((a, b) => (a.lang === "all" ? -1 : 1) - (b.lang === "all" ? -1 : 1));

  for (const row of applicable) {
    const val = row.value_json;
    if (!val || typeof val !== "object") continue;

    if (row.content_key === "group_enrollment") {
      if (typeof val.liveTag === "string") next.panel.liveTag = val.liveTag;
      if (typeof val.header === "string") next.panel.header = val.header;
      if (typeof val.title === "string") next.panel.title = val.title;
      if (typeof val.subtitle === "string") next.panel.subtitle = val.subtitle;
      if (typeof val.cta === "string") next.nav = { ...next.nav, cta: val.cta };
      if (Array.isArray(val.chips)) next.panel.chips = val.chips;
    } else if (row.content_key === "schedule") {
      if (typeof val.title === "string") next.scheduleSection.title = val.title;
      if (typeof val.desc === "string") next.scheduleSection.desc = val.desc;
      if (Array.isArray(val.items) && val.items.length > 0) {
        next.scheduleSection.items = val.items.map((item, idx) => ({
          ...(next.scheduleSection.items[idx] || {
            id: `group-${idx}`,
            groupKey: "Beginners",
            category: "beginners",
          }),
          ...item,
        }));
      }
      if (typeof val.row1Title === "string") next.panel.row1Title = val.row1Title;
      if (typeof val.row1Sub === "string") next.panel.row1Sub = val.row1Sub;
      if (typeof val.row2Title === "string") next.panel.row2Title = val.row2Title;
      if (typeof val.row2Sub === "string") next.panel.row2Sub = val.row2Sub;
      next.panel.rows = [
        { label: next.panel.row1Title, value: next.panel.row1Sub },
        { label: next.panel.row2Title, value: next.panel.row2Sub },
      ];
    } else if (row.content_key === "pages") {
      // a title cannot be empty, a description can
      Object.entries(PAGE_TEXTS).forEach(([key, [section, field]]) => {
        const text = val[key];
        if (typeof text !== "string" || (field.toLowerCase().includes("title") && !text.trim())) return;
        if (section) next[section][field] = text;
        else next[field] = text;
      });
    } else if (row.content_key === "hero") {
      if (typeof val.titleLine1 === "string") next.hero.titleLine1 = val.titleLine1;
      if (typeof val.titleLine2 === "string") next.hero.titleLine2 = val.titleLine2;
      if (typeof val.subtitle === "string") next.hero.subtitle = val.subtitle;
      if (typeof val.locationBadge === "string") next.hero.locationBadge = val.locationBadge;
    } else if (row.content_key === "club") {
      if (typeof val.title === "string") next.clubSection.title = val.title;
      if (typeof val.desc === "string") next.clubSection.desc = val.desc;
      if (Array.isArray(val.features) && val.features.length > 0) {
        next.clubSection.features = val.features.map((feat, idx) => ({
          ...(next.clubSection.features[idx] || {}),
          ...feat,
        }));
      }
    }
  }

  return next;
}

export async function fetchHomepageCmsData(includeUnpublished = false) {
  if (!isSupabaseConfigured || !supabase) {
    return { posts: [], overrides: [], ok: true };
  }

  let postsQuery = supabase
    .from("site_posts")
    .select("*")
    .order("created_at", { ascending: false });

  if (!includeUnpublished) {
    postsQuery = postsQuery.eq("published", true);
  }

  const [{ data: postsData, error: postsError }, { data: overridesData, error: overridesError }] = await Promise.all([
    postsQuery,
    supabase.from("site_content_overrides").select("*"),
  ]);

  return {
    posts: postsData || [],
    overrides: overridesData || [],
    ok: !postsError && !overridesError,
  };
}

// The last loaded home page content, so a returning visitor sees the club's own
// texts at once instead of the built-in defaults.
const CMS_CACHE_KEY = "wrestling_cms_cache_v1";

export function readCmsCache() {
  try {
    const cached = JSON.parse(window.localStorage.getItem(CMS_CACHE_KEY));
    if (Array.isArray(cached?.posts) && Array.isArray(cached?.overrides)) return cached;
  } catch (_err) {
    // storage unavailable or broken
  }
  return null;
}

export function writeCmsCache({ posts, overrides }) {
  try {
    window.localStorage.setItem(CMS_CACHE_KEY, JSON.stringify({ posts, overrides }));
  } catch (_err) {
    // storage unavailable or full
  }
}

// Older posts call the club by its Instagram name; in a sentence it is "Wrestling Gym".
const clubName = (text) => String(text || "").replace(/(^|[^@\w./])wrestling_gym\b/gi, "$1Wrestling Gym");

export function localizePost(post, lang) {
  const tr = post?.translations?.[lang] || {};
  const pick = (key) => (typeof tr[key] === "string" && tr[key].trim() ? tr[key].trim() : post[key]);
  return {
    ...post,
    title: clubName(pick("title")),
    category: pick("category"),
    badge_text: pick("badge_text"),
    description: clubName(pick("description")),
  };
}

export const SECTION_IDS = ["schedule", "news", "video", "gallery", "club", "sponsors", "booking"];

export function getLayout(overrides = []) {
  const row = Array.isArray(overrides)
    ? overrides.find((r) => r.content_key === "layout" && r.lang === "all")
    : null;
  const saved = Array.isArray(row?.value_json?.order) ? row.value_json.order : [];
  const order = saved.filter((id) => SECTION_IDS.includes(id));
  // A page that is newer than the saved order gets its usual place, after the page before it.
  SECTION_IDS.forEach((id, index) => {
    if (order.includes(id)) return;
    order.splice(index === 0 ? 0 : order.indexOf(SECTION_IDS[index - 1]) + 1, 0, id);
  });
  const hidden = Array.isArray(row?.value_json?.hidden)
    ? row.value_json.hidden.filter((id) => SECTION_IDS.includes(id))
    : [];
  return { order, hidden };
}
