import React, { useCallback, useEffect, useRef, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Calendar,
  MapPin,
  ShieldCheck,
  Trophy,
  Users,
  ArrowUpRight,
  CheckCircle2,
  Instagram,
  Lock,
  Menu,
  X,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Share2,
} from "lucide-react";
import { TRANSLATIONS } from "./translations";
import {
  applyContentOverrides,
  fetchHomepageCmsData,
  getLayout,
  localizePost,
  readCmsCache,
  writeCmsCache,
} from "./lib/siteCms";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import MemberPortal from "./components/MemberPortal";
import UserMenu from "./components/UserMenu";
import { useAuth } from "./lib/useAuth";
import HomeDesign from "./designs/HomeDesign";
import { designText, getSavedDesign, loadDesignFonts, readPreviewDesign } from "./designs/designs";
import "./designs/designs.css";
import logoUrl from "./assets/logo.webp";
import splashLogoUrl from "./assets/splash-logo.webp";

const FEATURE_ICONS = [ShieldCheck, Trophy, Users];
const PENDING_REQUEST_STORAGE_KEY = "wrestling_pending_trial_request_v1";
const LANG_STORAGE_KEY = "wrestling_lang_v1";
const SUPPORTED_LANGS = ["nl", "en", "ru"];
const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=August+de+Boeckstraat+2+Sint-Niklaas";
const INSTAGRAM_URL = "https://www.instagram.com/wrestling_gym/";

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

