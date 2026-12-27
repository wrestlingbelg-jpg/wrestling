import React, { useMemo, useState } from "react";
import {
  LayoutDashboard,
  Calendar,
  Wallet,
  BellOff,
  UserRound,
  RefreshCw,
  LogOut,
  CheckCircle2,
  Shield,
  FileText,
  Phone,
  Mail,
  Clock3,
} from "lucide-react";
import { euro, groupTitle, longDate, memberState } from "../lib/membership";
import MembershipCard from "./MembershipCard";

const CAB = {
  nl: {
    stTrial: "Proefperiode", stWaiting: "Wacht op betaling", refunded: "Terugbetaald", online: "Online", bank: "Overschrijving", cash: "Contant",
    nav: { overview: "Overzicht", schedule: "Rooster", payments: "Betalingen", absence: "Afwezigheid", profile: "Profiel" },
    hello: "Hallo",
    helloSub: "Hier vind je alles over je trainingen.",
    group: "Groep",
    status: "Status",
    paid: "Betaald",
    coachNote: "Bericht van de coach",
    quick: "Snelle acties",
    reportAbsence: "Afwezigheid melden",
    openSchedule: "Bekijk rooster",
    trainingDays: "Trainingsdagen",
    trainingTime: "Tijd",
    location: "Locatie",
    gear: "Neem sportkleding, schone worstelschoenen of sokken en water mee.",
    history: "Betalingsgeschiedenis",
    noPayments: "Nog geen betalingen geregistreerd.",
    period: "Periode",
    amount: "Bedrag",
    paidOn: "Betaald op",
    profileTitle: "Mijn gegevens",
    account: "Account",
    name: "Naam",
    changeHint: "Wil je van groep veranderen? Spreek de coach aan.",
    noProfileTitle: "Je account is actief",
    noProfileDesc: "De coach moet je nog aan een groep toevoegen. Daarna verschijnen je rooster, betalingen en afwezigheden hier.",
    staffSub: "Je bent ingelogd als beheerder of coach.",
    staffTitle: "Beheer de club in het beheerpaneel",
    staffDesc: "Daar vind je aanvragen, leerlingen, betalingen, nieuws en de site-editor. Dit account is niet aan een leerlingkaart gekoppeld, dus een persoonlijk rooster en betalingen zijn er niet.",
    staffBtn: "Beheerpaneel openen",
    admin: "Beheerpaneel",
    refresh: "Vernieuwen",
    logout: "Uitloggen",
    athlete: "Sporter",
  },
  en: {
    stTrial: "Trial", stWaiting: "Waiting for payment", refunded: "Refunded", online: "Online", bank: "Bank transfer", cash: "Cash",
    nav: { overview: "Overview", schedule: "Schedule", payments: "Payments", absence: "Absence", profile: "Profile" },
    hello: "Hello",
    helloSub: "Everything about your training in one place.",
    group: "Group",
    status: "Status",
    paid: "Paid",
    coachNote: "Message from the coach",
    quick: "Quick actions",
    reportAbsence: "Report absence",
    openSchedule: "View schedule",
    trainingDays: "Training days",
    trainingTime: "Time",
    location: "Location",
    gear: "Bring sports clothes, clean wrestling shoes or socks and water.",
    history: "Payment history",
    noPayments: "No payments recorded yet.",
    period: "Period",
    amount: "Amount",
    paidOn: "Paid on",
    profileTitle: "My details",
    account: "Account",
    name: "Name",
    changeHint: "Want to change group? Talk to the coach.",
    noProfileTitle: "Your account is active",
    noProfileDesc: "The coach still needs to add you to a group. After that your schedule, payments and absences will appear here.",
    staffSub: "You are signed in as an admin or coach.",
    staffTitle: "Manage the club in the admin panel",
    staffDesc: "Requests, students, payments, news and the site editor are there. This account is not linked to a student card, so it has no personal schedule or payments.",
    staffBtn: "Open admin panel",
    admin: "Admin panel",
    refresh: "Refresh",
    logout: "Log out",
    athlete: "Athlete",
  },
  ru: {
    stTrial: "Пробный период", stWaiting: "Ждёт оплаты", refunded: "Возвращено", online: "Онлайн", bank: "Перевод", cash: "Наличные",
    nav: { overview: "Обзор", schedule: "Расписание", payments: "Оплаты", absence: "Пропуски", profile: "Профиль" },
    hello: "Привет",
    helloSub: "Всё о ваших тренировках в одном месте.",
    group: "Группа",
    status: "Статус",
    paid: "Оплачено",
    coachNote: "Сообщение от тренера",
    quick: "Быстрые действия",
    reportAbsence: "Сообщить о пропуске",
    openSchedule: "Смотреть расписание",
    trainingDays: "Дни тренировок",
    trainingTime: "Время",
    location: "Адрес",
    gear: "Возьмите спортивную форму, чистые борцовки или носки и воду.",
    history: "История оплат",
    noPayments: "Оплат пока нет.",
    period: "Период",
    amount: "Сумма",
    paidOn: "Оплачено",
    profileTitle: "Мои данные",
    account: "Аккаунт",
    name: "Имя",
    changeHint: "Хотите сменить группу? Обратитесь к тренеру.",
    noProfileTitle: "Ваш аккаунт активен",
    noProfileDesc: "Тренеру осталось добавить вас в группу. После этого здесь появятся расписание, оплаты и пропуски.",
    staffSub: "Вы вошли как админ или тренер.",
    staffTitle: "Управление клубом — в панели управления",
    staffDesc: "Там заявки, ученики, оплаты, новости и редактор сайта. Этот аккаунт не привязан к карточке ученика, поэтому личного расписания и оплат здесь нет.",
    staffBtn: "Открыть панель управления",
    admin: "Панель управления",
    refresh: "Обновить",
    logout: "Выйти",
    athlete: "Спортсмен",
  },
};

