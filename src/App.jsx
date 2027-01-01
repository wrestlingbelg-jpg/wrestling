import React, { useCallback, useEffect, useRef, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Menu,
  X,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Share2,
  UserRound,
} from "lucide-react";
import { TRANSLATIONS } from "./translations";
import { PostCover } from "./components/Slideshow";
import { postPhotos } from "./lib/postPhotos";
import {
  applyContentOverrides,
  fetchHomepageCmsData,
  getLayout,
  localizePost,
  readCmsCache,
  writeCmsCache,
} from "./lib/siteCms";
import { getPhone } from "./lib/contact";
import { getPhotoSettings, photoProps } from "./lib/sitePhotos";
import { getHeroVideo } from "./lib/heroVideo";
import { getSponsorPacks, getSponsors } from "./lib/sponsors";
import { getVideos } from "./lib/siteVideos";
import { albumCover, albumTitle, getAlbums, photoUrl } from "./lib/albums";
import { endRecovery, recoveryLink, accountEntry } from "./lib/recovery";
import { getMembershipSettings } from "./lib/membership";
import { describePage } from "./lib/seo";
import { unsaved } from "./lib/unsaved";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import MemberPortal from "./components/MemberPortal";
import UserMenu from "./components/UserMenu";
import LangMenu from "./components/LangMenu";
import { useAuth } from "./lib/useAuth";
import { PATHS, postPath, useRouter } from "./lib/router";
import HomeDesign, { DesignFooter } from "./designs/HomeDesign";
import { designText, getSavedDesign, loadDesignFonts, readPreviewDesign } from "./designs/designs";
import "./designs/designs.css";
import logoUrl from "./assets/logo.webp";
import wgUrl from "./assets/wg.svg";
import splashLogoUrl from "./assets/splash-logo.svg";
import wordmarkUrl from "./assets/wordmark.svg";

const PENDING_REQUEST_STORAGE_KEY = "wrestling_pending_trial_request_v1";
const LANG_STORAGE_KEY = "wrestling_lang_v1";
const SUPPORTED_LANGS = ["nl", "en", "ru"];
const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=August+de+Boeckstraat+2+Sint-Niklaas";
const INSTAGRAM_URL = "https://www.instagram.com/wrestling_gym/";

// The site editor of the admin panel shows this same site in a frame and sends it
// the changes that are not saved yet. Nothing can be sent or saved from that frame.
const IN_EDITOR = (() => {
  try {
    return window.parent !== window && new URLSearchParams(window.location.search).has("editor");
  } catch (_err) {
    return false;
  }
})();

const DATE_LOCALES = { nl: "nl-BE", en: "en-GB", ru: "ru-RU" };

