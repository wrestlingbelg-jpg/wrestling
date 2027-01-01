import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, X } from "lucide-react";
import { albumCover, albumSlides, albumText, albumTitle, photoUrl } from "../lib/albums";
import { albumPath, PATHS } from "../lib/router";

const SLIDE_MS = 3600;
const noon = (date) => `${date}T12:00:00`;

function AlbumMeta({ album, lang, formatDate }) {
  return (
    <span className="d-post-meta">
      <span>{albumText(lang).count(album.photos.length)}</span>
      {album.date && <time dateTime={album.date}>{formatDate(noon(album.date), lang)}</time>}
    </span>
  );
}

// The photos of the album take turns. Only while the card is on the screen, and not for people
// who asked their device for less motion. Every next photo is loaded just before its turn.
function Slideshow({ album, small, delay }) {
  const slides = useRef(null);
  slides.current ||= albumSlides(album);
  const box = useRef(null);
  const [turn, setTurn] = useState({ now: 0, before: null });
  useEffect(() => {
    const list = slides.current;
    if (list.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let timer = 0;
    let gone = false;
    let visible = false;
    let now = 0;
    const plan = (wait) => {
      clearTimeout(timer);
      if (visible && !document.hidden) timer = setTimeout(show, wait);
    };
    const show = async () => {
      const next = (now + 1) % list.length;
      const img = new Image();
      img.src = photoUrl(album, list[next], small);
      const ok = await img.decode().then(() => true, () => false);
      if (gone) return;
      if (!visible || document.hidden) return;
      setTurn({ now: next, before: now });
      now = next;
      plan(ok ? SLIDE_MS : 0);
    };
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
  }, [album, small, delay]);
  const shown = turn.before === null ? [turn.now] : [turn.before, turn.now];
  return (
    <span ref={box} className="d-post-media d-slides">
      {shown.map((i) => (
        <img key={slides.current[i]} src={photoUrl(album, slides.current[i], small)} alt="" className={turn.before === null ? "is-first" : ""} />
      ))}
    </span>
  );
}

export function AlbumLink({ album, lang, formatDate, className = "", slides = false, order = 0 }) {
  const small = !/is-(main|lead)/.test(className);
  return (
    <a className={`d-post ${className}`} href={albumPath(album.id)}>
      {slides ? (
        <Slideshow key={album.photos.length + (album.cover || "")} album={album} small={small} delay={(order % 3) * 1100} />
      ) : (
        <span className="d-post-media"><img src={photoUrl(album, albumCover(album), small)} alt="" loading="lazy" /></span>
      )}
      <span className="d-post-text">
        <AlbumMeta album={album} lang={lang} formatDate={formatDate} />
        <h3>{albumTitle(album, lang)}</h3>
      </span>
    </a>
  );
}

// One photo over the whole screen: arrows, swiping, and the back button of the phone closes it.
function Viewer({ album, lang, index, setIndex, onClose }) {
  const x = albumText(lang);
  const dialog = useRef(null);
  const touch = useRef(null);
  const count = album.photos.length;
  const [key, width, height] = album.photos[index];
  const go = useCallback((step) => setIndex((v) => (v + step + count) % count), [count, setIndex]);

  useLayoutEffect(() => {
    dialog.current.showModal();
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = before; };
  }, []);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);
  useEffect(() => {
    [1, -1].forEach((step) => { new Image().src = photoUrl(album, album.photos[(index + step + count) % count][0]); });
  }, [album, index, count]);

  return (
    <dialog
      ref={dialog}
      className="d-viewer"
      aria-label={albumTitle(album, lang)}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => !event.target.closest("img, button") && onClose()}
      onTouchStart={(event) => { touch.current = event.touches.length === 1 ? [event.touches[0].clientX, event.touches[0].clientY] : null; }}
      onTouchEnd={(event) => {
        if (!touch.current || count < 2 || (window.visualViewport?.scale || 1) > 1.05) return;
        const dx = event.changedTouches[0].clientX - touch.current[0];
        const dy = event.changedTouches[0].clientY - touch.current[1];
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
      }}
    >
      <div className="d-viewer-bar">
        <span aria-live="polite">{index + 1} / {count}</span>
        <button type="button" aria-label={x.close} onClick={onClose}><X size={26} aria-hidden="true" /></button>
      </div>
      <img
        key={key}
        src={photoUrl(album, key)}
        width={width}
        height={height}
        style={{ backgroundImage: `url("${photoUrl(album, key, true)}")` }}
        alt={`${albumTitle(album, lang)}, ${index + 1}`}
      />
      {count > 1 && (
        <>
          <button type="button" className="d-viewer-prev" aria-label={x.prev} onClick={() => go(-1)}><ChevronLeft size={34} aria-hidden="true" /></button>
          <button type="button" className="d-viewer-next" aria-label={x.next} onClick={() => go(1)}><ChevronRight size={34} aria-hidden="true" /></button>
        </>
      )}
    </dialog>
  );
}

export function AlbumPage({ album, lang, loaded, formatDate, children }) {
  const x = albumText(lang);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const list = useRef(null);
  const last = useRef(0);
  last.current = index;

  const show = (i) => {
    setIndex(i);
    setOpen(true);
    window.history.pushState({ ...window.history.state, key: window.history.state?.key || "first", photo: true }, "");
  };
  useEffect(() => {
    if (!open) return undefined;
    const onPop = () => {
      setOpen(false);
      setTimeout(() => list.current?.querySelectorAll("button")[last.current]?.focus({ preventScroll: true }), 0);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open]);

  return (
    <>
      <section className="d-page-body d-album">
        <div className="d-wrap">
          <a href={PATHS.gallery} className="d-link d-album-back"><ArrowLeft size={18} aria-hidden="true" />{x.back}</a>
          {!album ? (
            <p className="d-empty">{loaded ? x.missing : x.loading}</p>
          ) : (
            <>
              <header>
                <h1>{albumTitle(album, lang)}</h1>
                <AlbumMeta album={album} lang={lang} formatDate={formatDate} />
              </header>
              <ul ref={list} className="d-photos">
                {album.photos.map(([key, width, height], i) => (
                  <li key={key} style={{ "--ratio": Math.min(Math.max(width / height, 0.5), 2.4).toFixed(3) }}>
                    <button type="button" aria-label={`${x.open} ${i + 1}`} onClick={() => show(i)}>
                      <img src={photoUrl(album, key, true)} alt="" loading="lazy" width={width} height={height} />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
      {children}
      {open && album && <Viewer album={album} lang={lang} index={Math.min(index, album.photos.length - 1)} setIndex={setIndex} onClose={() => window.history.back()} />}
    </>
  );
}
