// Photos of the site that do not belong to a news post. The admin can replace each one;
// the choice is stored in site_content_overrides (content_key = "photos"):
//   { hero: { url, x, y }, ... }   x and y (0-100) = the point that must stay in view
export const PHOTOS_KEY = "photos";

const TEAM = "/designs/team.webp";
const CHAMPIONS = "/designs/champions.webp";
const BELT = "/designs/belt.webp";
const MEDAL = "/designs/medal.webp";

export const PHOTO_SLOTS = {
  hero: { src: TEAM, srcSet: `/designs/team-900.webp 900w, ${TEAM} 1747w` },
  homeClub: { src: CHAMPIONS },
  homeDetail: { src: BELT },
  cta: { src: MEDAL },
  headNews: { src: CHAMPIONS, position: "50% 12%" },
  headVideo: { src: TEAM, position: "50% 18%" },
  headGallery: { src: CHAMPIONS, position: "50% 12%" },
  headSchedule: { src: BELT },
  headClub: { src: BELT },
  clubTeam: { src: TEAM, srcSet: `/designs/team-900.webp 900w, ${TEAM} 1747w` },
  sponsorTeam: { src: TEAM, srcSet: `/designs/team-900.webp 900w, ${TEAM} 1747w`, position: "50% 20%" },
  headSponsors: { src: CHAMPIONS, position: "50% 12%" },
  headBooking: { src: TEAM, position: "50% 18%" },
  headTrial: { src: MEDAL },
  login: { src: CHAMPIONS, position: "50% 0" },
};

export function getPhotoSettings(overrides = []) {
  const row = Array.isArray(overrides)
    ? overrides.find((r) => r.content_key === PHOTOS_KEY && r.lang === "all")
    : null;
  const saved = row?.value_json && typeof row.value_json === "object" ? row.value_json : {};
  const out = {};
  Object.keys(PHOTO_SLOTS).forEach((slot) => {
    const value = saved[slot];
    if (!value || typeof value !== "object") return;
    const next = {};
    if (typeof value.url === "string" && /^https?:\/\//.test(value.url)) next.url = value.url;
    if (Number.isFinite(value.x) && Number.isFinite(value.y)) {
      next.x = value.x;
      next.y = value.y;
    }
    if (Object.keys(next).length) out[slot] = next;
  });
  return out;
}

// Attributes for <img>.
export function photoProps(settings, slot, sizes = "100vw") {
  const base = PHOTO_SLOTS[slot];
  const own = settings?.[slot];
  const props = { src: own?.url || base.src };
  if (!own?.url && base.srcSet) {
    props.srcSet = base.srcSet;
    props.sizes = sizes;
  }
  const position = own?.x !== undefined ? `${own.x}% ${own.y}%` : own?.url ? null : base.position;
  if (position) props.style = { objectPosition: position };
  return props;
}
