import FeeInfo from "./FeeInfo";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock3,
  Footprints,
  GlassWater,
  Instagram,
  MapPin,
  Navigation,
  Phone,
  Shirt,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import { TRANSLATIONS } from "../translations";
import { KidsLink, KidsPage, kidsTitle } from "./Kids";
import { ClubsPage, clubsTitle } from "./Clubs";
import { PATHS, postPath } from "../lib/router";
import { designText } from "./designs";
import { phoneHref } from "../lib/contact";
import { photoProps } from "../lib/sitePhotos";
import { moreVideos, Shorts, VideoCard, VideoLead, VideoPoster, VideoTheater } from "./Videos";
import { HomeSponsors, SponsorsPage } from "./Sponsors";
import HeroVideo from "./HeroVideo";
import { AlbumLink, AlbumPage } from "./Albums";
import { Slideshow } from "../components/Slideshow";
import { postPhotos } from "../lib/postPhotos";
import { postBlocks, postIntro } from "../lib/postText";
import { headline, MedalTally, PostPage } from "./PostPage";
import { albumText } from "../lib/albums";
import { dayNames, parseDays, shortSchedule } from "./schedule";

// One icon style for the whole site.
const ICON = { strokeWidth: 1.75, "aria-hidden": true };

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

// Keeps "Sint-Niklaas" on one line.
function Place({ text }) {
  return String(text || "")
    .split(/(\S+-\S+)/)
    .map((part, idx) => (idx % 2 ? <span key={idx} className="d-nowrap">{part}</span> : part));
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

const HERO_LINES = { cinema: [2, 2], poster: [2, 1] };

function Hero({ design, lang, t, photos, heroVideo }) {
  const x = designText(lang);
  return (
    <section className={`d-hero ${heroVideo ? `has-video ${heroVideo.look === "band" && design === "poster" ? "" : "is-dark"}` : ""}`}>
      {heroVideo ? (
        <>
          <HeroVideo key={heroVideo.file} video={heroVideo} lang={lang} />
          {/* the darkness chosen by the admin */}
          <div className="d-hero-dim" style={{ opacity: heroVideo.dim / 100 }} aria-hidden="true" />
        </>
      ) : (
        <img
          className="d-hero-photo"
          {...photoProps(photos, "hero", "(max-width: 760px) 130vw, 100vw")}
          alt={photos.hero?.url ? "Wrestling Gym" : x.photoTeam}
          fetchPriority="high"
        />
      )}
      <div className="d-hero-shade" aria-hidden="true" />
      <div className="d-hero-panel">
        <div className="d-wrap d-hero-in">
          <h1 className="d-hero-title">
            <FitText text={t.hero.titleLine1} lines={HERO_LINES[design]} className="d-hero-line1" />{" "}
            <span className="d-hero-line2">{t.hero.titleLine2}</span>
          </h1>
          <div className="d-hero-side">
            <p className="d-hero-lead">{t.hero.subtitle}</p>
            <div className="d-actions">
              <a href={PATHS.trial} className="d-btn">{t.hero.primaryCta}<ArrowRight size={20} {...ICON} /></a>
              <a href={PATHS.schedule} className="d-link">{t.nav.schedule}<ArrowRight size={18} {...ICON} /></a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------- shared parts ----------
// A photo is uncovered once, when it scrolls into view.
function Photo({ className = "", ...img }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!("IntersectionObserver" in window)) {
      setSeen(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <span ref={ref} className={`d-photo ${seen ? "is-seen" : ""} ${className}`}>
      <img {...img} />
    </span>
  );
}

function PageHead({ title, lead, photos, slot }) {
  return (
    <header className="d-pagehead">
      <img {...photoProps(photos, slot)} alt="" />
      <div className="d-wrap">
        <h1>{String(title || "").replace(/ & /g, " &\u00a0")}</h1>
        {lead && <p className="d-lead">{lead}</p>}
      </div>
    </header>
  );
}

function CallToAction({ lang, t, photos }) {
  return (
    <section className="d-cta">
      <img {...photoProps(photos, "cta")} alt="" loading="lazy" />
      <div className="d-wrap d-cta-in">
        <h2>{t.ctaTitle || designText(lang).ctaTitle}</h2>
        <a href={PATHS.trial} className="d-btn">{t.hero.primaryCta}<ArrowRight size={20} {...ICON} /></a>
      </div>
    </section>
  );
}

// The week as five (or more) boxes; training days are filled.
function WeekDays({ lang, days }) {
  const active = parseDays(days);
  if (!active) return null;
  const last = active[6] ? 7 : active[5] ? 6 : 5;
  const names = dayNames(lang, "short");
  return (
    <span className="d-week" aria-hidden="true">
      {names.slice(0, last).map((name, idx) => (
        <span key={name} className={active[idx] ? "is-on" : ""}>{name}</span>
      ))}
    </span>
  );
}

function GroupRows({ lang, t, onPickGroup }) {
  return (
    <ul className="d-rows">
      {t.scheduleSection.items.map((item, idx) => (
        <li key={item.id || idx}>
          <a
            href={PATHS.trial}
            aria-label={`${item.groupLabel}, ${item.days}, ${item.time}. ${t.nav.cta}`}
            onClick={() => onPickGroup(item.groupKey)}
          >
            <h3><GroupName label={item.groupLabel} /></h3>
            <span className="d-rows-days">
              <WeekDays lang={lang} days={item.days} />
              <span className="d-rows-text">{item.days}</span>
            </span>
            <span className="d-rows-time"><Clock3 size={20} {...ICON} />{item.time}</span>
            <span className="d-go"><ArrowRight size={24} {...ICON} /></span>
          </a>
        </li>
      ))}
    </ul>
  );
}

// Rows are groups, columns are days. Shown only when every text could be read.
function WeekTable({ lang, t }) {
  const items = t.scheduleSection.items;
  const parsed = items.map((item) => parseDays(item.days));
  if (parsed.length === 0 || parsed.some((days) => !days)) return null;
  const last = parsed.some((d) => d[6]) ? 7 : parsed.some((d) => d[5]) ? 6 : 5;
  const names = dayNames(lang, "long").slice(0, last);
  return (
    <div className="d-table-box">
      <table className="d-table">
        <thead>
          <tr>
            <td />
            {names.map((name) => <th key={name} scope="col">{name}</th>)}
          </tr>
        </thead>
        <tbody>
          {items.map((item, row) => (
            <tr key={item.id || row}>
              <th scope="row"><GroupName label={item.groupLabel} /></th>
              {names.map((name, day) => (
                <td key={name}>{parsed[row][day] ? <span className="is-on">{item.time}</span> : <span aria-hidden="true" />}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GroupCards({ lang, t, onPickGroup }) {
  return (
    <ul className="d-cards">
      {t.scheduleSection.items.map((item, idx) => (
        <li key={item.id || idx}>
          {item.level && <span className="d-tag">{item.level}</span>}
          <h2><GroupName label={item.groupLabel} /></h2>
          <p>{item.desc}</p>
          <dl>
            <div><dt><Calendar size={20} {...ICON} /></dt><dd>{item.days}</dd></div>
            <div><dt><Clock3 size={20} {...ICON} /></dt><dd>{item.time}</dd></div>
          </dl>
          <a
            href={PATHS.trial}
            className="d-btn d-btn-line"
            aria-label={`${t.scheduleSection.applyPrefix} ${item.groupLabel}`}
            onClick={() => onPickGroup(item.groupKey)}
          >
            {t.nav.cta}<ArrowRight size={20} {...ICON} />
          </a>
        </li>
      ))}
    </ul>
  );
}

function Bring({ lang, t }) {
  const x = designText(lang);
  const text = t.panel.subtitle;
  // The icons say the same as the standard text; a text written by the admin wins.
  const standard = Object.values(TRANSLATIONS).some((pack) => pack.panel.subtitle === text);
  const icons = [Shirt, Footprints, GlassWater];
  return (
    <div className="d-bring">
      <h2>{x.bring}</h2>
      {standard ? (
        <ul>
          {x.bringItems.map((label, idx) => {
            const Icon = icons[idx];
            return <li key={label}><Icon size={34} {...ICON} strokeWidth={1.5} /><span>{label}</span></li>;
          })}
        </ul>
      ) : (
        <p>{text}</p>
      )}
    </div>
  );
}

function PostLink({ lang, t, post, formatDate, className = "", order = 0 }) {
  const photos = postPhotos(post);
  const intro = ["is-lead", "is-story"].includes(className) ? postIntro(post.description) : "";
  return (
    <a className={`d-post ${className}`} href={postPath(post.id)}>
      {photos.length > 1 ? (
        <Slideshow urls={photos} delay={(order % 3) * 1100} />
      ) : (
        <span className="d-post-media">{photos[0] && <img src={photos[0]} alt="" loading="lazy" />}</span>
      )}
      <span className="d-post-text">
        <span className="d-post-meta">
          <span>{post.category || t.appMessages.newsFallbackCategory}</span>
          {post.created_at && <time dateTime={post.created_at}>{formatDate(post.created_at, lang)}</time>}
        </span>
        <h3>{headline(post.title)}</h3>
        {intro && <p className="d-post-intro">{intro}</p>}
        <span className="d-post-more">{t.appMessages.readMore}<ArrowRight size={18} {...ICON} /></span>
      </span>
    </a>
  );
}

function SectionHead({ title, href, link }) {
  return (
    <div className="d-sec-head">
      <h2>{title}</h2>
      <a href={href} className="d-link">{link}<ArrowRight size={18} {...ICON} /></a>
    </div>
  );
}

// ---------- home page ----------
function Facts({ lang, t }) {
  const x = designText(lang);
  const items = t.scheduleSection.items;
  const times = [...new Set(items.map((item) => item.time).filter(Boolean))];
  const names = items.map((item) => String(item.groupLabel || "").replace(/\s*\(.+\)$/, "")).filter(Boolean);
  return (
    <div className="d-facts">
      <ul className="d-wrap">
        <li><MapPin size={26} {...ICON} /><span><strong>{t.bookingSection.addressLabel}</strong><Place text={t.footer.clubText} /></span></li>
        <li><Clock3 size={26} {...ICON} /><span><strong>{x.hours}</strong>{times.join(", ")}</span></li>
        <li><Users size={26} {...ICON} /><span><strong>{x.groupsLabel}</strong>{names.join(", ")}</span></li>
      </ul>
    </div>
  );
}

function HomeSchedule(props) {
  const { design, lang, t } = props;
  return (
    <section className="d-sec d-schedule">
      <div className="d-wrap">
        <SectionHead title={t.scheduleSection.title} href={PATHS.schedule} link={designText(lang).fullSchedule} />
        <GroupRows {...props} />
        <KidsLink lang={lang} />
      </div>
    </section>
  );
}

// News, video and photos show only their newest item here; the button opens the page with all of them.
// On a phone that button stands below the item instead of beside the title.
function NewestOnly({ className, title, href, link, wide, children }) {
  const all = (place) => <a href={href} className={`d-btn d-btn-line ${place}`}>{link}<ArrowRight size={20} {...ICON} /></a>;
  return (
    <section className={`d-sec d-newest ${className}`}>
      <div className="d-wrap d-sec-head"><h2>{title}</h2>{all("is-beside")}</div>
      {wide ? children : <div className="d-wrap">{children}</div>}
      <div className="d-wrap is-below">{all("")}</div>
    </section>
  );
}

function HomeNews(props) {
  const { lang, posts } = props;
  if (posts.length === 0) return null;
  const x = designText(lang);
  return (
    <NewestOnly className="d-news" title={x.latest} href={PATHS.news} link={x.allNews} wide>
      <NewsLead {...props} post={posts[0]} Title="h3" />
    </NewestOnly>
  );
}

function HomeVideo(props) {
  const { lang, t, videos, formatDate } = props;
  if (videos.length === 0) return null;
  const wide = videos.filter((video) => !video.short);
  const shorts = videos.filter((video) => video.short);
  return (
    <NewestOnly className="d-videos" title={t.videoSection.title} href={PATHS.video} link={designText(lang).allVideos}>
      {/* the arrows of the player lead to all other videos */}
      <VideoTheater videos={[...wide, ...shorts]} lang={lang}>
        {wide.length > 0 ? <VideoPoster lang={lang} video={wide[0]} formatDate={formatDate} /> : <Shorts lang={lang} videos={shorts.slice(0, 4)} />}
      </VideoTheater>
    </NewestOnly>
  );
}

function HomeClub({ lang, t, photos }) {
  const x = designText(lang);
  return (
    <section className="d-sec d-club">
      <div className="d-wrap d-club-in">
        <div className="d-duo">
          <Photo {...photoProps(photos, "homeClub")} alt={photos.homeClub?.url ? "Wrestling Gym" : x.photoChampions} loading="lazy" />
          <Photo className="is-detail" {...photoProps(photos, "homeDetail")} alt="" loading="lazy" />
        </div>
        <div className="d-club-text">
          <h2>{t.clubSection.title}</h2>
          <p className="d-lead">{t.clubSection.desc}</p>
          <a href={PATHS.club} className="d-btn d-btn-line">{x.aboutClub}<ArrowRight size={20} {...ICON} /></a>
        </div>
      </div>
    </section>
  );
}

function HomeGallery(props) {
  const { t, lang, albums } = props;
  const newest = albums.find((album) => album.photos.length);
  if (!newest) return null;
  return (
    <NewestOnly className="d-gallery" title={t.gallerySection.title} href={PATHS.gallery} link={albumText(lang).all}>
      <AlbumLink {...props} album={newest} className="is-lead" slides />
    </NewestOnly>
  );
}

function Home(props) {
  const { layout } = props;
  const blocks = { schedule: HomeSchedule, news: HomeNews, video: HomeVideo, gallery: HomeGallery, club: HomeClub, sponsors: HomeSponsors };
  return (
    <>
      <Hero {...props} />
      <Facts {...props} />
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
// The newest post: a photo up to the edge of the screen, the score and the first words beside it.
function NewsLead({ lang, t, post, formatDate, Title = "h2" }) {
  const photos = postPhotos(post);
  const blocks = postBlocks(post.description);
  return (
    <a className={`d-top ${photos.length ? "" : "is-plain"}`} href={postPath(post.id)}>
      {photos.length > 0 && <Slideshow urls={photos} />}
      <span className="d-top-text">
        <span className="d-post-meta">
          <span>{post.category || t.appMessages.newsFallbackCategory}</span>
          {post.created_at && <time dateTime={post.created_at}>{formatDate(post.created_at, lang)}</time>}
        </span>
        <Title>{headline(post.title)}</Title>
        <MedalTally blocks={blocks} lang={lang} />
        <p className="d-post-intro">{postIntro(post.description)}</p>
        <span className="d-btn">{t.appMessages.readMore}<ArrowRight size={20} {...ICON} /></span>
      </span>
    </a>
  );
}

function NewsPage(props) {
  const { t, posts, loaded } = props;
  return (
    <>
      <PageHead {...props} title={t.newsSection.title} lead={t.newsSection.desc} slot="headNews" />
      <section className="d-page-body d-news">
        {posts.length > 0 && <NewsLead {...props} post={posts[0]} />}
        <div className="d-wrap">
          {posts.length === 0 && loaded && <p className="d-empty">{t.newsSection.empty}</p>}
          {posts.length > 1 && (
            <div className="d-grid">
              {posts.slice(1).map((post, idx) => <PostLink key={post.id} {...props} post={post} order={idx + 1} className="is-story" />)}
            </div>
          )}
        </div>
      </section>
      <CallToAction {...props} />
    </>
  );
}

function VideoPage(props) {
  const { t, lang, videos, loaded, instagramUrl, formatDate } = props;
  const wide = videos.filter((video) => !video.short);
  const shorts = videos.filter((video) => video.short);
  return (
    <>
      <PageHead {...props} title={t.videoSection.title} lead={t.videoSection.desc} slot="headVideo" />
      <section className="d-page-body">
        <div className="d-wrap">
          {videos.length === 0 && loaded && (
            <div className="d-soon">
              <p>{t.videoSection.empty}</p>
              <a href={instagramUrl} target="_blank" rel="noreferrer" className="d-btn d-btn-line">
                <Instagram size={20} {...ICON} />@wrestling_gym
              </a>
            </div>
          )}
          <VideoTheater videos={[...wide, ...shorts]} lang={lang}>
            {wide.length > 0 && <VideoLead lang={lang} video={wide[0]} formatDate={formatDate} />}
            {wide.length > 1 && (
              <div className="d-more-videos">
                <h3>{moreVideos(lang)}</h3>
                <div className="d-grid">
                  {wide.slice(1).map((video) => <VideoCard key={video.id} lang={lang} video={video} formatDate={formatDate} />)}
                </div>
              </div>
            )}
            <Shorts lang={lang} videos={shorts} instagramUrl={instagramUrl} />
          </VideoTheater>
        </div>
      </section>
      <CallToAction {...props} />
    </>
  );
}

function GalleryPage(props) {
  const { t, albums, loaded, instagramUrl } = props;
  const shown = albums.filter((album) => album.photos.length);
  return (
    <>
      <PageHead {...props} title={t.gallerySection.title} lead={t.gallerySection.desc} slot="headGallery" />
      <section className="d-page-body">
        <div className="d-wrap">
          {shown.length === 0 && loaded && (
            <div className="d-soon">
              <p>{t.gallerySection.empty}</p>
              <a href={instagramUrl} target="_blank" rel="noreferrer" className="d-btn d-btn-line">
                <Instagram size={20} {...ICON} />@wrestling_gym
              </a>
            </div>
          )}
          {shown.length > 0 && <AlbumLink {...props} album={shown[0]} className="is-lead" slides />}
          {shown.length > 1 && (
            <div className="d-grid">
              {shown.slice(1).map((album, idx) => <AlbumLink key={album.id} {...props} album={album} slides order={idx + 1} />)}
            </div>
          )}
        </div>
      </section>
      <CallToAction {...props} />
    </>
  );
}

function SchedulePage(props) {
  const { t } = props;
  return (
    <>
      <PageHead {...props} title={t.scheduleSection.title} slot="headSchedule" />
      <section className="d-page-body d-schedule">
        <div className="d-wrap">
          <WeekTable {...props} />
          <GroupCards {...props} />
          <KidsLink lang={props.lang} />
          <Bring {...props} />
        </div>
      </section>
      <CallToAction {...props} />
    </>
  );
}

const FEATURE_ICONS = [ShieldCheck, Trophy, Users];
function ClubPage(props) {
  const { t, lang, photos } = props;
  const x = designText(lang);
  return (
    <>
      <PageHead {...props} title={t.clubSection.title} lead={t.clubSection.desc} slot="headClub" />
      <section className="d-page-body">
        <div className="d-wrap">
          <Photo className="d-wide" {...photoProps(photos, "clubTeam")} alt={photos.clubTeam?.url ? "Wrestling Gym" : x.photoTeam} />
          <ul className="d-features">
            {(t.clubSection.features ?? []).map((feature, idx) => {
              const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length];
              return (
                <li key={idx}>
                  <Icon size={36} {...ICON} strokeWidth={1.5} />
                  <h2>{feature.title}</h2>
                  <p>{feature.text ?? feature.desc}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
      <CallToAction {...props} />
    </>
  );
}

function LocationPage(props) {
  const { t, lang, mapsUrl, instagramUrl, phone } = props;
  const x = designText(lang);
  const [map, setMap] = useState(false);
  const address = t.bookingSection.addressValue;
  return (
    <>
      <PageHead {...props} title={t.bookingSection.visitTitle} lead={t.bookingSection.visitDesc} slot="headBooking" />
      <section className="d-page-body">
        <div className="d-wrap d-location">
          <div className="d-map">
            {map ? (
              <iframe
                title={`${t.appMessages.mapsLabel}: ${address}`}
                src="https://www.google.com/maps?q=Wrestling+Gym+Sint-Niklaas%2C+Parklaan+90%2C+9100+Sint-Niklaas&output=embed"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div className="d-map-ask">
                <MapPin size={52} {...ICON} strokeWidth={1.4} />
                <strong><Place text={address} /></strong>
                <button type="button" className="d-btn d-btn-line" onClick={() => setMap(true)}>{x.showMap}</button>
                <small>{x.mapNote}</small>
              </div>
            )}
          </div>
          <div className="d-contact">
            <div>
              <h2><MapPin size={24} {...ICON} />{t.bookingSection.addressLabel}</h2>
              <p><Place text={address} /></p>
              <p className="d-gps">{x.gps}</p>
              <a href={mapsUrl} target="_blank" rel="noreferrer" className="d-btn">{x.route}<Navigation size={19} {...ICON} /></a>
            </div>
            {phone && (
              <div>
                <h2><Phone size={24} {...ICON} />{x.phone}</h2>
                <p><a href={phoneHref(phone)} className="d-link d-nowrap">{phone}</a></p>
              </div>
            )}
            <div>
              <h2><Clock3 size={24} {...ICON} />{x.hours}</h2>
              <ul>
                {t.scheduleSection.items.map((item, idx) => (
                  <li key={item.id || idx}>
                    <strong><GroupName label={item.groupLabel} /></strong>
                    <span>{item.days}<br />{item.time}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2><Instagram size={24} {...ICON} />{t.bookingSection.instagramLabel}</h2>
              <a href={instagramUrl} target="_blank" rel="noreferrer" className="d-link">@wrestling_gym<ArrowUpRight size={18} {...ICON} /></a>
            </div>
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
      <PageHead {...props} title={t.bookingSection.title} lead={t.bookingSection.desc} slot="headTrial" />
      <section className="d-page-body d-booking">
        <div className="d-wrap d-booking-in">
          <div className="form-panel d-form">{form}</div>
          <div className="d-booking-text">
            {!signedIn && (
              <>
                <h2>{x.stepsTitle}</h2>
                <ol className="d-steps">
                  {x.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </>
            )}
            <Bring {...props} />
          </div>
        </div>
      </section>
      <FeeInfo lang={lang} membership={props.membership} />
    </>
  );
}

const PAGES = {
  home: Home,
  news: NewsPage,
  post: (props) => (
    <PostPage
      {...props}
      more={
        <section className="d-sec d-news d-more-news">
          <div className="d-wrap">
            <SectionHead title={props.t.appMessages.moreNews} href={PATHS.news} link={props.t.appMessages.allNews || designText(props.lang).allNews} />
            <div className="d-grid">
              {props.posts.filter((post) => post.id !== props.post?.id).slice(0, 3).map((post, idx) => (
                <PostLink key={post.id} {...props} post={post} order={idx} className="is-story" />
              ))}
            </div>
          </div>
        </section>
      }
    >
      <CallToAction {...props} />
    </PostPage>
  ),
  video: VideoPage,
  gallery: GalleryPage,
  album: (props) => <AlbumPage {...props}><CallToAction {...props} /></AlbumPage>,
  schedule: SchedulePage,
  club: ClubPage,
  sponsors: (props) => (
    <SponsorsPage {...props} />
  ),
  booking: LocationPage,
  trial: TrialPage,
  kids: (props) => (
    <>
      <KidsPage
        {...props}
        phoneLink={phoneHref(props.phone)}
        head={(title, lead) => <PageHead {...props} title={title} lead={lead} slot="headNews" />}
        fees={<FeeInfo lang={props.lang} membership={props.membership} />}
      />
      <CallToAction {...props} />
    </>
  ),
  clubs: (props) => (
    <>
      <ClubsPage {...props} head={(title, lead) => <PageHead {...props} title={title} lead={lead} slot="headClub" />} />
      <CallToAction {...props} />
    </>
  ),
};

export default function HomeDesign(props) {
  const Page = PAGES[props.page] || Home;
  return (
    <main className="d-main" tabIndex={-1}>
      <Page {...props} />
    </main>
  );
}

export function DesignFooter({ lang, t, navItems, logo, mapsUrl, instagramUrl, phone }) {
  const x = designText(lang);
  return (
    <footer className="d-footer">
      <div className="d-wrap d-footer-in">
        <a className="d-footer-brand" href={PATHS.home}>
          <img src={logo} alt="" width="900" height="831" loading="lazy" />
          <span><strong>Wrestling Gym</strong>{t.brandSub.replace(/\s*•\s*/g, ", ")}</span>
        </a>
        <div className="d-footer-hours">
          <h2>{x.hours}</h2>
          <ul>
            {shortSchedule(lang, t.scheduleSection.items).map((row) => (
              <li key={row.labels.join()}><strong>{row.labels.join(", ")}</strong><span>{row.days}</span><span className="d-nowrap">{row.time}</span></li>
            ))}
          </ul>
        </div>
        <div className="d-footer-contact">
          <h2>{x.contact}</h2>
          <ul>
            <li><a href={mapsUrl} target="_blank" rel="noreferrer"><MapPin size={20} {...ICON} /><span><Place text={t.footer.clubText} /></span></a></li>
            {phone && <li><a href={phoneHref(phone)} className="d-nowrap"><Phone size={20} {...ICON} />{phone}</a></li>}
            <li><a href={instagramUrl} target="_blank" rel="noreferrer"><Instagram size={20} {...ICON} />@wrestling_gym</a></li>
          </ul>
        </div>
      </div>
      <div className="d-wrap d-footer-end">
        <nav aria-label={x.pages}>
          <ul>
            {navItems.map((item) => <li key={item.id}><a href={item.href}>{item.label}</a></li>)}
            <li><a href={PATHS.trial}>{t.nav.cta}</a></li>
            <li><a href={PATHS.kids}>{kidsTitle(lang)}</a></li>
            <li><a href={PATHS.clubs}>{clubsTitle(lang)}</a></li>
          </ul>
        </nav>
        <span>© {new Date().getFullYear()} Wrestling Gym vzw, <span className="d-nowrap">BE 1015.748.267</span>. {t.appMessages.allRightsReserved}</span>
      </div>
    </footer>
  );
}
