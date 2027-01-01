import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowUpRight, ChevronLeft, ChevronRight, Instagram, Play, X } from "lucide-react";
import { instagramEmbedUrl, instagramUrl, isOwn, isUpright, shortThumb, videoCovers, videoEmbedUrl, videoName, videoWatchUrl } from "../lib/siteVideos";
import { designText } from "./designs";

const ICON = { strokeWidth: 1.75, "aria-hidden": true };
const TEXT = {
  nl: { newest: "Nieuwste video", watch: "Bekijk de video", prev: "Vorige video", next: "Volgende video", follow: "Meer video's op Instagram", more: "Meer video's" },
  en: { newest: "Latest video", watch: "Watch the video", prev: "Previous video", next: "Next video", follow: "More videos on Instagram", more: "More videos" },
  ru: { newest: "Последнее видео", watch: "Смотреть видео", prev: "Предыдущее видео", next: "Следующее видео", follow: "Больше видео в Instagram", more: "Ещё видео" },
};
const textOf = (lang) => TEXT[lang] || TEXT.nl;

// Tries the sharpest picture first. YouTube answers with a small grey one when it has none.
function Cover({ video, eager }) {
  const own = isOwn(video) || video.ig;
  const [step, setStep] = useState(0);
  const list = own ? [video.cover] : video.short ? [shortThumb(video.id), ...videoCovers(video.id)] : videoCovers(video.id);
  const src = list[Math.min(step, list.length - 1)];
  const next = () => step < list.length - 1 && setStep(step + 1);
  if (!src) return null;
  return (
    <img
      key={src}
      src={src}
      alt=""
      loading={eager ? undefined : "lazy"}
      onError={next}
      onLoad={(event) => {
        const img = event.currentTarget;
        if (!own && (img.naturalWidth <= 120 || (video.short && step === 0 && !isUpright(img)))) next();
      }}
    />
  );
}

// ---------- the player over the whole screen ----------
const Theater = createContext(() => {});

function Player({ video, name, player }) {
  const title = name.full || "Video";
  if (isOwn(video)) return <video ref={player} src={video.file} poster={video.cover} aria-label={title} controls playsInline />;
  return (
    <iframe
      title={title}
      src={video.ig ? instagramEmbedUrl(video.ig) : videoEmbedUrl(video.id)}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
  );
}

// Nothing is loaded from YouTube or Instagram before a click: faster pages, no tracking before that.
export function VideoTheater({ videos, lang, children }) {
  const x = textOf(lang);
  const [at, setAt] = useState(null);
  const dialog = useRef(null);
  const player = useRef(null);
  const opener = useRef(null);
  const list = useRef(videos);
  list.current = videos;
  const open = at !== null && Boolean(videos[at]);

  // Phones start a video with sound only when it is asked for within the tap itself.
  const show = useCallback((index) => {
    flushSync(() => setAt(index));
    player.current?.play()?.catch(() => {}); // refused: the play button of the player is there
  }, []);
  const start = useCallback((video) => {
    opener.current = document.activeElement;
    show(list.current.findIndex((item) => item.id === video.id));
    // the back button of the phone closes the player
    window.history.pushState({ ...window.history.state, key: window.history.state?.key || "first", video: true }, "");
  }, [show]);
  const close = () => window.history.back();
  const go = (step) => show((at + step + videos.length) % videos.length);

  useLayoutEffect(() => {
    if (!open) return undefined;
    dialog.current.showModal();
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onPop = () => {
      setAt(null);
      setTimeout(() => opener.current?.focus({ preventScroll: true }), 0);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      document.documentElement.style.overflow = before;
      window.removeEventListener("popstate", onPop);
    };
  }, [open]);

  const video = open ? videos[at] : null;
  const name = video && videoName(video, lang);
  const link = video && !isOwn(video) ? (video.ig ? instagramUrl(video.ig) : videoWatchUrl(video.id)) : "";
  return (
    <Theater.Provider value={start}>
      {children}
      {open && (
        <dialog
          ref={dialog}
          className={`d-theater ${video.ig ? "is-insta" : video.short ? "is-upright" : ""}`}
          aria-label={name.full || "Video"}
          onCancel={(event) => { event.preventDefault(); close(); }}
          onKeyDown={(event) => {
            if (videos.length < 2 || event.target.tagName === "VIDEO") return;
            if (event.key === "ArrowRight") go(1);
            if (event.key === "ArrowLeft") go(-1);
          }}
          onClick={(event) => (event.target === event.currentTarget || event.target.classList.contains("d-theater-stage")) && close()}
        >
          <div className="d-theater-bar">
            <span aria-live="polite">{videos.length > 1 ? `${at + 1} / ${videos.length}` : ""}</span>
            <button type="button" aria-label={designText(lang).closeVideo} onClick={close}><X size={26} aria-hidden="true" /></button>
          </div>
          <div className="d-theater-stage">
            <div className="d-theater-screen"><Player key={video.id} video={video} name={name} player={player} /></div>
          </div>
          <div className="d-theater-foot">
            {videos.length > 1 && <button type="button" aria-label={x.prev} onClick={() => go(-1)}><ChevronLeft size={28} aria-hidden="true" /></button>}
            <p>
              <strong>{name.main}</strong>
              {name.sub && <span>{name.sub}</span>}
              {link && <a href={link} target="_blank" rel="noreferrer">{video.ig ? "Instagram" : "YouTube"}<ArrowUpRight size={16} aria-hidden="true" /></a>}
            </p>
            {videos.length > 1 && <button type="button" aria-label={x.next} onClick={() => go(1)}><ChevronRight size={28} aria-hidden="true" /></button>}
          </div>
        </dialog>
      )}
    </Theater.Provider>
  );
}

