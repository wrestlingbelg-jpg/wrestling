import React, { useLayoutEffect, useRef, useState } from "react";
import { designText } from "./designs";

const TEAM = "/designs/team.webp";
const TEAM_SMALL = "/designs/team-900.webp";
const CHAMPIONS = "/designs/champions.webp";

// Texts in the editor are typed in capitals; the "champions" look uses sentence case.
function heading(text, design) {
  const value = String(text || "").trim();
  if (design !== "champions" || value !== value.toUpperCase()) return value;
  return value.charAt(0) + value.slice(1).toLowerCase();
}

// "Дети (Kinderen)": the part in brackets is shown small under the name.
function GroupName({ label }) {
  const match = String(label || "").match(/^(.+?)\s*\((.+)\)$/);
  if (!match) return <>{label}</>;
  return (
    <>
      {match[1]} <span className="d-alt">{match[2]}</span>
    </>
  );
}

// Headlines come from the admin, so their length is unknown: shrink until they fit.
function FitText({ text, lines, className }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const maxLines = () => (window.matchMedia("(max-width: 760px)").matches ? lines[0] : lines[1]);
    const fit = () => {
      el.style.fontSize = "";
      let size = parseFloat(getComputedStyle(el).fontSize);
      const min = Math.max(30, size * 0.35);
      while (size > min) {
        const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
        const tooLong = Math.round(el.offsetHeight / lineHeight) > maxLines();
        // slanted letters stick out a little, that is not an overflow
        if (!tooLong && el.scrollWidth <= el.clientWidth + size * 0.12) break;
        size *= 0.95;
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth;
        fit();
      }
    });
    observer.observe(el);
    // A web font changes the width of the text a moment after it has loaded.
    let timer;
    const onFonts = () => {
      requestAnimationFrame(fit);
      window.clearTimeout(timer);
      timer = window.setTimeout(fit, 250);
    };
    document.fonts?.addEventListener?.("loadingdone", onFonts);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      document.fonts?.removeEventListener?.("loadingdone", onFonts);
    };
  }, [text, lines]);
  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  );
}

const HERO_LINES = { cinema: [2, 2], poster: [2, 1], champions: [2, 2] };