const LOCALE = { nl: "nl-BE", en: "en-GB", ru: "ru-RU" };

function monthLabel(period, lang) {
  const [y, m] = String(period || "").split("-").map(Number);
  if (!y || !m) return period;
  const text = new Intl.DateTimeFormat(LOCALE[lang] || "nl-BE", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function initials(name, email) {
  const source = (name || "").trim() || (email || "").split("@")[0] || "?";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  return (parts.length >= 2 ? parts[0][0] + parts[1][0] : source.slice(0, 2)).toUpperCase();
}

export default function MemberCabinet({
  lang,
  t,
  session,
  scheduleItems = [],
  profiles,
  activeProfile,
  onSelectProfile,
  notices,
  payments,
  visits,
  clubPayments,
  settings,
  requests,
  onClaim,
  onAttest,
  dataLoading,
  isStaff,
  onOpenAdmin,
  onRefresh,
  onLogout,
  contactInput,
  setContactInput,
  profileNotice,
  profileError,
  onSaveContact,
  noticeDate,
  setNoticeDate,
  reason,
  setReason,
  comment,
  setComment,
  absenceNotice,
  absenceError,
  sendingAbsence,
  onSendAbsence,
}) {
  const c = CAB[lang] || CAB.nl;
  const [chosenTab, setTab] = useState("overview");
  const groupKey = activeProfile?.group_key || "Beginners";
  const groupLabel = groupTitle(groupKey, lang);
  // Same schedule as on the home page, including changes made in the site editor.
  const groupSchedule = scheduleItems.filter((item) => item.groupKey === groupKey);
  const scheduleRows = groupSchedule.length
    ? groupSchedule
    : [t.scheduleByGroup?.[groupKey] || t.scheduleByGroup?.Beginners || {}];
  const email = session.user.email;
  const fullName = activeProfile?.full_name || session.user.user_metadata?.full_name || email.split("@")[0];
  const myPayments = useMemo(
    () =>
      (payments || [])
        .filter((p) => !activeProfile || p.member_id === activeProfile.id)
        .sort((a, b) => String(b.period_month).localeCompare(String(a.period_month))),
    [payments, activeProfile]
  );
  const status = memberState(activeProfile, visits, settings);
  const owes = Boolean(activeProfile) && ["trial_over", "expired"].includes(status.state);
  // one history: yearly fees, and the monthly payments of before
  const history = [
    ...(clubPayments || [])
      .filter((p) => p.member_id === activeProfile?.id && ["paid", "refunded"].includes(p.status))
      .map((p) => ({ id: p.id, period: `${longDate(p.valid_from, lang)} – ${longDate(p.valid_until, lang)}`, amount: p.amount, how: c[p.method], ok: p.status === "paid", on: p.paid_at })),
    ...myPayments.filter((p) => p.status === "paid").map((p) => ({ id: p.id || p.period_month, period: monthLabel(p.period_month, lang), amount: p.amount, how: "", ok: true, on: p.paid_at })),
  ];
  const membership = activeProfile && (
    <MembershipCard key={activeProfile.id} lang={lang} member={activeProfile} status={status} settings={settings} groupLabel={groupLabel} payments={clubPayments} requests={requests} onClaim={onClaim} onAttest={onAttest} />
  );

  const tabs = activeProfile
    ? [
        ["overview", LayoutDashboard],
        ...(status.mayTrain ? [["schedule", Calendar]] : []),
        ["payments", Wallet],
        ...(status.mayTrain ? [["absence", BellOff]] : []),
        ["profile", UserRound],
      ]
    : [["overview", LayoutDashboard], ["profile", UserRound]];

  const tab = tabs.some(([key]) => key === chosenTab) ? chosenTab : "overview";
  const firstName = String(fullName).split(" ")[0];

  return (
    <div className="admin-card">
      <div className="cab-shell">
        <aside className="cab-sidebar">
          <div className="cabinet-id">
            <span className="user-avatar user-avatar-lg" aria-hidden="true">
              {initials(fullName, email)}
            </span>
            <div className="cabinet-id-text">
              <strong>{fullName}</strong>
              <small>{email}</small>
              {activeProfile && <span className="user-role">{["active", "legacy"].includes(status.state) ? groupLabel : status.state === "trial" ? c.stTrial : c.stWaiting}</span>}
            </div>
          </div>

          {profiles.length > 1 && (
            <label className="cabinet-switch">
              {c.athlete}
              <select value={activeProfile?.id || ""} onChange={(e) => onSelectProfile(e.target.value)}>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.full_name}</option>
                ))}
              </select>
            </label>
          )}

          <nav className="cab-nav" aria-label="Cabinet">
            {tabs.map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                className={`filter-btn ${tab === key ? "active" : ""}`}
                onClick={() => setTab(key)}
              >
                <Icon size={15} style={{ marginRight: 6, verticalAlign: "-2px" }} />
                {c.nav[key]}
                {key === "payments" && owes ? <span className="nav-dot" aria-hidden="true" /> : null}
              </button>
            ))}
          </nav>

          <div className="cab-side-actions">
            {isStaff && (
              <button type="button" className="btn btn-ghost" onClick={onOpenAdmin}>
                <Shield size={16} />
                {c.admin}
              </button>
            )}
            <button type="button" className="btn btn-ghost" onClick={onRefresh} disabled={dataLoading}>
              <RefreshCw size={16} />
              {c.refresh}
            </button>
            <button type="button" className="btn btn-ghost" onClick={onLogout}>
              <LogOut size={16} />
              {c.logout}
            </button>
          </div>
        </aside>

        <section className="cab-content">
          {tab === "overview" && (
            <div style={{ display: "grid", gap: 22 }}>
              <div>
                <h3 className="font-display" style={{ fontSize: 26, margin: "0 0 4px" }}>
                  {c.hello}, {firstName}!
                </h3>
                <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>{isStaff && !activeProfile ? c.staffSub : c.helloSub}</p>
              </div>

              {!activeProfile && isStaff ? (
                <div className="cabinet-empty is-staff">
                  <Shield size={26} />
                  <div>
                    <strong>{c.staffTitle}</strong>
                    <span>{c.staffDesc}</span>
                    <button type="button" className="btn btn-primary" onClick={onOpenAdmin}>
                      {c.staffBtn}
                    </button>
                  </div>
                </div>
              ) : !activeProfile ? (
                <div className="cabinet-empty">
                  <Clock3 size={26} />
                  <div>
                    <strong>{c.noProfileTitle}</strong>
                    <span>{c.noProfileDesc}</span>
                  </div>
                </div>
              ) : (
                <>
                  {status.state !== "legacy" && membership}
                  {status.mayTrain && <>
                  <div className="booking-layout">
                    <div className="info-panel">
                      <div className="cabinet-card-head"><Calendar size={18} /> <h4 className="font-display">{c.nav.schedule}</h4></div>
                      {scheduleRows.map((row, idx) => (
                        <div key={row.id || idx} style={{ marginTop: idx ? 12 : 0 }}>
                          {scheduleRows.length > 1 && <strong>{row.groupLabel}</strong>}
                          <div className="days-text">{row.days}</div>
                          <div className="cabinet-time">{row.time}</div>
                        </div>
                      ))}
                      <p style={{ color: "var(--muted)", fontSize: 13, margin: "10px 0 0" }}>{c.gear}</p>
                    </div>
                    <div className="info-panel">
                      <div className="cabinet-card-head"><FileText size={18} /> <h4 className="font-display">{c.coachNote}</h4></div>
                      <p style={{ margin: 0, color: activeProfile.coach_notes ? "var(--text)" : "var(--muted)", lineHeight: 1.6 }}>
                        {activeProfile.coach_notes || t.noCoachNotes}
                      </p>
                    </div>
                  </div>

                  <div className="form-panel">
                    <h4 className="font-display" style={{ fontSize: 18, margin: "0 0 12px" }}>{c.quick}</h4>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button type="button" className="btn btn-primary" onClick={() => setTab("absence")}>{c.reportAbsence}</button>
                      <button type="button" className="btn btn-ghost" onClick={() => setTab("schedule")}>{c.openSchedule}</button>
                    </div>
                  </div>
                  </>}
                </>
              )}
            </div>
          )}

          {tab === "schedule" && activeProfile && (
            <div style={{ display: "grid", gap: 18 }}>
              <h3 className="font-display" style={{ fontSize: 24, margin: 0 }}>{c.nav.schedule} • {groupLabel}</h3>
              <div className="stat-grid">
                {scheduleRows.map((row, idx) => {
                  const suffix = scheduleRows.length > 1 && row.groupLabel ? ` • ${row.groupLabel}` : "";
                  return (
                    <React.Fragment key={row.id || idx}>
                      <div className="stat-card static">
                        <span className="stat-value stat-text">{row.days}</span>
                        <span className="stat-label">{c.trainingDays}{suffix}</span>
                      </div>
                      <div className="stat-card static">
                        <span className="stat-value stat-text">{row.time}</span>
                        <span className="stat-label">{c.trainingTime}{suffix}</span>
                      </div>
                    </React.Fragment>
                  );
                })}
                <div className="stat-card static">
                  <span className="stat-value stat-text">August De Boeckstraat 2</span>
                  <span className="stat-label">{c.location} • Sint-Niklaas</span>
                </div>
              </div>
              <div className="info-panel"><p style={{ margin: 0 }}>{c.gear}</p></div>
            </div>
          )}

          {tab === "payments" && activeProfile && (
            <div style={{ display: "grid", gap: 18 }}>
              <h3 className="font-display" style={{ fontSize: 24, margin: 0 }}>{c.nav.payments}</h3>
              {membership}
              <div className="form-panel">
                <h4 className="font-display" style={{ fontSize: 18, margin: "0 0 12px" }}>{c.history}</h4>
                {history.length === 0 ? (
                  <p style={{ color: "var(--muted)", margin: 0 }}>{c.noPayments}</p>
                ) : (
                  <div className="pay-table" role="table">
                    <div className="pay-row pay-head" role="row">
                      <span>{c.period}</span><span>{c.amount}</span><span>{c.status}</span>
                    </div>
                    {history.map((p) => (
                      <div key={p.id} className="pay-row" role="row">
                        <span>{p.period}</span>
                        <span>{euro(p.amount, lang)}{p.how && <small className="pay-date">{p.how}</small>}</span>
                        <span>
                          <em className={`status-pill ${p.ok ? "status-confirmed" : "status-rejected"}`}>{p.ok ? c.paid : c.refunded}</em>
                          {p.ok && p.on && <small className="pay-date">{c.paidOn} {new Date(p.on).toLocaleDateString(LOCALE[lang] || "nl-BE")}</small>}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "absence" && activeProfile && (
            <div className="booking-layout">
              <div className="form-panel">
                <div className="cabinet-card-head"><BellOff size={18} color="#f87171" /> <h3 className="font-display" style={{ fontSize: 24, margin: 0 }}>{t.absenceTitle}</h3></div>
                <p style={{ color: "var(--muted)", fontSize: 13, margin: "6px 0 14px" }}>{t.absenceDesc}</p>
                <form onSubmit={onSendAbsence} className="form-grid">
                  <label>
                    {t.absenceDateLabel}
                    <input type="date" required value={noticeDate} onChange={(e) => setNoticeDate(e.target.value)} />
                  </label>
                  <label>
                    {t.absenceReasonLabel}
                    <select value={reason} onChange={(e) => setReason(e.target.value)}>
                      {Object.entries(t.reasons || {}).map(([key, label]) => (
                        <option key={key} value={key}>{label}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t.absenceCommentLabel}
                    <input type="text" placeholder={t.absenceCommentPlaceholder} value={comment} onChange={(e) => setComment(e.target.value)} />
                  </label>
                  {absenceError && <div style={{ color: "#fca5a5", fontSize: 13, fontWeight: 700 }}>{absenceError}</div>}
                  {absenceNotice && (
                    <div className="success-box" style={{ padding: 12, fontSize: 13 }}>
                      <CheckCircle2 size={15} style={{ marginRight: 6, verticalAlign: "-2px" }} />
                      {absenceNotice}
                    </div>
                  )}
                  <button type="submit" className="btn btn-primary" disabled={sendingAbsence}>
                    {sendingAbsence ? "..." : t.absenceSubmitBtn}
                  </button>
                </form>
              </div>
              <div className="info-panel">
                <h3 className="font-display" style={{ fontSize: 22, margin: "0 0 12px" }}>{t.recentNoticesTitle}</h3>
                {notices.length === 0 ? (
                  <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>{t.noNoticesYet}</p>
                ) : (
                  <div className="admin-list">
                    {notices.map((n) => (
                      <div key={n.id} className="admin-row" style={{ padding: 12 }}>
                        <div>
                          <strong style={{ fontSize: 14 }}>{n.notice_date}</strong>
                          <span className="time-badge" style={{ marginLeft: 8 }}>{t.reasons?.[n.reason] || n.reason}</span>
                          {n.comment && <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{n.comment}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "profile" && (
            <div style={{ display: "grid", gap: 18 }}>
              <h3 className="font-display" style={{ fontSize: 24, margin: 0 }}>{c.profileTitle}</h3>
              <div className="info-panel">
                <div className="profile-line"><UserRound size={16} /> <span>{c.name}</span> <strong>{fullName}</strong></div>
                <div className="profile-line"><Mail size={16} /> <span>{c.account}</span> <strong>{email}</strong></div>
                {activeProfile && <div className="profile-line"><Shield size={16} /> <span>{c.group}</span> <strong>{groupLabel}</strong></div>}
              </div>
              {activeProfile && (
                <div className="form-panel">
                  <div className="cabinet-card-head"><Phone size={18} /> <h4 className="font-display" style={{ fontSize: 18, margin: 0 }}>{t.contactCardTitle}</h4></div>
                  <form onSubmit={onSaveContact} className="form-grid" style={{ gap: 10, marginTop: 10 }}>
                    <label>
                      {t.contactLabel}
                      <input type="text" required value={contactInput} onChange={(e) => setContactInput(e.target.value)} />
                    </label>
                    {profileError && <div style={{ color: "#fca5a5", fontSize: 13, fontWeight: 700 }}>{profileError}</div>}
                    {profileNotice && <div style={{ color: "#6ee7b7", fontSize: 13, fontWeight: 700 }}>{profileNotice}</div>}
                    <button type="submit" className="btn btn-primary" style={{ justifySelf: "start" }}>{t.saveContactBtn}</button>
                  </form>
                  <p style={{ color: "var(--muted)", fontSize: 13, margin: "12px 0 0" }}>{c.changeHint}</p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