// ---------- cards ----------
// Keeps "Sint-Niklaas" on one line.
const Whole = ({ text }) => text.split(/(\S+-\S+)/).map((part, i) => (i % 2 ? <span key={i} className="d-nowrap">{part}</span> : part));

function Added({ video, lang, formatDate }) {
  return video.added ? <time dateTime={video.added}>{formatDate(video.added, lang)}</time> : null;
}

const PlayMark = () => <span className="d-play"><Play size={30} fill="currentColor" strokeWidth={0} aria-hidden="true" /></span>;

export function VideoCard({ lang, video, formatDate, className = "" }) {
  const start = useContext(Theater);
  const name = videoName(video, lang);
  return (
    <article className={`d-post d-video ${className}`}>
      <div className="d-post-media">
        <button type="button" aria-label={`${designText(lang).playVideo}: ${name.full}`} onClick={() => start(video)}>
          <Cover video={video} />
          <PlayMark />
        </button>
      </div>
      <div className="d-post-text">
        {video.added && <span className="d-post-meta"><Added video={video} lang={lang} formatDate={formatDate} /></span>}
        {name.main && <h3><Whole text={name.main} /></h3>}
        {name.sub && <p className="d-video-sub">{name.sub}</p>}
      </div>
    </article>
  );
}

// The newest video: a large picture with the title beside it.
export function VideoLead({ lang, video, formatDate }) {
  const start = useContext(Theater);
  const x = textOf(lang);
  const name = videoName(video, lang);
  return (
    <article className="d-post d-video is-lead">
      <div className="d-post-media">
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => start(video)}>
          <Cover video={video} eager />
          <PlayMark />
        </button>
      </div>
      <div className="d-post-text">
        <span className="d-post-meta"><span>{x.newest}</span><Added video={video} lang={lang} formatDate={formatDate} /></span>
        {name.main && <h3><Whole text={name.main} /></h3>}
        {name.sub && <p className="d-post-intro">{name.sub}</p>}
        <button type="button" className="d-btn" aria-label={`${x.watch}: ${name.full}`} onClick={() => start(video)}>
          <Play size={18} fill="currentColor" strokeWidth={0} aria-hidden="true" />{x.watch}
        </button>
      </div>
    </article>
  );
}

// On the home page: one video as a cinema picture with its title on it. All of it is the button.
export function VideoPoster({ lang, video, formatDate }) {
  const start = useContext(Theater);
  const x = textOf(lang);
  const name = videoName(video, lang);
  return (
    <button type="button" className="d-poster" aria-label={`${x.watch}: ${name.full}`} onClick={() => start(video)}>
      <Cover video={video} />
      <span className="d-poster-text">
        <PlayMark />
        <span>
          <span className="d-post-meta"><span>{x.newest}</span><Added video={video} lang={lang} formatDate={formatDate} /></span>
          {name.main && <strong><Whole text={name.main} /></strong>}
          {name.sub && <span className="d-poster-sub">{name.sub}</span>}
        </span>
      </span>
    </button>
  );
}

// Upright videos: a row of tall cards with the title on the picture; on a phone it is swiped sideways.
// With instagramUrl the free places at the end of the last row become a link to Instagram.
export function Shorts({ lang, videos, instagramUrl: profile }) {
  const start = useContext(Theater);
  if (videos.length === 0) return null;
  const free = (4 - (videos.length % 4)) % 4;
  return (
    <div className="d-shorts">
      <h3>{designText(lang).shortVideos}</h3>
      <ul>
        {videos.map((video) => {
          const name = videoName(video, lang);
          return (
            <li key={video.id}>
              <button type="button" className="d-short" aria-label={`${designText(lang).playVideo}: ${name.full}`} onClick={() => start(video)}>
                <Cover video={video} />
                <PlayMark />
                {video.ig && <span className="d-reel-mark"><Instagram size={22} {...ICON} /></span>}
                <span className="d-short-name"><strong>{name.main}</strong>{name.sub && <span>{name.sub}</span>}</span>
              </button>
            </li>
          );
        })}
        {profile && free > 0 && (
          <li className="d-short-more" style={{ "--free": free }}>
            <a href={profile} target="_blank" rel="noreferrer">
              <Instagram size={38} {...ICON} />
              <strong>{textOf(lang).follow}</strong>
              <span>@wrestling_gym<ArrowUpRight size={20} {...ICON} /></span>
            </a>
          </li>
        )}
      </ul>
    </div>
  );
}

export const moreVideos = (lang) => textOf(lang).more;