function Hero({ design, lang, t, onPickGroup }) {
  const x = designText(lang);
  const champions = design === "champions";
  return (
    <section className="d-hero">
      <img
        className="d-hero-photo"
        src={champions ? CHAMPIONS : TEAM}
        srcSet={champions ? undefined : `${TEAM_SMALL} 900w, ${TEAM} 1747w`}
        sizes={champions ? undefined : "(max-width: 760px) 130vw, 100vw"}
        alt={champions ? x.photoChampions : x.photoTeam}
        fetchPriority="high"
      />
      <div className="d-hero-shade" aria-hidden="true" />
      <div className="d-hero-panel">
        <div className="d-wrap d-hero-in">
          <h1 className="d-hero-title">
            <FitText text={heading(t.hero.titleLine1, design)} lines={HERO_LINES[design]} className="d-hero-line1" />{" "}
            <span className="d-hero-line2">{heading(t.hero.titleLine2, design)}</span>
          </h1>
          <div className="d-hero-side">
            <p className="d-hero-lead">{t.hero.subtitle}</p>
            {champions && (
              <ul className="d-quick" aria-label={x.groupsLabel}>
                {t.scheduleSection.items.map((item, idx) => (
                  <li key={item.id || idx}>
                    <a href="#proefles" onClick={() => onPickGroup(item.groupKey)}>
                      <strong><GroupName label={item.groupLabel} /></strong>
                      <span>{item.days}</span>
                      <span className="d-quick-time">{item.time}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <div className="d-actions">
              <a href="#proefles" className="d-btn">{t.hero.primaryCta}</a>
              {!champions && <a href="#schedule" className="d-link">{t.nav.schedule}</a>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Schedule({ design, t, onPickGroup }) {
  return (
    <section id="schedule" className="d-sec d-schedule">
      <div className="d-wrap">
        <h2>{heading(t.scheduleSection.title, design)}</h2>
        <ul className="d-groups">
          {t.scheduleSection.items.map((item, idx) => (
            <li key={item.id || idx} className="d-group">
              <h3><GroupName label={item.groupLabel} /></h3>
              <div className="d-group-when">
                <strong>{item.days}</strong>
                <span>{item.time}</span>
              </div>
              <div className="d-group-about">
                {item.level && <span className="d-tag">{item.level}</span>}
                <p>{item.desc}</p>
              </div>
              <a
                href="#proefles"
                className="d-link"
                aria-label={`${t.scheduleSection.applyPrefix} ${item.groupLabel}`}
                onClick={() => onPickGroup(item.groupKey)}
              >
                {t.nav.cta}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function News({ design, lang, t, posts, loaded, formatDate, onOpen }) {
  const x = designText(lang);
  const [all, setAll] = useState(false);
  const shown = all ? posts : posts.slice(0, 5);
  if (posts.length === 0 && !loaded) return null;
  return (
    <section id="news" className="d-sec d-news">
      <div className="d-wrap">
        <h2>{heading(t.newsSection.title, design)}</h2>
        {posts.length === 0 ? (
          <p className="d-empty">{t.newsSection.empty}</p>
        ) : (
          <div className={`d-posts ${shown.length === 1 ? "is-single" : ""}`}>
            {shown.map((post) => (
              <a key={post.id} className="d-post" href={`#/news/${encodeURIComponent(post.id)}`} onClick={onOpen}>
                <span className="d-post-media">
                  {post.image_url && <img src={post.image_url} alt="" loading="lazy" />}
                </span>
                <span className="d-post-text">
                  <span className="d-post-meta">
                    <span>{post.category || t.appMessages.newsFallbackCategory}</span>
                    {post.created_at && <time dateTime={post.created_at}>{formatDate(post.created_at, lang)}</time>}
                  </span>
                  <h3>{post.title}</h3>
                </span>
              </a>
            ))}
          </div>
        )}
        {!all && posts.length > shown.length && (
          <button type="button" className="d-btn d-btn-line d-more" onClick={() => setAll(true)}>
            {x.showAll}
          </button>
        )}
      </div>
    </section>
  );
}

function Club({ design, lang, t }) {
  const x = designText(lang);
  const team = design === "champions";
  return (
    <section id="club" className="d-sec d-club">
      <div className="d-wrap d-club-in">
        <div className="d-club-photo">
          <img src={team ? TEAM_SMALL : CHAMPIONS} alt={team ? x.photoTeam : x.photoChampions} loading="lazy" />
        </div>
        <div className="d-club-text">
          <h2>{heading(t.clubSection.title, design)}</h2>
          <p className="d-lead">{t.clubSection.desc}</p>
          <ul>
            {(t.clubSection.features ?? []).map((feature, idx) => (
              <li key={idx}>
                <h3>{feature.title}</h3>
                <p>{feature.text ?? feature.desc}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Booking({ design, lang, t, signedIn, form, mapsUrl, instagramUrl }) {
  const x = designText(lang);
  return (
    <section id="proefles" className="d-sec d-booking">
      <div className="d-wrap">
        <div className="d-booking-in">
          <div className="d-booking-text">
            <h2>{heading(t.bookingSection.title, design)}</h2>
            {!signedIn && (
              <ol className="d-steps">
                {x.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            )}
            <h3>{x.bring}</h3>
            <p>{t.panel.subtitle}</p>
          </div>
          <div className="form-panel d-form">{form}</div>
        </div>
        <div className="d-visit" id="locatie">
          <a href={mapsUrl} target="_blank" rel="noreferrer">
            <span>{t.bookingSection.addressLabel}</span>
            <strong>{t.bookingSection.addressValue}</strong>
            <em>{t.appMessages.mapsLabel}</em>
          </a>
          <a href={instagramUrl} target="_blank" rel="noreferrer">
            <span>{t.bookingSection.instagramLabel}</span>
            <strong>@wrestling_gym</strong>
            <em>{t.appMessages.instagramOpen}</em>
          </a>
        </div>
      </div>
    </section>
  );
}

export default function HomeDesign(props) {
  const { layout } = props;
  const sections = { schedule: Schedule, news: News, club: Club, booking: Booking };
  return (
    <main id="top" className="d-main">
      <Hero {...props} />
      {layout.order
        .filter((id) => !layout.hidden.includes(id) && sections[id])
        .map((id) => {
          const Section = sections[id];
          return <Section key={id} {...props} />;
        })}
    </main>
  );
}