function parseRoute() {
  if (typeof window === "undefined") return { type: "home" };
  const match = window.location.hash.match(/^#\/news\/(.+)$/);
  return match ? { type: "post", id: decodeURIComponent(match[1]) } : { type: "home" };
}

function splitParagraphs(text) {
  return String(text || "")
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function PostCard({ post, lang, readMore, fallbackCategory, onOpen }) {
  return (
    <a
      className="news-card"
      href={`#/news/${encodeURIComponent(post.id)}`}
      onClick={onOpen}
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

function NewsCarousel({ posts, lang, labels, onOpen }) {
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
            onOpen={onOpen}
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
  if (typeof window === "undefined") return false;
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
        <img src={splashLogoUrl} alt="Wrestling Gym" className="splash-logo" width="520" height="424" />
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
  const [filter, setFilter] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches
      ? "beginners"
      : "all"
  );
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountMode, setAccountMode] = useState("login");
  const [accountView, setAccountView] = useState("auto");
  const auth = useAuth();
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
  const [route, setRoute] = useState(parseRoute);
  const [linkCopied, setLinkCopied] = useState(false);
  const homeScrollRef = useRef(0);
  const prevRouteType = useRef(route.type);
  const [cmsOverrides, setCmsOverrides] = useState(cachedCms?.overrides || []);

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

  const baseLangPack = TRANSLATIONS[lang] || TRANSLATIONS.nl;
  const t = applyContentOverrides(baseLangPack, cmsOverrides, lang);
  const layout = useMemo(() => getLayout(cmsOverrides), [cmsOverrides]);
  const [previewDesign] = useState(readPreviewDesign);
  const design = previewDesign || getSavedDesign(cmsOverrides);
  const isNewDesign = design !== "classic";
  const [atTop, setAtTop] = useState(true);

  useEffect(() => {
    if (contentReady) loadDesignFonts(design);
  }, [design, contentReady]);

  useEffect(() => {
    if (!isNewDesign) return undefined;
    const onScroll = () => setAtTop(window.scrollY < 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isNewDesign]);
  const navItems = layout.order
    .filter((id) => !layout.hidden.includes(id))
    .map((id) => ({
      id,
      href: id === "booking" ? "#locatie" : `#${id}`,
      label: id === "booking" ? t.nav.location : t.nav[id],
    }));

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch (_err) {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    if (!menuOpen && !accountOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setAccountOpen(false);
        setAuthRedirectNotice("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, accountOpen]);

  useEffect(() => {
    const onHash = () => {
      setMenuOpen(false);
      setRoute(parseRoute());
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const previous = prevRouteType.current;
    prevRouteType.current = route.type;
    if (route.type === "post") {
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    if (previous === "post") {
      const id = window.location.hash.replace("#", "");
      requestAnimationFrame(() => {
        const target = id ? document.getElementById(id) : null;
        if (target) {
          target.scrollIntoView({ behavior: "auto" });
        } else {
          window.scrollTo({ top: homeScrollRef.current || 0, behavior: "auto" });
        }
      });
    }
  }, [route]);

  useEffect(() => {
    document.documentElement.lang = t.htmlLang;
    document.title = t.pageTitle;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute("content", t.pageDesc);
    }
  }, [t]);

  const visibleSchedule =
    filter === "all"
      ? t.scheduleSection.items
      : t.scheduleSection.items.filter((item) => item.category === filter);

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
    setMenuOpen(false);
    setAuthRedirectNotice("");
    setAccountMode(options.mode === "register" ? "register" : "login");
    setAccountView(options.view || "auto");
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

  const filterTabs = [
    { id: "all", label: t.scheduleSection.filters.all },
    { id: "beginners", label: t.scheduleSection.filters.beginners },
    { id: "kinderen", label: t.scheduleSection.filters.kinderen },
    { id: "volwassenen", label: t.scheduleSection.filters.volwassenen },
  ];

  const rememberHomeScroll = () => {
    homeScrollRef.current = window.scrollY;
  };

  const activePost =
    route.type === "post" ? cmsPosts.find((post) => String(post.id) === String(route.id)) : null;

  useEffect(() => {
    if (!activePost) return undefined;
    document.title = `${activePost.title} — WRESTLING GYM`;
    return () => {
      document.title = t.pageTitle;
    };
  }, [activePost, t.pageTitle]);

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
        <main className="container post-page">
          <a href="#news" className="post-back">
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
    const otherPosts = cmsPosts.filter((post) => post.id !== activePost.id).slice(0, 6);

    return (
      <main className="container post-page">
        <a href="#news" className="post-back">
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

          {activePost.image_url && (
            <figure className="post-cover">
              <img src={activePost.image_url} alt="" className="post-cover-bg" aria-hidden="true" />
              <img src={activePost.image_url} alt={activePost.title} className="post-cover-img" />
            </figure>
          )}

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
            <a href="#proefles" className="btn btn-primary">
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
              onOpen={rememberHomeScroll}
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

  const sectionNodes = {
    schedule: (
        <section key="schedule" id="schedule" className="section container">
          <div className="section-head">
            <div>
              <div className="section-kicker">{t.scheduleSection.kicker}</div>
              <h2 className="font-display">{t.scheduleSection.title}</h2>
            </div>
            <p className="section-desc">{t.scheduleSection.desc}</p>
          </div>

          <div className="filter-bar" role="group" aria-label={t.appMessages.filterAria}>
            {filterTabs.map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                className={`filter-btn ${filter === tabItem.id ? "active" : ""}`}
                aria-pressed={filter === tabItem.id}
                onClick={() => setFilter(tabItem.id)}
              >
                {tabItem.label}
              </button>
            ))}
          </div>

          <div className="schedule-grid">
            {visibleSchedule.map((item, idx) => (
              <motion.article
                className="schedule-card"
                key={item.groupKey}
                initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
              >
                <div className="schedule-top">
                  <span className="badge-level">{item.level}</span>
                  <span className="time-badge">{item.time}</span>
                </div>

                <h3 className="font-display schedule-title">{item.groupLabel}</h3>
                <p className="schedule-desc">{item.desc}</p>

                <div className="days-list">
                  <Calendar size={15} color="#f87171" />
                  <span>{item.days}</span>
                </div>

                <a
                  href="#proefles"
                  className="btn btn-ghost schedule-cta"
                  onClick={() => handleGroupSelect(item.groupKey)}
                >
                  {item.cta || `${t.scheduleSection.applyPrefix} ${item.groupLabel}`}
                  <ArrowUpRight size={16} />
                </a>
              </motion.article>
            ))}
          </div>
        </section>
    ),
    news: (
        <section key="news" id="news" className="section container">
          <div className="section-head">
            <div>
              <div className="section-kicker">{t.newsSection.kicker}</div>
              <h2 className="font-display">{t.newsSection.title}</h2>
            </div>
            <p className="section-desc">{t.newsSection.desc}</p>
          </div>

          {cmsPosts.length > 0 ? (
            <NewsCarousel
              posts={cmsPosts}
              lang={lang}
              onOpen={rememberHomeScroll}
              labels={{
                prev: t.appMessages.prevPosts,
                next: t.appMessages.nextPosts,
                region: t.newsSection.title,
                readMore: t.appMessages.readMore,
                fallbackCategory: t.appMessages.newsFallbackCategory,
              }}
            />
          ) : (
            cmsLoaded && <div className="news-empty">{t.newsSection.empty}</div>
          )}
        </section>
    ),
    club: (
        <section key="club" id="club" className="section container">
          <div className="section-head">
            <div>
              <div className="section-kicker">{t.clubSection.kicker}</div>
              <h2 className="font-display">{t.clubSection.title}</h2>
            </div>
            <p className="section-desc">{t.clubSection.desc}</p>
          </div>

          <div className="features-grid">
            {(t.clubSection?.features ?? []).map((feat, idx) => {
              const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length];
              return (
                <motion.div
                  className="feature-card"
                  key={feat.title}
                  initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: idx * 0.08 }}
                >
                  <div className="feature-icon">
                    <Icon size={22} />
                  </div>
                  <h3 className="font-display feature-title">{feat.title}</h3>
                  <p className="feature-desc">{feat.text ?? feat.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </section>
    ),
    booking: (
        <section key="booking" id="proefles" className="section container">
          <div className="section-head">
            <div>
              <div className="section-kicker">{t.bookingSection.kicker}</div>
              <h2 className="font-display">{t.bookingSection.title}</h2>
            </div>
            <p className="section-desc">{t.bookingSection.desc}</p>
          </div>

          <div className="booking-layout" id="locatie">
            <div className="info-panel">
              <h3 className="font-display panel-heading">
                {t.bookingSection.visitTitle}
              </h3>
              <p className="panel-text">{t.bookingSection.visitDesc}</p>

              <div className="info-list">
                <a
                  className="info-row info-row-link"
                  href={MAPS_URL}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${t.bookingSection.addressLabel}: ${t.bookingSection.addressValue}. ${t.appMessages.mapsLabel}`}
                >
                  <MapPin size={18} color="#f87171" aria-hidden="true" />
                  <span className="info-text">
                    <strong>{t.bookingSection.addressLabel}</strong>
                    <span>{t.bookingSection.addressValue}</span>
                  </span>
                </a>

                <a
                  className="info-row info-row-link"
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${t.bookingSection.instagramLabel}. ${t.appMessages.instagramOpen}`}
                >
                  <Instagram size={18} color="#f87171" aria-hidden="true" />
                  <span className="info-text">
                    <strong>{t.bookingSection.instagramLabel}</strong>
                    <span>{t.bookingSection.instagramValue}</span>
                  </span>
                </a>
              </div>
            </div>

            <div className="form-panel">
              {bookingForm}
            </div>
          </div>
        </section>
    ),
  };

  if (!contentReady) {
    return (
      <>
        {showSplash && <SplashScreen onDone={hideSplash} />}
        <div className="bg-grid" />
        <div className="page-loading" role="status" aria-label={t.appMessages.postLoading}>
          <img src={logoUrl} alt="" width="105" height="63" />
        </div>
      </>
    );
  }

  return (
    <>
      {showSplash && <SplashScreen onDone={hideSplash} />}
      <div className={`site site-${design} ${isNewDesign ? "is-new" : ""}`}>
      {!isNewDesign && <div className="bg-grid" />}

      <motion.header
        className={`navbar ${isNewDesign && atTop && !menuOpen && route.type !== "post" ? "is-top" : ""}`}
        initial={reduceMotion ? false : { y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.55 }}
      >
        <div className="container navbar-inner">
          <a href="#top" className="brand" onClick={closeMenu}>
            <img
              src={logoUrl}
              alt="Wrestling Gym"
              className="brand-logo"
              width="63"
              height="38"
            />
            <span className="brand-text">
              <span className="brand-title">WRESTLING GYM</span>
              <span className="brand-sub">{t.brandSub}</span>
            </span>
          </a>

          <nav className="nav-links desktop-only" aria-label={t.appMessages.navAria}>
            {navItems.map((item) => (
              <a key={item.id} href={item.href}>{item.label}</a>
            ))}
          </nav>

          <div className="nav-actions">
            {renderLangSwitch("desktop-only")}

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
                {t.loginSection.navLabel}
              </button>
            )}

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
                  <a key={item.id} href={item.href} onClick={closeMenu}>{item.label}</a>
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
      ) : isNewDesign ? (
        <HomeDesign
          design={design}
          lang={lang}
          t={t}
          layout={layout}
          posts={cmsPosts}
          loaded={cmsLoaded}
          formatDate={formatPostDate}
          onOpen={rememberHomeScroll}
          onPickGroup={handleGroupSelect}
          signedIn={Boolean(auth.user)}
          form={bookingForm}
          mapsUrl={MAPS_URL}
          instagramUrl={INSTAGRAM_URL}
        />
      ) : (
      <main id="top">
        <section className="container hero">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
          >
            <div className="hero-kicker">
              <span className="hero-kicker-dot" />
              {t.hero.locationBadge}
            </div>

            <h1 className="font-display hero-title">
              {t.hero.titleLine1}
              <span>{t.hero.titleLine2}</span>
            </h1>

            <p className="hero-subtitle">{t.hero.subtitle}</p>

            <div className="hero-actions">
              <a href="#proefles" className="btn btn-primary">
                {t.hero.primaryCta}
                <ArrowUpRight size={18} />
              </a>
              <a href="#schedule" className="btn btn-ghost">
                {t.hero.secondaryCta}
              </a>
            </div>

            <div className="hero-stats">
              {(t.hero?.stats ?? []).map((item) => (
                <div className="stat-card" key={item.label}>
                  <div className="font-display stat-value">{item.value}</div>
                  <div className="stat-label">{item.label}</div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.aside
            className="hero-panel"
            initial={reduceMotion ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
          >
            <div className="panel-live">
              <span className="panel-live-dot" />
              {t.panel.liveTag}
            </div>
            <h2 className="font-display panel-title">{t.panel.title}</h2>
            <p className="panel-sub">{t.panel.subtitle}</p>

            <div className="panel-chips">
              {(t.panel?.chips ?? []).map((chip) => (
                <span className="chip" key={chip}>
                  {chip}
                </span>
              ))}
            </div>

            <div className="panel-rows">
              {(
                t.panel?.rows ?? [
                  { label: t.panel?.row1Title, value: t.panel?.row1Sub },
                  { label: t.panel?.row2Title, value: t.panel?.row2Sub },
                ]
              )
                .filter((row) => row?.label || row?.value)
                .map((row, idx) => (
                  <div className="panel-row" key={row.label || idx}>
                    <strong>{row.label}</strong>
                    <span>{row.value}</span>
                  </div>
                ))}
            </div>
          </motion.aside>
        </section>

        {layout.order
          .filter((id) => !layout.hidden.includes(id) && sectionNodes[id])
          .map((id) => sectionNodes[id])}
      </main>
      )}

      <footer className="container footer">
        <div className="footer-brand">
          <strong>WRESTLING GYM</strong>
          <span>{t.footer.clubText}</span>
          <span className="footer-copy">
            © {new Date().getFullYear()} · {t.appMessages.allRightsReserved}
          </span>
        </div>
        <div className="footer-links">
          <button type="button" className="footer-account-btn" onClick={() => openAccount()}>
            {t.loginSection.navLabel}
          </button>
          <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer">
            {t.footer.igText}
          </a>
        </div>
      </footer>
      </div>

      {previewDesign && (
        <div className="design-preview" role="status">
          <span>{designText(lang).preview}</span>
          <a href="/">{designText(lang).previewClose}</a>
        </div>
      )}

      {accountOpen && (
        <div
          className="account-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={auth.user ? t.appMessages.userMenu.myCabinet : t.loginSection.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setAccountOpen(false);
              setAuthRedirectNotice("");
            }
          }}
        >
          <div className="account-modal-window">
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
                onClick={() => {
                  setAccountOpen(false);
                  setAuthRedirectNotice("");
                }}
              >
                <X size={16} aria-hidden="true" />
                {t.appMessages.close}
              </button>
            </div>

            {authRedirectNotice && (
              <div className="success-box success-box-spaced">
                {authRedirectNotice}
              </div>
            )}

            <div className="account-modal-body">
              <MemberPortal
                lang={lang}
                initialAuthMode={accountMode}
                initialView={accountView}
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
