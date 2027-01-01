// Photo albums of the club, one for each tournament or event.
// Rows of site_content_overrides (content_key = "albums"):
//   { items: [{ id, title: { nl, en, ru }, date: "2026-12-27", base, cover, bytes, photos: [["key.webp", w, h], ...] }] }
// The files are in the site-media storage: base/key.webp (large) and base/key-s.webp (small, for the overview).
export const ALBUMS_KEY = "albums";
// The free storage has 1000 MB together for own clips, albums and the other photos of the site.
export const MAX_ALBUMS_MB = 400;

const KEY = /^[a-z0-9]+\.(webp|jpg)$/;

export const smallKey = (key) => key.replace(".", "-s.");
export const albumFolder = (id) => `albums/${id}`;
export const photoFiles = (id, key) => [`${albumFolder(id)}/${key}`, `${albumFolder(id)}/${smallKey(key)}`];
export const photoUrl = (album, key, small) => `${album.base}/${small ? smallKey(key) : key}`;
export const albumTitle = (album, lang) => album.title?.[lang] || album.title?.nl || album.title?.ru || album.title?.en || "";
export const albumCover = (album) => (album.photos.some(([key]) => key === album.cover) ? album.cover : album.photos[0]?.[0]);

// Photos that take turns on the card of an album: the cover first, then some from the whole album.
// Wide photos fit the card; upright ones are used only when there are too few wide ones.
export function albumSlides(album, max = 8) {
  const cover = albumCover(album);
  const others = album.photos.filter(([key]) => key !== cover);
  const wide = others.filter(([, width, height]) => width / height >= 1.2);
  const pool = wide.length >= 2 ? wide : others;
  const count = Math.min(max - 1, pool.length);
  return [cover, ...Array.from({ length: count }, (_, i) => pool[Math.floor((i * pool.length) / count)][0])];
}

export function getAlbums(overrides = []) {
  const row = Array.isArray(overrides) ? overrides.find((r) => r.content_key === ALBUMS_KEY && r.lang === "all") : null;
  const items = Array.isArray(row?.value_json?.items) ? row.value_json.items : [];
  return items
    .filter((item) => item?.id && /^https?:\/\//i.test(item.base || "") && Array.isArray(item.photos))
    .map((item) => ({ ...item, photos: item.photos.filter((photo) => Array.isArray(photo) && KEY.test(photo[0]) && photo[1] > 0 && photo[2] > 0) }))
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
}

// "ChWL Hasselt" -> "chwl-hasselt-x7f3": the address of the album, it never changes afterwards.
export function newAlbumId(title) {
  const words = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
  return `${words || "album"}-${Math.random().toString(36).slice(2, 6).padEnd(4, "0")}`;
}

const TEXT = {
  nl: { count: (n) => `${n} ${n === 1 ? "foto" : "foto's"}`, all: "Alle foto's", back: "Alle albums", open: "Foto openen", next: "Volgende foto", prev: "Vorige foto", close: "Sluiten", missing: "Dit album bestaat niet meer.", loading: "Laden…" },
  en: { count: (n) => `${n} ${n === 1 ? "photo" : "photos"}`, all: "All photos", back: "All albums", open: "Open photo", next: "Next photo", prev: "Previous photo", close: "Close", missing: "This album no longer exists.", loading: "Loading…" },
  ru: { count: (n) => `${n} фото`, all: "Все фото", back: "Все альбомы", open: "Открыть фото", next: "Следующее фото", prev: "Предыдущее фото", close: "Закрыть", missing: "Этого альбома больше нет.", loading: "Загрузка…" },
};
export const albumText = (lang) => TEXT[lang] || TEXT.nl;
