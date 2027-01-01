import React, { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const TEXT = {
  nl: { pause: "Video pauzeren", play: "Video afspelen" },
  en: { pause: "Pause video", play: "Play video" },
  ru: { pause: "Остановить видео", play: "Включить видео" },
};

// The still picture is there at once; the clip fades in over it as soon as it can play.
// It waits for a tap when the visitor saves data or asked for less motion, and it rests
// while it is not on the screen.
export default function HeroVideo({ video, lang }) {
  const x = TEXT[lang] || TEXT.nl;
  const player = useRef(null);
  const [wanted, setWanted] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !navigator.connection?.saveData
  );
  const [shown, setShown] = useState(false);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const el = player.current;
    if (!el) return undefined;
    if (!wanted) {
      el.pause();
      return undefined;
    }
    let visible = true;
    const update = () => {
      if (!visible || document.hidden) return el.pause();
      // refused, for example by the battery saver of a phone: the picture and the button stay
      return el.play().catch((error) => error.name === "NotAllowedError" && setWanted(false));
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    watcher.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      watcher.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [wanted]);

  const label = wanted ? x.pause : x.play;
  return (
    <>
      <img className="d-hero-photo" src={video.cover} alt="" fetchPriority="high" />
      {!broken && (
        <>
          <video
            ref={player}
            className={`d-hero-photo d-hero-video ${shown ? "is-shown" : ""}`}
            src={video.file}
            preload="none"
            muted
            loop
            playsInline
            disablePictureInPicture
            aria-hidden="true"
            tabIndex={-1}
            onPlaying={() => setShown(true)}
            onError={() => setBroken(true)}
          />
          <button type="button" className="d-hero-pause" aria-label={label} title={label} onClick={() => setWanted((v) => !v)}>
            {wanted ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
          </button>
        </>
      )}
    </>
  );
}
