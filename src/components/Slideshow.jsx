import React, { useEffect, useRef, useState } from "react";

const SLIDE_MS = 3600;

// Photos that take turns. Only while they are on the screen, and not by themselves for people
// who asked their device for less motion. Every next photo is loaded just before its turn.
function useSlides(urls, delay) {
  const box = useRef(null);
  const jump = useRef(null);
  const [turn, setTurn] = useState({ now: 0, before: null });
  const id = urls.join("\n");
  useEffect(() => {
    const list = id.split("\n");
    setTurn({ now: 0, before: null });
    if (list.length < 2) return undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer = 0;
    let gone = false;
    let visible = false;
    let now = 0;
    let asked = 0;
    const plan = (wait) => {
      clearTimeout(timer);
      if (visible && !document.hidden && !still) timer = setTimeout(() => show((now + 1) % list.length), wait);
    };
    const show = async (next, byHand) => {
      clearTimeout(timer);
      asked += 1;
      const mine = asked;
      const img = new Image();
      img.src = list[next];
      const ok = await img.decode().then(() => true, () => false);
      if (gone || mine !== asked) return;
      if (!byHand && (!visible || document.hidden)) return;
      if (next !== now) setTurn({ now: next, before: now });
      now = next;
      plan(ok ? SLIDE_MS * (byHand ? 2 : 1) : 0);
    };
    jump.current = (next) => show(next, true);
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      plan(SLIDE_MS - 1000 + delay);
    }, { threshold: 0.35 });
    const onHide = () => plan(SLIDE_MS);
    watcher.observe(box.current);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      gone = true;
      clearTimeout(timer);
      watcher.disconnect();
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [id, delay]);
  const now = Math.min(turn.now, urls.length - 1);
  const shown = turn.before === null || turn.before >= urls.length ? [now] : [turn.before, now];
  // Only the photo that comes in fades; the one below it stays as it is.
  const look = (i) => (shown.length > 1 && i === now ? "" : "is-first");
  return { box, shown, now, look, jump };
}

// On a card: the photos fill the frame.
export function Slideshow({ urls, delay = 0 }) {
  const { box, shown, look } = useSlides(urls, delay);
  return (
    <span ref={box} className="d-post-media d-slides">
      {shown.map((i) => <img key={i} src={urls[i]} alt="" className={look(i)} />)}
    </span>
  );
}

const PHOTO = { nl: "Foto", en: "Photo", ru: "Фото" };

// On the page of a post: whole photos, nothing is cut off, with dots to choose one.
export function PostCover({ urls, title, lang }) {
  const { box, shown, now, look, jump } = useSlides(urls, 0);
  return (
    <figure className="post-cover" ref={box}>
      {shown.map((i) => (
        <span key={i} className={`post-cover-slide ${look(i)}`}>
          <img src={urls[i]} alt="" className="post-cover-bg" aria-hidden="true" />
          <img src={urls[i]} alt={i === now ? title : ""} className="post-cover-img" />
        </span>
      ))}
      {urls.length > 1 && (
        <figcaption className="post-cover-dots">
          {urls.map((url, i) => (
            <button key={url} type="button" aria-label={`${PHOTO[lang] || PHOTO.nl} ${i + 1}`} aria-current={i === now} onClick={() => jump.current?.(i)} />
          ))}
        </figcaption>
      )}
    </figure>
  );
}