function formatPostDate(value, lang) {
  try {
    return new Date(value).toLocaleDateString(DATE_LOCALES[lang] || "nl-BE", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch (_err) {
    return "";
  }
}

function readStoredLang() {
  try {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (SUPPORTED_LANGS.includes(stored)) return stored;
  } catch (_err) {
    // storage unavailable
  }
  return "nl";
}

function splitParagraphs(text) {
  return String(text || "")
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function PostCard({ post, lang, readMore, fallbackCategory }) {
  return (
    <a
      className="news-card"
      href={postPath(post.id)}
    >
      <div className="news-media">
        {post.image_url ? (
          <img src={post.image_url} alt="" className="news-image" loading="lazy" />
        ) : (
          <div className="news-image news-image-empty" aria-hidden="true" />
        )}
      </div>
      <div className="news-body">
        <div className="news-meta">
          <span className="badge-level">{post.category || fallbackCategory}</span>
          {post.badge_text && <span className="time-badge">{post.badge_text}</span>}
          {post.created_at && (
            <time className="news-date" dateTime={post.created_at}>
              {formatPostDate(post.created_at, lang)}
            </time>
          )}
        </div>
        <h3 className="font-display news-title">{post.title}</h3>
        <span className="news-more">
          {readMore}
          <ArrowRight size={16} aria-hidden="true" />
        </span>
      </div>
    </a>
  );
}

function NewsCarousel({ posts, lang, labels }) {
  const trackRef = useRef(null);
  const [edges, setEdges] = useState({ prev: false, next: false });

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      setEdges({ prev: el.scrollLeft > 4, next: el.scrollLeft < max - 4, scrollable: max > 4 });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [posts.length]);

  const scrollByCard = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector(".news-card");
    const step = card ? card.getBoundingClientRect().width + 20 : el.clientWidth * 0.8;
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <div className="news-carousel">
      {edges.scrollable && (
        <div className="news-nav">
          <button
            type="button"
            className="news-nav-btn"
            aria-label={labels.prev}
            disabled={!edges.prev}
            onClick={() => scrollByCard(-1)}
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="news-nav-btn"
            aria-label={labels.next}
            disabled={!edges.next}
            onClick={() => scrollByCard(1)}
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="news-track" ref={trackRef} role="region" aria-label={labels.region} tabIndex={0}>
        {posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            lang={lang}
            readMore={labels.readMore}
            fallbackCategory={labels.fallbackCategory}
          />
        ))}
      </div>
    </div>
  );
}

// First visit: how long to wait for the club's own texts before showing the defaults.
const CONTENT_WAIT_MS = 2500;
const SPLASH_KEY = "wrestling_splash_seen_v1";

function shouldShowSplash() {
  if (typeof window === "undefined" || IN_EDITOR || recoveryLink || accountEntry) return false;
  try {
    if (!window.matchMedia("(max-width: 820px)").matches) return false;
    if (window.sessionStorage.getItem(SPLASH_KEY)) return false;
  } catch (_err) {
    return false;
  }
  return true;
}

function SplashScreen({ onDone }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SPLASH_KEY, "1");
    } catch (_err) {
      // storage unavailable
    }
    document.documentElement.classList.add("splash-lock");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const leaveTimer = window.setTimeout(() => setLeaving(true), reduce ? 700 : 2100);
    return () => {
      window.clearTimeout(leaveTimer);
      document.documentElement.classList.remove("splash-lock");
    };
  }, []);

  useEffect(() => {
    if (!leaving) return undefined;
    const doneTimer = window.setTimeout(onDone, 500);
    return () => window.clearTimeout(doneTimer);
  }, [leaving, onDone]);

  return (
    <div
      className={`splash${leaving ? " is-leaving" : ""}`}
      role="presentation"
      onClick={() => setLeaving(true)}
    >
      <div className="splash-glow" aria-hidden="true" />
      <div className="splash-inner">
        <img src={splashLogoUrl} alt="Wrestling Gym" className="splash-logo" width="560" height="396" />
        <div className="splash-bar" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [lang, setLang] = useState(readStoredLang);
  const [showSplash, setShowSplash] = useState(shouldShowSplash);
  const hideSplash = useCallback(() => setShowSplash(false), []);
  const [menuOpen, setMenuOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  // the link from the "forgot password" e-mail opens the account screen at once
  const [recovery, setRecovery] = useState(IN_EDITOR ? null : recoveryLink);
  const [accountOpen, setAccountOpen] = useState(Boolean(recovery || accountEntry));
  const [accountMode, setAccountMode] = useState("login");
  const [accountView, setAccountView] = useState(accountEntry && !accountEntry.admin ? "member" : "auto");
  const account = useAuth();
  // the preview shows what a visitor sees
  const auth = IN_EDITOR ? { ...account, user: null } : account;
  const [authRedirectNotice, setAuthRedirectNotice] = useState("");
  const [pendingRequestBanner, setPendingRequestBanner] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    groupKey: "Beginners",
    contact: "",
    notes: "",
  });

  useEffect(() => {
    if (!auth.user) return;
    const meta = auth.user.user_metadata || {};
    setFormData((prev) => ({
      ...prev,
      name: prev.name || meta.full_name || "",
      contact: prev.contact || [meta.phone, auth.user.email].filter(Boolean).join(" • "),
    }));
  }, [auth.user]);

  const [cachedCms] = useState(readCmsCache);
  const [contentReady, setContentReady] = useState(Boolean(cachedCms) || !isSupabaseConfigured);
  const [rawCmsPosts, setCmsPosts] = useState(cachedCms?.posts || []);
  const cmsPosts = useMemo(
    () => rawCmsPosts.map((post) => localizePost(post, lang)),
    [rawCmsPosts, lang]
  );
  const [cmsLoaded, setCmsLoaded] = useState(false);
  const { route, navigate } = useRouter(() => setMenuOpen(false));
  const [linkCopied, setLinkCopied] = useState(false);
  const [savedOverrides, setCmsOverrides] = useState(cachedCms?.overrides || []);
  const [draftOverrides, setDraftOverrides] = useState(null);
  const cmsOverrides = draftOverrides || savedOverrides;

  const loadCms = useCallback(async () => {
    try {
      const { posts, overrides, ok } = await fetchHomepageCmsData(false);
      if (ok) {
        setCmsPosts(posts);
        setCmsOverrides(overrides);
        if (isSupabaseConfigured) writeCmsCache({ posts, overrides });
      }
    } catch (_err) {
      // offline: keep what is already shown
    }
    setCmsLoaded(true);
    setContentReady(true);
  }, []);

  useEffect(() => {
    loadCms();
    const timer = window.setTimeout(() => setContentReady(true), CONTENT_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [loadCms]);

  // After the admin panel is closed, show the saved changes without a page reload.
  const accountWasOpen = useRef(false);
  useEffect(() => {
    if (accountWasOpen.current && !accountOpen) loadCms();
    accountWasOpen.current = accountOpen;
  }, [accountOpen, loadCms]);

  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const reported = useRef(null);
  useEffect(() => {
    if (!IN_EDITOR) return undefined;
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const data = event.data || {};
      if (data.type !== "wg-draft") return;
      if (Array.isArray(data.overrides)) setDraftOverrides(data.overrides);
      if (SUPPORTED_LANGS.includes(data.lang)) setLang(data.lang);
      if (data.path && data.path !== window.location.pathname) {
        reported.current = null;
        navigateRef.current(data.path);
      }
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "wg-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  // Tells the editor which page a click in the frame has opened (not the ones it asked for itself).
  useEffect(() => {
    if (!IN_EDITOR) return;
    if (reported.current && reported.current !== route.type) {
      window.parent.postMessage({ type: "wg-page", page: route.type === "album" ? "gallery" : route.type }, window.location.origin);
    }
    reported.current = route.type;
  }, [route.type]);

  const baseLangPack = TRANSLATIONS[lang] || TRANSLATIONS.nl;
  const t = applyContentOverrides(baseLangPack, cmsOverrides, lang);
  const layout = useMemo(() => getLayout(cmsOverrides), [cmsOverrides]);
  const photos = useMemo(() => getPhotoSettings(cmsOverrides), [cmsOverrides]);
  const heroVideo = useMemo(() => getHeroVideo(cmsOverrides), [cmsOverrides]);
  const membership = useMemo(() => getMembershipSettings(cmsOverrides), [cmsOverrides]);
  const phone = useMemo(() => getPhone(cmsOverrides), [cmsOverrides]);
  const packs = useMemo(() => getSponsorPacks(cmsOverrides), [cmsOverrides]);
  const sponsors = useMemo(() => getSponsors(cmsOverrides), [cmsOverrides]);
  const albums = useMemo(() => getAlbums(cmsOverrides), [cmsOverrides]);
  const activeAlbum = route.type === "album" ? albums.find((album) => album.id === route.id) : null;
  const videos = useMemo(() => getVideos(cmsOverrides), [cmsOverrides]);
  const [previewDesign] = useState(readPreviewDesign);
  const design = previewDesign || getSavedDesign(cmsOverrides);
  const [atTop, setAtTop] = useState(true);

  useEffect(() => {
    if (contentReady) loadDesignFonts(design);
  }, [design, contentReady]);

  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY < 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const navItems = [
    { id: "home", href: PATHS.home, label: designText(lang).home },
    ...layout.order
      .filter((id) => !layout.hidden.includes(id))
      // the menu shows the photo page as soon as there is something to see
      .filter((id) => id !== "gallery" || IN_EDITOR || albums.some((album) => album.photos.length))
      .map((id) => ({
        id,
        href: PATHS[id],
        label: id === "booking" ? t.nav.location : t.nav[id],
      })),
  ];
  const activeNav = { post: "news", album: "gallery" }[route.type] || route.type;

  useEffect(() => {
    if (IN_EDITOR) return;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch (_err) {
      // ignore storage errors
    }
  }, [lang]);

  const [authOpen, setAuthOpen] = useState(null); // login screen on show; null = not known yet
  const [adminOpen, setAdminOpen] = useState(false); // the admin panel fills the whole window
  const showAuth = authOpen ?? (!auth.user && isSupabaseConfigured);
  const closeAccount = useCallback(() => {
    if (unsaved.current && !window.confirm(t.appMessages.unsavedLeave)) return;
    unsaved.current = false;
    if (recovery) {
      // closed without a new password: the link must not leave anyone signed in
      endRecovery();
      if (recovery === "ok") supabase?.auth.signOut();
      setRecovery(null);
    }
    setAccountOpen(false);
    setAuthRedirectNotice("");
  }, [t, recovery]);

  useEffect(() => {
    if (!menuOpen && !accountOpen) return undefined;
    const onKey = (e) => {
      // Escape first closes a confirmation; the admin panel is closed only with its button
      if (e.key !== "Escape" || adminOpen || document.querySelector(".confirm-backdrop")) return;
      setMenuOpen(false);
      if (accountOpen) closeAccount();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, accountOpen, adminOpen, closeAccount]);

  useEffect(() => {
    document.documentElement.classList.toggle("account-lock", accountOpen);
    return () => document.documentElement.classList.remove("account-lock");
  }, [accountOpen]);

  useEffect(() => {
    document.documentElement.lang = t.htmlLang;
  }, [t]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleGroupSelect = (groupKey) => {
    setFormData((prev) => ({ ...prev, groupKey }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");
    if (IN_EDITOR) return;

    const payload = {
      name: formData.name.trim(),
      groupKey: formData.groupKey,
      contact: formData.contact.trim(),
      notes: formData.notes.trim() || null,
      lang,
      status: "pending",
    };

    if (!isSupabaseConfigured || !supabase) {
      setSubmitError(t.appMessages.dbNotConnected);
      return;
    }

    setSubmitting(true);
    let currentUser = null;
    try {
      const { data: userData } = await supabase.auth.getUser();
      currentUser = userData?.user ?? null;
    } catch (_err) {
      currentUser = null;
    }

    if (!currentUser) {
      setSubmitting(false);
      openAccount();
      return;
    }

    const { error } = await supabase.from("trial_requests").insert([
      {
        name: payload.name,
        group_key: payload.groupKey,
        contact: payload.contact,
        notes: payload.notes,
        lang: payload.lang,
        status: "pending",
      },
    ]);
    setSubmitting(false);

    if (error) {
      setSubmitError(t.appMessages.requestFailed);
      return;
    }

    setSubmitted(true);
  };

  const selectedGroupLabel =
    t.scheduleSection.items.find((item) => item.groupKey === formData.groupKey)
      ?.groupLabel || formData.groupKey;

  const closeMenu = () => setMenuOpen(false);

  const openAccount = (options = {}) => {
    if (IN_EDITOR) return;
    setMenuOpen(false);
    setAuthRedirectNotice("");
    setAccountMode(options.mode === "register" ? "register" : "login");
    setAccountView(options.view || "auto");
    setAuthOpen(null);
    setAccountOpen(true);
  };
  const openCabinet = () => openAccount({ view: "member" });
  const openAdminPanel = () => openAccount({ view: "admin" });
  const handleSignOut = async () => {
    setMenuOpen(false);
    setAccountOpen(false);
    await auth.signOut();
  };

  const renderLangSwitch = (extraClass) => (
    <div
      className={`lang-switch ${extraClass}`.trim()}
      role="group"
      aria-label={t.appMessages.langAria}
    >
      {SUPPORTED_LANGS.map((code) => (
        <button
          key={code}
          type="button"
          className={`lang-btn ${lang === code ? "active" : ""}`}
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );

  const activePost =
    route.type === "post" ? cmsPosts.find((post) => String(post.id) === String(route.id)) : null;

  const postMissing = cmsLoaded && ((route.type === "post" && !activePost) || (route.type === "album" && !activeAlbum));
  const albumInfo = useMemo(
    () => activeAlbum && { title: albumTitle(activeAlbum, lang), image: activeAlbum.photos.length ? photoUrl(activeAlbum, albumCover(activeAlbum)) : null },
    [activeAlbum, lang]
  );
  useEffect(() => {
    describePage({ lang, type: route.type, postId: route.id, post: activePost, album: albumInfo, missing: postMissing, phone, instagram: INSTAGRAM_URL });
  }, [lang, route.type, route.id, activePost, albumInfo, postMissing, phone]);

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: activePost?.title || "WRESTLING GYM", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
    } catch (_err) {
      // user cancelled sharing or clipboard unavailable
    }
  };

  const renderPostPage = () => {
    if (!activePost) {
      return (
        <main className="container post-page" tabIndex={-1}>
          <a href={PATHS.news} className="post-back">
            <ArrowLeft size={18} aria-hidden="true" />
            {t.appMessages.backToNews}
          </a>
          <div className="news-empty">
            {cmsLoaded ? t.appMessages.postNotFound : t.appMessages.postLoading}
          </div>
        </main>
      );
    }

    const paragraphs = splitParagraphs(activePost.description);
    const photos = postPhotos(activePost);
    const otherPosts = cmsPosts.filter((post) => post.id !== activePost.id).slice(0, 6);

    return (
      <main className="container post-page" tabIndex={-1}>
        <a href={PATHS.news} className="post-back">
          <ArrowLeft size={18} aria-hidden="true" />
          {t.appMessages.backToNews}
        </a>

        <article className="post">
          <header className="post-head">
            <div className="news-meta">
              <span className="badge-level">
                {activePost.category || t.appMessages.newsFallbackCategory}
              </span>
              {activePost.badge_text && (
                <span className="time-badge">{activePost.badge_text}</span>
              )}
              {activePost.created_at && (
                <time className="news-date" dateTime={activePost.created_at}>
                  {formatPostDate(activePost.created_at, lang)}
                </time>
              )}
            </div>
            <h1 className="font-display post-title">{activePost.title}</h1>
          </header>

          {photos.length > 0 && <PostCover key={activePost.id} urls={photos} title={activePost.title} lang={lang} />}

          <div className="post-content">
            {paragraphs.map((paragraph, index) => (
              <p key={index} className={index === 0 && paragraphs.length > 1 ? "post-lead" : undefined}>
                {paragraph}
              </p>
            ))}
          </div>

          <footer className="post-foot">
            <button type="button" className="btn btn-ghost" onClick={handleShare}>
              <Share2 size={16} aria-hidden="true" />
              {linkCopied ? t.appMessages.linkCopied : t.appMessages.share}
            </button>
            <a href={PATHS.trial} className="btn btn-primary">
              {t.hero.primaryCta}
              <ArrowUpRight size={18} aria-hidden="true" />
            </a>
          </footer>
        </article>

        {otherPosts.length > 0 && (
          <section className="post-more" aria-labelledby="more-news-title">
            <h2 id="more-news-title" className="font-display post-more-title">
              {t.appMessages.moreNews}
            </h2>
            <NewsCarousel
              posts={otherPosts}
              lang={lang}
              labels={{
                prev: t.appMessages.prevPosts,
                next: t.appMessages.nextPosts,
                region: t.appMessages.moreNews,
                readMore: t.appMessages.readMore,
                fallbackCategory: t.appMessages.newsFallbackCategory,
              }}
            />
          </section>
        )}
      </main>
    );
  };

  const bookingForm = (
    <>
              {pendingRequestBanner && (
                <div className="success-box success-box-spaced">
                  {pendingRequestBanner}
                </div>
              )}

              {submitted ? (
                <motion.div
                  className="success-box"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <div className="success-title">
                    <CheckCircle2 size={20} />
                    {t.bookingSection.successTitle}
                  </div>
                  <p className="success-text">
                    {t.bookingSection.successTextBefore}
                    <strong>
                      {formData.name || t.bookingSection.fallbackAthlete}
                    </strong>
                    {t.bookingSection.successTextMiddle}
                    <strong>{selectedGroupLabel}</strong>
                    {t.bookingSection.successTextAfter}
                  </p>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setSubmitted(false);
                      setSubmitError("");
                      setPendingRequestBanner("");
                      setFormData({
                        name: "",
                        groupKey: "Beginners",
                        contact: "",
                        notes: "",
                      });
                    }}
                  >
                    {t.bookingSection.resetBtn}
                  </button>
                </motion.div>
              ) : !auth.user ? (
                <div className="auth-gate">
                  <div className="auth-gate-icon">
                    <Lock size={26} aria-hidden="true" />
                  </div>
                  <h3 className="font-display">{t.appMessages.authGate.title}</h3>
                  <p>{t.appMessages.authGate.text}</p>
                  <div className="auth-gate-actions">
                    <button type="button" className="btn btn-primary" onClick={() => openAccount({ mode: "register" })}>
                      {t.appMessages.authGate.register}
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => openAccount()}>
                      {t.appMessages.authGate.login}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="form-grid">
                  <label>
                    {t.bookingSection.form.nameLabel}
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder={t.bookingSection.form.namePlaceholder}
                      value={formData.name}
                      onChange={handleChange}
                    />
                  </label>

                  <label>
                    {t.bookingSection.form.groupLabel}
                    <select
                      name="groupKey"
                      value={formData.groupKey}
                      onChange={handleChange}
                    >
                      {(t.scheduleSection?.items ?? []).map((item) => (
                        <option key={item.groupKey} value={item.groupKey}>
                          {item.groupLabel}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    {t.bookingSection.form.contactLabel}
                    <input
                      type="text"
                      name="contact"
                      required
                      placeholder={t.bookingSection.form.contactPlaceholder}
                      value={formData.contact}
                      onChange={handleChange}
                    />
                  </label>

                  <label>
                    {t.bookingSection.form.notesLabel}
                    <textarea
                      name="notes"
                      rows={3}
                      placeholder={t.bookingSection.form.notesPlaceholder}
                      value={formData.notes}
                      onChange={handleChange}
                    />
                  </label>

                  {submitError && (
                    <div className="form-error" role="alert">
                      {submitError}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                  >
                    {submitting ? "…" : t.bookingSection.form.submitBtn}
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </button>
                </form>
              )}
    </>
  );

  if (!contentReady) {
    return (
      <>
        {showSplash && <SplashScreen onDone={hideSplash} />}
        <div className="page-loading" role="status" aria-label={t.appMessages.postLoading}>
          <img src={wgUrl} alt="" width="72" height="42" />
        </div>
      </>
    );
  }

  return (
    <>
      {showSplash && <SplashScreen onDone={hideSplash} />}
      <div className={`site site-${design} is-new`}>
      <motion.header
        className={`navbar ${atTop && !menuOpen && route.type === "home" ? "is-top" : ""}`}
        initial={reduceMotion ? false : { y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.55 }}
      >
        <div className="container navbar-inner">
          <a href={PATHS.home} className="brand" onClick={closeMenu}>
            <img
              src={wgUrl}
              alt=""
              className="brand-logo"
              width="72"
              height="42"
            />
            <img src={wordmarkUrl} alt="Wrestling Gym" className="brand-word" width="164" height="15" />
          </a>

          <nav className="nav-links desktop-only" aria-label={t.appMessages.navAria}>
            {navItems.map((item) => (
              <a key={item.id} href={item.href} aria-current={item.id === activeNav ? "page" : undefined}>{item.label}</a>
            ))}
          </nav>

          <div className="nav-actions">
            <LangMenu lang={lang} langs={SUPPORTED_LANGS} setLang={setLang} label={t.appMessages.langAria} />

            {auth.user ? (
              <div className="desktop-only">
                <UserMenu
                  auth={auth}
                  labels={t.appMessages.userMenu}
                  onOpenCabinet={openCabinet}
                  onOpenAdmin={openAdminPanel}
                  onSignOut={handleSignOut}
                />
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-ghost nav-login-btn desktop-only"
                onClick={() => openAccount()}
              >
                <UserRound size={18} strokeWidth={1.75} aria-hidden="true" />
                {t.loginSection.navLabel}
              </button>
            )}

            <a
              href={PATHS.trial}
              className="d-btn d-nav-cta"
              aria-current={route.type === "trial" ? "page" : undefined}
            >
              {t.nav.cta}
            </a>

            <button
              type="button"
              className="nav-toggle mobile-only"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? t.appMessages.closeMenu : t.appMessages.openMenu}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div id="mobile-menu" className="mobile-menu mobile-only">
            <div className="container mobile-menu-inner">
              <nav className="mobile-menu-links" aria-label={t.appMessages.navAria}>
                {navItems.map((item) => (
                  <a key={item.id} href={item.href} aria-current={item.id === activeNav ? "page" : undefined} onClick={closeMenu}>{item.label}</a>
                ))}
              </nav>
              {auth.user && (
                <UserMenu
                  inline
                  auth={auth}
                  labels={t.appMessages.userMenu}
                  onOpenCabinet={openCabinet}
                  onOpenAdmin={openAdminPanel}
                  onSignOut={handleSignOut}
                />
              )}
              <div className="mobile-menu-row">
                {renderLangSwitch("")}
                {!auth.user && (
                  <button
                    type="button"
                    className="btn btn-ghost nav-login-btn"
                    onClick={() => openAccount()}
                  >
                    {t.loginSection.navLabel}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </motion.header>

      {route.type === "post" ? (
        renderPostPage()
      ) : (
        <HomeDesign
          key={`${route.type}${route.id || ""}`}
          page={route.type}
          design={design}
          lang={lang}
          t={t}
          layout={layout}
          posts={cmsPosts}
          photos={photos}
          heroVideo={heroVideo?.on ? heroVideo : null}
          videos={videos}
          albums={albums}
          album={activeAlbum}
          packs={packs}
          sponsors={sponsors}
          locked={IN_EDITOR}
          loaded={cmsLoaded}
          formatDate={formatPostDate}
          onPickGroup={handleGroupSelect}
          signedIn={Boolean(auth.user)}
          membership={membership}
          form={bookingForm}
          mapsUrl={MAPS_URL}
          instagramUrl={INSTAGRAM_URL}
          phone={phone}
        />
      )}

      <DesignFooter
        lang={lang}
        t={t}
        navItems={navItems}
        logo={logoUrl}
        mapsUrl={MAPS_URL}
        instagramUrl={INSTAGRAM_URL}
        phone={phone}
      />
      </div>

      {previewDesign && (
        <div className="design-preview" role="status">
          <span>{designText(lang).preview}</span>
          <a href="/" data-reload="">{designText(lang).previewClose}</a>
        </div>
      )}

      {accountOpen && (
        <div
          className={`account-modal-backdrop ${adminOpen ? "is-admin" : showAuth ? "is-auth" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label={auth.user ? t.appMessages.userMenu.myCabinet : t.loginSection.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAccount();
          }}
        >
          <div className={`account-modal-window ${showAuth ? `site site-${design} is-new` : ""}`}>
            <div className="account-modal-header">
              <div>
                <div className="section-kicker modal-kicker">
                  {auth.user ? "Wrestling Gym" : t.loginSection.kicker}
                </div>
                <h2 className="font-display modal-title">
                  {auth.user ? t.appMessages.userMenu.myCabinet : t.loginSection.title}
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={closeAccount}
              >
                <X size={16} aria-hidden="true" />
                {t.appMessages.close}
              </button>
            </div>

            {authRedirectNotice && !showAuth && (
              <div className="success-box success-box-spaced">
                {authRedirectNotice}
              </div>
            )}

            <div className="account-modal-body">
              <MemberPortal
                lang={lang}
                initialAuthMode={accountMode}
                initialView={accountView}
                onAdminView={setAdminOpen}
                onAuthView={setAuthOpen}
                recovery={recovery}
                onRecoveryEnd={() => setRecovery(null)}
                authNotice={authRedirectNotice}
                authPhoto={photoProps(photos, "login", "(max-width: 900px) 100vw, 55vw")}
                onClose={closeAccount}
                scheduleItems={t.scheduleSection.items}
                onQueuedRequestSubmitted={(savedPayload) => {
                  setAuthRedirectNotice("");
                  setAccountOpen(false);
                  if (savedPayload?.name) {
                    setFormData((prev) => ({
                      ...prev,
                      name: savedPayload.name || prev.name,
                      groupKey: savedPayload.groupKey || prev.groupKey,
                      contact: savedPayload.contact || prev.contact,
                      notes: savedPayload.notes || prev.notes,
                    }));
                  }
                  setPendingRequestBanner(t.appMessages.loggedInSent);
                  setSubmitted(true);
                }}
              />
            </div>
          </div>
        </div>
      )}

    </>
  );
}
