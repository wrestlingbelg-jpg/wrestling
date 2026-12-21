import React, { useLayoutEffect, useRef, useState } from "react";
import { PATHS, postPath } from "../lib/router";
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
                    <a href={PATHS.trial} onClick={() => onPickGroup(item.groupKey)}>
                      <strong><GroupName label={item.groupLabel} /></strong>
                      <span>{item.days}</span>
                      <span className="d-quick-time">{item.time}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <div className="d-actions">
              <a href={PATHS.trial} className="d-btn">{t.hero.primaryCta}</a>
              {!champions && <a href={PATHS.schedule} className="d-link">{t.nav.schedule}</a>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------- shared parts ----------
function PageHead({ design, title, lead, photo }) {
  return (
    <header className={`d-pagehead ${photo ? "has-photo" : ""}`}>
      {photo && <img src={TEAM} srcSet={`${TEAM_SMALL} 900w, ${TEAM} 1747w`} sizes="(max-width: 760px) 100vw, 60vw" alt="" />}
      <div className="d-wrap">
        <h1>{heading(title, design)}</h1>
        {lead && <p className="d-lead">{lead}</p>}
      </div>
    </header>
  );
}

function CallToAction({ design, lang, t }) {
  return (
    <section className="d-cta">
      <div className="d-wrap d-cta-in">
        <h2>{heading(designText(lang).ctaTitle, design)}</h2>
        <a href={PATHS.trial} className="d-btn">{t.hero.primaryCta}</a>
      </div>
    </section>
  );
}

function Groups({ t, onPickGroup, compact = false }) {
  return (
    <ul className={`d-groups ${compact ? "is-compact" : ""}`}>
      {t.scheduleSection.items.map((item, idx) => (
        <li key={item.id || idx} className="d-group">
          <h3><GroupName label={item.groupLabel} /></h3>
          <div className="d-group-when">
            <strong>{item.days}</strong>
            <span>{item.time}</span>
          </div>
          {!compact && (
            <div className="d-group-about">
              {item.level && <span className="d-tag">{item.level}</span>}
              <p>{item.desc}</p>
            </div>
          )}
          <a
            href={PATHS.trial}
            className="d-link"
            aria-label={`${t.scheduleSection.applyPrefix} ${item.groupLabel}`}
            onClick={() => onPickGroup(item.groupKey)}
          >
            {t.nav.cta}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Posts({ lang, t, posts, formatDate, className = "" }) {
  return (
    <div className={`d-posts ${posts.length === 1 ? "is-single" : ""} ${className}`}>
      {posts.map((post) => (
        <a key={post.id} className="d-post" href={postPath(post.id)}>
          <span className="d-post-media">{post.image_url && <img src={post.image_url} alt="" loading="lazy" />}</span>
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
  );
}

function ClubFeatures({ t }) {
  return (
    <ul>
      {(t.clubSection.features ?? []).map((feature, idx) => (
        <li key={idx}>
          <h3>{feature.title}</h3>
          <p>{feature.text ?? feature.desc}</p>
        </li>
      ))}
    </ul>
  );
}

// ---------- short blocks of the home page, each leads to its own page ----------
function HomeSchedule(props) {
  const { design, lang, t } = props;
  if (design === "champions") return null; // its hero already lists the groups
  return (
    <section className="d-sec d-schedule">
      <div className="d-wrap">
        <div className="d-sec-head">
          <h2>{heading(t.scheduleSection.title, design)}</h2>
          <a href={PATHS.schedule} className="d-link">{designText(lang).fullSchedule}</a>
        </div>
        <Groups {...props} compact />
      </div>
    </section>
  );
}

function HomeNews(props) {
  const { design, lang, posts } = props;
  if (posts.length === 0) return null;
  const x = designText(lang);
  return (
    <section className="d-sec d-news">
      <div className="d-wrap">
        <div className="d-sec-head">
          <h2>{heading(x.latest, design)}</h2>
          <a href={PATHS.news} className="d-link">{x.allNews}</a>
        </div>
        <Posts {...props} posts={posts.slice(0, 3)} />
      </div>
    </section>
  );
}

function HomeClub({ design, lang, t }) {
  const x = designText(lang);
  const team = design === "champions";
  return (
    <section className="d-sec d-club">
      <div className="d-wrap d-club-in">
        <div className="d-club-photo">
          <img src={team ? TEAM_SMALL : CHAMPIONS} alt={team ? x.photoTeam : x.photoChampions} loading="lazy" />
        </div>
        <div className="d-club-text">
          <h2>{heading(t.clubSection.title, design)}</h2>
          <p className="d-lead">{t.clubSection.desc}</p>
          <a href={PATHS.club} className="d-btn d-btn-line">{x.aboutClub}</a>
        </div>
      </div>
    </section>
  );
}

function Home(props) {
  const { layout } = props;
  const blocks = { schedule: HomeSchedule, news: HomeNews, club: HomeClub };
  return (
    <>
      <Hero {...props} />
      {layout.order
        .filter((id) => !layout.hidden.includes(id) && blocks[id])
        .map((id) => {
          const Block = blocks[id];
          return <Block key={id} {...props} />;
        })}
      <CallToAction {...props} />
    </>
  );
}

// ---------- pages of the menu ----------
function NewsPage(props) {
  const { t, posts, loaded } = props;
  return (
    <>
      <PageHead {...props} title={t.newsSection.title} lead={t.newsSection.desc} />
      <section className="d-page-body">
        <div className="d-wrap">
          {posts.length > 0 && <Posts {...props} posts={posts.slice(0, 1)} className="is-lead" />}
          {posts.length > 1 && <Posts {...props} posts={posts.slice(1)} className="is-grid" />}
          {posts.length === 0 && loaded && <p className="d-empty">{t.newsSection.empty}</p>}
        </div>
      </section>
      <CallToAction {...props} />
    </>
  );
}

function SchedulePage(props) {
  const { t, lang } = props;
  return (
    <>
      <PageHead {...props} title={t.scheduleSection.title} photo />
      <section className="d-page-body d-schedule">
        <div className="d-wrap">
          <Groups {...props} />
          <div className="d-note">
            <h2>{designText(lang).bring}</h2>
            <p>{t.panel.subtitle}</p>
          </div>
        </div>
      </section>
      <CallToAction {...props} />
    </>
  );
}

function ClubPage(props) {
  const { t, lang } = props;
  const x = designText(lang);
  return (
    <>
      <PageHead {...props} title={t.clubSection.title} lead={t.clubSection.desc} />
      <section className="d-page-body">
        <div className="d-wrap">
          <img className="d-wide-photo" src={TEAM} srcSet={`${TEAM_SMALL} 900w, ${TEAM} 1747w`} sizes="100vw" alt={x.photoTeam} />
          <div className="d-club-text d-club-list">
            <ClubFeatures t={t} />
          </div>
        </div>
      </section>
      <CallToAction {...props} />
    </>
  );
}

function LocationPage(props) {
  const { t, lang, mapsUrl, instagramUrl } = props;
  const x = designText(lang);
  const [map, setMap] = useState(false);
  const address = t.bookingSection.addressValue;
  return (
    <>
      <PageHead {...props} title={t.bookingSection.visitTitle} lead={t.bookingSection.visitDesc} />
      <section className="d-page-body">
        <div className="d-wrap d-location">
          <div className="d-location-text">
            <div>
              <h2>{t.bookingSection.addressLabel}</h2>
              <p className="d-address">{address}</p>
              <a href={mapsUrl} target="_blank" rel="noreferrer" className="d-btn">{x.route}</a>
            </div>
            <div>
              <h2>{x.hours}</h2>
              <ul className="d-hours">
                {t.scheduleSection.items.map((item, idx) => (
                  <li key={item.id || idx}>
                    <strong><GroupName label={item.groupLabel} /></strong>
                    <span>{item.days}<br />{item.time}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2>{t.bookingSection.instagramLabel}</h2>
              <a href={instagramUrl} target="_blank" rel="noreferrer" className="d-link">@wrestling_gym</a>
            </div>
          </div>
          <div className="d-map">
            {map ? (
              <iframe
                title={`${t.appMessages.mapsLabel}: ${address}`}
                src="https://www.google.com/maps?q=August+de+Boeckstraat+2+Sint-Niklaas&output=embed"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div className="d-map-ask">
                <button type="button" className="d-btn d-btn-line" onClick={() => setMap(true)}>{x.showMap}</button>
                <p>{x.mapNote}</p>
              </div>
            )}
          </div>
        </div>
      </section>
      <CallToAction {...props} />
    </>
  );
}

function TrialPage(props) {
  const { t, lang, signedIn, form } = props;
  const x = designText(lang);
  return (
    <>
      <PageHead {...props} title={t.bookingSection.title} lead={t.bookingSection.desc} />
      <section className="d-page-body d-booking">
        <div className="d-wrap d-booking-in">
          <div className="form-panel d-form">{form}</div>
          <div className="d-booking-text">
            {!signedIn && (
              <ol className="d-steps">
                {x.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            )}
            <h2>{x.bring}</h2>
            <p>{t.panel.subtitle}</p>
          </div>
        </div>
      </section>
    </>
  );
}

const PAGES = {
  home: Home,
  news: NewsPage,
  schedule: SchedulePage,
  club: ClubPage,
  booking: LocationPage,
  trial: TrialPage,
};

export default function HomeDesign(props) {
  const Page = PAGES[props.page] || Home;
  return (
    <main className="d-main" tabIndex={-1}>
      <Page {...props} />
    </main>
  );
}
