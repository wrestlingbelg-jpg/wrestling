import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

// Every menu item is a page with its own address. vercel.json sends all
// addresses to index.html, so a refresh or a shared link opens the right page.
export const PATHS = {
  home: "/",
  news: "/nieuws",
  video: "/video",
  gallery: "/fotos",
  schedule: "/rooster",
  club: "/club",
  sponsors: "/sponsors",
  booking: "/locatie",
  trial: "/proefles",
  clubs: "/worstelclubs-belgie",
  kids: "/worstelen-kinderen",
};
export const albumPath = (id) => `${PATHS.gallery}/${encodeURIComponent(id)}`;
export const postPath = (id) => `${PATHS.news}/${encodeURIComponent(id)}`;

// Links from before the site had pages (they may be shared somewhere).
const OLD_HASHES = {
  "#news": PATHS.news,
  "#schedule": PATHS.schedule,
  "#club": PATHS.club,
  "#locatie": PATHS.booking,
  "#proefles": PATHS.trial,
};
function upgradeOldLink() {
  const { hash, search } = window.location;
  const post = hash.match(/^#\/news\/(.+)$/);
  const target = post ? `${PATHS.news}/${post[1]}` : OLD_HASHES[hash];
  if (target) window.history.replaceState(window.history.state, "", target + search);
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch (_err) {
    return value;
  }
}

function parseLocation() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const post = path.match(/^\/nieuws\/([^/]+)$/);
  if (post) return { type: "post", id: safeDecode(post[1]), path };
  const album = path.match(/^\/fotos\/([^/]+)$/);
  if (album) return { type: "album", id: safeDecode(album[1]), path };
  const type = Object.keys(PATHS).find((key) => PATHS[key] === path);
  return { type: type || "home", path: type ? path : "/" };
}

export function useRouter(onNavigate) {
  const [route, setRoute] = useState(() => {
    upgradeOldLink();
    return parseLocation();
  });
  const scrollPositions = useRef(new Map());
  const currentKey = useRef(window.history.state?.key || "first");
  const nextScroll = useRef(null);
  const callback = useRef(onNavigate);
  callback.current = onNavigate;

  const show = useCallback((key, scroll) => {
    currentKey.current = key;
    nextScroll.current = scroll;
    setRoute(parseLocation());
    callback.current?.();
  }, []);

  const navigate = useCallback(
    (path) => {
      scrollPositions.current.set(currentKey.current, window.scrollY);
      const key = String(Date.now());
      window.history.pushState({ key }, "", path + window.location.search);
      show(key, 0);
    },
    [show]
  );

  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const onPop = () => {
      scrollPositions.current.set(currentKey.current, window.scrollY);
      upgradeOldLink();
      const key = window.history.state?.key || "first";
      show(key, scrollPositions.current.get(key) || 0);
    };
    // Ordinary links stay ordinary <a href="/club">: opening them in a new tab still works.
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      const href = link?.getAttribute("href") || "";
      if (!href.startsWith("/") || href.startsWith("//") || link.target || link.dataset.reload !== undefined) return;
      event.preventDefault();
      navigate(href);
    };
    window.addEventListener("popstate", onPop);
    document.addEventListener("click", onClick);
    return () => {
      window.history.scrollRestoration = previous;
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("click", onClick);
    };
  }, [navigate, show]);

  useLayoutEffect(() => {
    if (nextScroll.current === null) return;
    window.scrollTo({ top: nextScroll.current, behavior: "instant" });
    nextScroll.current = null;
    // Keyboard and screen reader users continue from the top of the new page.
    document.querySelector("main")?.focus({ preventScroll: true });
  }, [route]);

  return { route, navigate };
}
