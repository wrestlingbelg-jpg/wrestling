import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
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
} from "lucide-react";
import { TRANSLATIONS } from "./translations";
import { applyContentOverrides, fetchHomepageCmsData } from "./lib/siteCms";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import MemberPortal from "./components/MemberPortal";

const FEATURE_ICONS = [ShieldCheck, Trophy, Users];
const PENDING_REQUEST_STORAGE_KEY = "wrestling_pending_trial_request_v1";

export default function App() {
  const [lang, setLang] = useState("nl");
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
  const [cmsOverrides, setCmsOverrides] = useState([]);

  useEffect(() => {
    let active = true;
    fetchHomepageCmsData(false).then(({ posts, overrides }) => {
      if (!active) return;
      setCmsPosts(posts);
      setCmsOverrides(overrides);
    });
    return () => {
      active = false;
    };
  }, []);

  const baseLangPack = TRANSLATIONS[lang] || TRANSLATIONS.nl;
  const t = applyContentOverrides(baseLangPack, cmsOverrides, lang);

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
      setSubmitError(
        "База заявок ещё не подключена: добавьте ключи Supabase в настройках Vercel."
      );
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
      setAuthRedirectNotice(
        "Заявка сохранена и ждёт входа/регистрации аккаунта. Войдите или зарегистрируйтесь — после входа заявка отправится автоматически."
      );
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
      setSubmitError(
        "Не удалось отправить заявку. Попробуйте ещё раз или свяжитесь с нами в Instagram."
      );
      return;
    }

    setSubmitted(true);
  };

  const selectedGroupLabel =
    t.scheduleSection.items.find((item) => item.groupKey === formData.groupKey)
      ?.groupLabel || formData.groupKey;

  return (
    <>
      <div className="bg-grid" />

      <motion.header
        className="navbar"
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.55 }}
      >
        <div className="container navbar-inner">
          <a href="#top" className="brand">
            <span className="brand-badge">
              <Dumbbell size={20} color="#fff" />
            </span>
            <div>
              <div className="brand-title">WRESTLING GYM</div>
              <div className="brand-sub">{t.brandSub}</div>
            </div>
          </a>

          <nav className="nav-links" aria-label="Main navigation">
            <a href="#schedule">{t.nav.schedule}</a>
            <a href="#club">{t.nav.club}</a>
            <a href="#proefles">{t.nav.trial}</a>
            <a href="#locatie">{t.nav.location}</a>
          </nav>

          <div className="nav-actions">
            <div className="lang-switch" role="group" aria-label="Language switch">
              {["nl", "en", "ru"].map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`lang-btn ${lang === code ? "active" : ""}`}
                  onClick={() => setLang(code)}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-ghost nav-login-btn"
              onClick={() => {
                setAuthRedirectNotice("");
                setAccountOpen(true);
              }}
            >
              {t.loginSection.navLabel}
            </button>

            <a href="#proefles" className="btn btn-primary nav-cta">
              {t.navCta}
              <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </motion.header>

      <main id="top">
        <section className="container hero">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
          >
            <div className="hero-kicker">
              <span className="hero-kicker-dot" />
              {t.hero.kicker}
            </div>

            <h1 className="font-display hero-title">
              {t.hero.titleLine1}
              <span>{t.hero.titleLine2}</span>
            </h1>

            <p className="hero-subtitle">{t.hero.subtitle}</p>

            <div className="hero-actions">
              <a href="#proefles" className="btn btn-primary">
                {t.hero.ctaPrimary}
                <ArrowUpRight size={18} />
              </a>
              <a href="#schedule" className="btn btn-ghost">
                {t.hero.ctaSecondary}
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
            initial={{ opacity: 0, x: 24 }}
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

          <div className="filter-bar" role="tablist" aria-label="Schedule filter">
            {[
              { id: "all", label: t.scheduleSection.filters.all },
              { id: "youth", label: t.scheduleSection.filters.youth },
              { id: "adults", label: t.scheduleSection.filters.adults },
            ].map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                className={`filter-btn ${filter === tabItem.id ? "active" : ""}`}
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
                initial={{ opacity: 0, y: 18 }}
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
                  className="btn btn-ghost"
                  style={{ width: "100%" }}
                  onClick={() => handleGroupSelect(item.groupKey)}
                >
                  {item.cta}
                  <ArrowUpRight size={16} />
                </a>
              </motion.article>
            ))}
          </div>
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
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: idx * 0.08 }}
                >
                  <div className="feature-icon">
                    <Icon size={22} />
                  </div>
                  <h3 className="font-display feature-title">{feat.title}</h3>
                  <p className="feature-desc">{feat.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {cmsPosts.length > 0 && (
          <section id="news" className="section container">
            <div className="section-head">
              <div>
                <div className="section-kicker">CLUB UPDATES</div>
                <h2 className="font-display">NEWS &amp; CHAMPIONS</h2>
              </div>
              <p className="section-desc">
                Latest club announcements, tournaments, and athlete highlights.
              </p>
            </div>

            <div className="features-grid">
              {cmsPosts.map((post) => (
                <article className="feature-card" key={post.id}>
                  {post.image_url && (
                    <img
                      src={post.image_url}
                      alt={post.title}
                      style={{
                        width: "100%",
                        height: 190,
                        objectFit: "cover",
                        borderRadius: 10,
                        marginBottom: 14,
                      }}
                    />
                  )}
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      flexWrap: "wrap",
                      marginBottom: 8,
                    }}
                  >
                    <span className="badge-level">{post.category || "News"}</span>
                    {post.badge_text && (
                      <span className="time-badge">{post.badge_text}</span>
                    )}
                  </div>
                  <h3 className="font-display feature-title">{post.title}</h3>
                  <p className="feature-desc">{post.description}</p>
                </article>
              ))}
            </div>
          </section>
        )}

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
              <h3 className="font-display" style={{ fontSize: 28, margin: 0 }}>
                {t.bookingSection.visitTitle}
              </h3>
              <p
                style={{ color: "var(--muted)", fontSize: 14, marginTop: 6 }}
              >
                {t.bookingSection.visitDesc}
              </p>

              <div className="info-list">
                <div className="info-row">
                  <MapPin size={18} color="#f87171" />
                  <div>
                    <strong>{t.bookingSection.addressLabel}</strong>
                    <span>{t.bookingSection.addressValue}</span>
                  </div>
                </div>

                <div className="info-row">
                  <Instagram size={18} color="#f87171" />
                  <div>
                    <strong>{t.bookingSection.instagramLabel}</strong>
                    <a
                      href="https://www.instagram.com/wrestling_gym/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t.bookingSection.instagramValue}
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="form-panel">
              {pendingRequestBanner && (
                <div className="success-box" style={{ marginBottom: 14 }}>
                  {pendingRequestBanner}
                </div>
              )}

              {submitted ? (
                <motion.div
                  className="success-box"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      fontWeight: 800,
                      fontSize: 17,
                      marginBottom: 6,
                    }}
                  >
                    <CheckCircle2 size={20} />
                    {t.bookingSection.successTitle}
                  </div>
                  <p style={{ margin: "0 0 14px", fontSize: 14 }}>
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
                    <div
                      style={{
                        color: "#fca5a5",
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      {submitError}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                  >
                    {submitting ? "..." : t.bookingSection.form.submitBtn}
                    <ArrowUpRight size={18} />
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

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
                <div className="section-kicker" style={{ marginBottom: 4 }}>
                  {t.loginSection.kicker}
                </div>
                <h2 className="font-display" style={{ margin: 0, fontSize: 30 }}>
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
                ✕ {t.adminPanel?.cancelNotesBtn || "Закрыть"}
              </button>
            </div>

            {authRedirectNotice && (
              <div className="success-box" style={{ margin: "0 0 14px", fontSize: 13 }}>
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
                  setPendingRequestBanner(
                    "Вход выполнен — ваша заявка на пробную тренировку успешно отправлена!"
                  );
                  setSubmitted(true);
                }}
              />
            </div>
          </div>
        </div>
      )}

      <footer className="container footer">
        <div>
          <strong style={{ color: "#fff" }}>WRESTLING GYM</strong> —{" "}
          {t.footer.clubText}
        </div>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <button
            type="button"
            className="footer-account-btn"
            onClick={() => {
              setAuthRedirectNotice("");
              setAccountOpen(true);
            }}
          >
            {t.loginSection.navLabel}
          </button>
          <a
            href="https://www.instagram.com/wrestling_gym/"
            target="_blank"
            rel="noreferrer"
          >
            {t.footer.instagramText}
          </a>
        </div>
      </footer>
    </>
  );
}
