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

export default function App() {
  const [lang, setLang] = useState("nl");
  const [filter, setFilter] = useState("all");
  const [accountOpen, setAccountOpen] = useState(false);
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

    if (!isSupabaseConfigured || !supabase) {
      setSubmitError(
        "База заявок ещё не подключена: добавьте ключи Supabase в настройках Vercel."
      );
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("trial_requests").insert([
      {
        name: formData.name.trim(),
        group_key: formData.groupKey,
        contact: formData.contact.trim(),
        notes: formData.notes.trim() || null,
        lang,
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
        transition={{ duration: 0.45, ease: "easeOut" }}
      >
        <div className="nav-inner">
          <a href="#" className="brand">
            <div className="brand-mark">WG</div>
            <div>
              <div className="brand-title">WRESTLING GYM</div>
              <div className="brand-sub">{t.brandSub}</div>
            </div>
          </a>

          <div className="nav-right">
            <nav className="nav-links">
              <a href="#rooster">{t.nav.schedule}</a>
              {cmsPosts.length > 0 && <a href="#nieuws">{t.newsSection?.kicker || "News"}</a>}
              <a href="#club">{t.nav.club}</a>
              <a href="#locatie">{t.nav.location}</a>
            </nav>

            <div className="nav-actions">
              <button
                type="button"
                className="nav-account-btn"
                onClick={() => setAccountOpen(true)}
              >
                {t.loginSection.navLabel}
              </button>

              <div
                className="lang-switcher"
                role="group"
                aria-label="Language switcher"
              >
                {[
                  { code: "nl", label: "NL" },
                  { code: "en", label: "EN" },
                  { code: "ru", label: "RU" },
                ].map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    className={`lang-btn ${lang === item.code ? "active" : ""}`}
                    onClick={() => setLang(item.code)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <a href="#proefles" className="nav-cta">
                {t.nav.cta}
              </a>
            </div>
          </div>
        </div>
      </motion.header>

      <main className="container">
        <section className="hero">
          <div>
            <motion.div
              key={`pill-${lang}`}
              className="pill"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <Dumbbell size={14} />
              {t.hero.locationBadge}
            </motion.div>

            <motion.h1
              key={`h1-${lang}`}
              className="font-display"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06 }}
            >
              {t.hero.titleLine1}
              <span>{t.hero.titleLine2}</span>
            </motion.h1>

            <motion.p
              key={`p-${lang}`}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12 }}
            >
              {t.hero.subtitle}
            </motion.p>

            <motion.div
              className="hero-buttons"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18 }}
            >
              <a href="#proefles" className="btn btn-primary">
                {t.hero.primaryCta}
                <ArrowUpRight size={18} />
              </a>
              <a href="#rooster" className="btn btn-ghost">
                {t.hero.secondaryCta}
              </a>
            </motion.div>

            <motion.div
              className="stats-row"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.24 }}
            >
              {t.hero.stats.map((stat) => (
                <div key={stat.label} className="stat-card">
                  <div className="stat-value">{stat.value}</div>
                  <div className="stat-label">{stat.label}</div>
                </div>
              ))}
            </motion.div>
          </div>

          <motion.aside
            className="hero-panel"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.14 }}
          >
            <div className="panel-header">
              <span style={{ fontWeight: 700, fontSize: 13 }}>
                {t.panel.header}
              </span>
              <span className="live-tag">
                <span className="live-dot" />
                {t.panel.liveTag}
              </span>
            </div>

            <div className="mat-preview">
              <h2 className="mat-title font-display">{t.panel.title}</h2>
              <p className="mat-sub">{t.panel.subtitle}</p>
              <div className="pill-list">
                {t.panel.chips.map((chip) => (
                  <span key={chip} className="mini-chip">
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gap: 10 }}>
              <div className="info-row" style={{ margin: 0 }}>
                <Calendar size={18} color="#f87171" />
                <div>
                  <strong>{t.panel.row1Title}</strong>
                  <span>{t.panel.row1Sub}</span>
                </div>
              </div>
              <div className="info-row" style={{ margin: 0 }}>
                <Calendar size={18} color="#60a5fa" />
                <div>
                  <strong>{t.panel.row2Title}</strong>
                  <span>{t.panel.row2Sub}</span>
                </div>
              </div>
            </div>
          </motion.aside>
        </section>

        <section id="rooster" className="section">
          <div className="section-head">
            <div>
              <div className="section-kicker">{t.scheduleSection.kicker}</div>
              <h2 className="font-display">{t.scheduleSection.title}</h2>
            </div>
            <p className="section-desc">{t.scheduleSection.desc}</p>
          </div>

          <div className="filter-bar">
            {[
              { id: "all", label: t.scheduleSection.filters.all },
              { id: "beginners", label: t.scheduleSection.filters.beginners },
              { id: "kinderen", label: t.scheduleSection.filters.kinderen },
              {
                id: "volwassenen",
                label: t.scheduleSection.filters.volwassenen,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`filter-btn ${filter === tab.id ? "active" : ""}`}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="schedule-grid">
            {visibleSchedule.map((item, idx) => (
              <motion.article
                key={`${lang}-${item.id}`}
                className="schedule-card"
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
              >
                <div>
                  <div className="card-top">
                    <span className="group-badge">{item.groupLabel}</span>
                    <span className="time-badge">{item.time}</span>
                  </div>
                  <div className="days-text">{item.days}</div>
                  <p className="desc-text">{item.desc}</p>
                </div>

                <div>
                  <div
                    style={{
                      fontSize: 12,
                      color: "#94a3b8",
                      marginBottom: 10,
                    }}
                  >
                    {t.scheduleSection.levelLabel}:{" "}
                    <strong style={{ color: "#e2e8f0" }}>{item.level}</strong>
                  </div>
                  <a
                    href="#proefles"
                    className="card-link"
                    onClick={() => handleGroupSelect(item.groupKey)}
                  >
                    {t.scheduleSection.applyPrefix} {item.groupLabel}
                    <ArrowUpRight size={16} />
                  </a>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        {cmsPosts.length > 0 && (
          <section id="nieuws" className="section">
            <div className="section-head">
              <div>
                <div className="section-kicker">
                  {t.newsSection?.kicker || "Новости клуба и турниры"}
                </div>
                <h2 className="font-display">
                  {t.newsSection?.title || "НОВОСТИ, ТУРНИРЫ И ЧЕМПИОНЫ"}
                </h2>
              </div>
              <p className="section-desc">
                {t.newsSection?.desc ||
                  "Свежие посты, итоги соревнований и объявления о чемпионах."}
              </p>
            </div>

            <div className="schedule-grid">
              {cmsPosts.map((post, idx) => (
                <motion.article
                  key={post.id}
                  className="schedule-card"
                  style={{ padding: 0, overflow: "hidden" }}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.06 }}
                >
                  <div>
                    {post.image_url && (
                      <img
                        src={post.image_url}
                        alt={post.title}
                        style={{
                          width: "100%",
                          height: 210,
                          objectFit: "cover",
                          display: "block",
                          borderBottom: "1px solid var(--border)",
                        }}
                      />
                    )}
                    <div style={{ padding: 20 }}>
                      <div className="card-top">
                        <span className="group-badge">
                          {post.category || "News"}
                        </span>
                        {post.badge_text && (
                          <span className="time-badge">{post.badge_text}</span>
                        )}
                      </div>
                      <h3
                        className="font-display"
                        style={{ fontSize: 24, margin: "10px 0 8px" }}
                      >
                        {post.title}
                      </h3>
                      <p className="desc-text" style={{ margin: 0 }}>
                        {post.description}
                      </p>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          </section>
        )}

        <section id="club" className="section">
          <div className="section-head">
            <div>
              <div className="section-kicker">{t.clubSection.kicker}</div>
              <h2 className="font-display">{t.clubSection.title}</h2>
            </div>
            <p className="section-desc">{t.clubSection.desc}</p>
          </div>

          <div className="features-grid">
            {t.clubSection.features.map((feat, idx) => {
              const IconComponent = FEATURE_ICONS[idx] || ShieldCheck;
              return (
                <motion.div
                  key={`${lang}-${feat.title}`}
                  className="feature-card"
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.06 }}
                >
                  <div className="icon-box">
                    <IconComponent size={20} />
                  </div>
                  <h3 className="feature-title">{feat.title}</h3>
                  <p className="feature-text">{feat.text}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        <section id="proefles" className="section">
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
                      {t.scheduleSection.items.map((item) => (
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
            if (e.target === e.currentTarget) setAccountOpen(false);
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
                onClick={() => setAccountOpen(false)}
              >
                ✕ {t.adminPanel?.cancelNotesBtn || "Закрыть"}
              </button>
            </div>

            <div className="account-modal-body">
              <MemberPortal lang={lang} />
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
            onClick={() => setAccountOpen(true)}
          >
            {t.loginSection.navLabel}
          </button>
          <a
            href="https://www.instagram.com/wrestling_gym/"
            target="_blank"
            rel="noreferrer"
            style={{ color: "var(--muted)", textDecoration: "none" }}
          >
            {t.footer.igText}
          </a>
        </div>
      </footer>
    </>
  );
}
