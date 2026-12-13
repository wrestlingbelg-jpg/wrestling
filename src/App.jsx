import React, { useEffect, useState } from "react";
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
  Dumbbell,
  Menu,
  X,
  ArrowRight,
} from "lucide-react";
import { TRANSLATIONS } from "./translations";
import { applyContentOverrides, fetchHomepageCmsData } from "./lib/siteCms";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import MemberPortal from "./components/MemberPortal";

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

export default function App() {
  const [lang, setLang] = useState(readStoredLang);
  const [menuOpen, setMenuOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const [filter, setFilter] = useState("all");
  const [accountOpen, setAccountOpen] = useState(false);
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

  const [cmsPosts, setCmsPosts] = useState([]);
  const [cmsLoaded, setCmsLoaded] = useState(false);
  const [openPost, setOpenPost] = useState(null);
  const [cmsOverrides, setCmsOverrides] = useState([]);

  useEffect(() => {
    let active = true;
    fetchHomepageCmsData(false).then(({ posts, overrides }) => {
      if (!active) return;
      setCmsPosts(posts);
      setCmsOverrides(overrides);
      setCmsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const baseLangPack = TRANSLATIONS[lang] || TRANSLATIONS.nl;
  const t = applyContentOverrides(baseLangPack, cmsOverrides, lang);

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch (_err) {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    if (!menuOpen && !accountOpen && !openPost) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setAccountOpen(false);
        setOpenPost(null);
        setAuthRedirectNotice("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, accountOpen, openPost]);

  useEffect(() => {
    if (!openPost) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [openPost]);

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
      try {
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem(
            PENDING_REQUEST_STORAGE_KEY,
            JSON.stringify(payload)
          );
        }
      } catch (_err) {
        // ignore storage errors
      }
      setSubmitting(false);
      setAuthRedirectNotice(t.appMessages.requestQueued);
      setAccountOpen(true);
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

  const openAccount = () => {
    setMenuOpen(false);
    setAuthRedirectNotice("");
    setAccountOpen(true);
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

  return (
    <>
      <div className="bg-grid" />

      <motion.header
        className="navbar"
        initial={reduceMotion ? false : { y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.55 }}
      >
        <div className="container navbar-inner">
          <a href="#top" className="brand" onClick={closeMenu}>
            <span className="brand-badge">
              <Dumbbell size={20} color="#fff" />
            </span>
            <span className="brand-text">
              <span className="brand-title">WRESTLING GYM</span>
              <span className="brand-sub">{t.brandSub}</span>
            </span>
          </a>

          <nav className="nav-links desktop-only" aria-label={t.appMessages.navAria}>
            <a href="#schedule">{t.nav.schedule}</a>
            <a href="#news">{t.nav.news}</a>
            <a href="#club">{t.nav.club}</a>
            <a href="#locatie">{t.nav.location}</a>
          </nav>

          <div className="nav-actions">
            {renderLangSwitch("desktop-only")}

            <button
              type="button"
              className="btn btn-ghost nav-login-btn desktop-only"
              onClick={openAccount}
            >
              {t.loginSection.navLabel}
            </button>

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
                <a href="#schedule" onClick={closeMenu}>{t.nav.schedule}</a>
                <a href="#news" onClick={closeMenu}>{t.nav.news}</a>
                <a href="#club" onClick={closeMenu}>{t.nav.club}</a>
                <a href="#locatie" onClick={closeMenu}>{t.nav.location}</a>
              </nav>
              <div className="mobile-menu-row">
                {renderLangSwitch("")}
                <button
                  type="button"
                  className="btn btn-ghost nav-login-btn"
                  onClick={openAccount}
                >
                  {t.loginSection.navLabel}
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.header>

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

        <section id="schedule" className="section container">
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

        <section id="news" className="section container">
          <div className="section-head">
            <div>
              <div className="section-kicker">{t.newsSection.kicker}</div>
              <h2 className="font-display">{t.newsSection.title}</h2>
            </div>
            <p className="section-desc">{t.newsSection.desc}</p>
          </div>

          {cmsPosts.length > 0 ? (
            <div className="news-grid">
              {cmsPosts.map((post) => (
                <article
                  className="news-card"
                  key={post.id}
                  onClick={() => setOpenPost(post)}
                >
                  {post.image_url && (
                    <img
                      src={post.image_url}
                      alt={post.title}
                      className="news-image"
                      loading="lazy"
                    />
                  )}
                  <div className="news-body">
                    <div className="news-meta">
                      <span className="badge-level">
                        {post.category || t.appMessages.newsFallbackCategory}
                      </span>
                      {post.badge_text && (
                        <span className="time-badge">{post.badge_text}</span>
                      )}
                      {post.created_at && (
                        <time className="news-date" dateTime={post.created_at}>
                          {formatPostDate(post.created_at, lang)}
                        </time>
                      )}
                    </div>
                    <h3 className="font-display news-title">{post.title}</h3>
                    <button
                      type="button"
                      className="news-more"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenPost(post);
                      }}
                    >
                      {t.appMessages.readMore}
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            cmsLoaded && <div className="news-empty">{t.newsSection.empty}</div>
          )}
        </section>

        <section id="club" className="section container">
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

        <section id="proefles" className="section container">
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
            </div>
          </div>
        </section>
      </main>

      {openPost && (
        <div
          className="post-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={openPost.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenPost(null);
          }}
        >
          <article className="post-modal-window">
            <button
              type="button"
              className="post-modal-close"
              aria-label={t.appMessages.close}
              onClick={() => setOpenPost(null)}
            >
              <X size={20} aria-hidden="true" />
            </button>
            {openPost.image_url && (
              <img src={openPost.image_url} alt={openPost.title} className="post-modal-image" />
            )}
            <div className="post-modal-body">
              <div className="news-meta">
                <span className="badge-level">
                  {openPost.category || t.appMessages.newsFallbackCategory}
                </span>
                {openPost.badge_text && (
                  <span className="time-badge">{openPost.badge_text}</span>
                )}
                {openPost.created_at && (
                  <time className="news-date" dateTime={openPost.created_at}>
                    {formatPostDate(openPost.created_at, lang)}
                  </time>
                )}
              </div>
              <h2 className="font-display post-modal-title">{openPost.title}</h2>
              <p className="news-text">{openPost.description}</p>
            </div>
          </article>
        </div>
      )}

      {accountOpen && (
        <div
          className="account-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t.loginSection.title}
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
                  {t.loginSection.kicker}
                </div>
                <h2 className="font-display modal-title">
                  {t.loginSection.title}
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

      <footer className="container footer">
        <div className="footer-brand">
          <strong>WRESTLING GYM</strong>
          <span>{t.footer.clubText}</span>
          <span className="footer-copy">
            © {new Date().getFullYear()} · {t.appMessages.allRightsReserved}
          </span>
        </div>
        <div className="footer-links">
          <button type="button" className="footer-account-btn" onClick={openAccount}>
            {t.loginSection.navLabel}
          </button>
          <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer">
            {t.footer.igText}
          </a>
        </div>
      </footer>
    </>
  );
}
