// A news post can have several photos. The first one is image_url (the cover, also used when the
// post is shared); the others are kept in the same row, in translations.photos.
export const MAX_POST_PHOTOS = 10;

export function postPhotos(post) {
  const more = Array.isArray(post?.translations?.photos) ? post.translations.photos : [];
  const all = [post?.image_url, ...more].filter((url) => typeof url === "string" && url.trim());
  return [...new Set(all)].slice(0, MAX_POST_PHOTOS);
}

export const withPhotos = (translations, photos) =>
  photos.length > 1 ? { ...translations, photos: photos.slice(1) } : { ...translations };
