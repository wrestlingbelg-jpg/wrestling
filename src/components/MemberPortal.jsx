import React, { useCallback, useEffect, useState } from "react";
import {
  User,
  LogOut,
  Calendar,
  FileText,
  BellOff,
  RefreshCw,
  CheckCircle2,
  Phone,
  Shield,
  Eye,
  EyeOff,
  Clock3,
} from "lucide-react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { TRANSLATIONS } from "../translations";
import AdminPanel from "./AdminPanel";

function getTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isAdminUser(user) {
  if (!user) return false;
  // only app_metadata (set server-side); user_metadata can be edited by the user
  const metaRole = user.app_metadata?.role || "";
  return ["admin", "coach"].includes(String(metaRole).toLowerCase());
}

const PENDING_REQUEST_STORAGE_KEY = "wrestling_pending_trial_request_v1";

export default function MemberPortal({ lang = "nl", onQueuedRequestSubmitted }) {
  const t = TRANSLATIONS[lang]?.loginPortal || TRANSLATIONS.nl.loginPortal;

  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [pendingModal, setPendingModal] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [requestGroupKey, setRequestGroupKey] = useState("Beginners");
  const [requestNotes, setRequestNotes] = useState("");
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const [viewMode, setViewMode] = useState("auto");
  const [dbRole, setDbRole] = useState("");
  const [profiles, setProfiles] = useState([]);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [notices, setNotices] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);

  const [contactInput, setContactInput] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [profileError, setProfileError] = useState("");

  const [noticeDate, setNoticeDate] = useState(getTodayIso);
  const [reason, setReason] = useState("sick");
  const [comment, setComment] = useState("");
  const [absenceNotice, setAbsenceNotice] = useState("");
  const [absenceError, setAbsenceError] = useState("");
  const [sendingAbsence, setSendingAbsence] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) {
      setDbRole("");
      return;
    }
    supabase
      .from("account_profiles")
      .select("role")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        setDbRole(data?.role || "");
      });
  }, [session?.user]);

  const userIsAdmin =
    isAdminUser(session?.user) ||
    ["admin", "coach"].includes(String(dbRole).toLowerCase());
  const effectiveView = !userIsAdmin
    ? "member"
    : viewMode === "auto"
    ? "admin"
    : viewMode;
  const showAdminView = effectiveView === "admin";

  useEffect(() => {
    setViewMode("auto");
  }, [session?.user?.id]);

  const loadMemberData = useCallback(async () => {
    if (!supabase || !session?.user || showAdminView) return;
    setDataLoading(true);
    setProfileError("");

    const userEmail = (session.user.email || "").trim().toLowerCase();

    if (userEmail) {
      const { data: unlinkedMatches } = await supabase
        .from("members")
        .select("id, contact")
        .is("user_id", null)
        .ilike("contact", `%${userEmail}%`);

      const matchingIds = (unlinkedMatches || [])
        .filter((row) => (row.contact || "").toLowerCase().includes(userEmail))
        .map((row) => row.id);

      if (matchingIds.length > 0) {
        await supabase
          .from("members")
          .update({ user_id: session.user.id })
          .in("id", matchingIds);
      }
    }

    const [{ data: memberRows, error: memErr }, { data: noticeRows }] =
      await Promise.all([
        supabase
          .from("members")
          .select("*")
          .eq("user_id", session.user.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("attendance_notices")
          .select("*")
          .eq("user_id", session.user.id)
          .order("notice_date", { ascending: false })
          .limit(10),
      ]);

    if (!memErr) {
      const list = memberRows || [];
      setProfiles(list);
      if (list.length > 0) {
        setSelectedMemberId((prev) =>
          list.some((m) => m.id === prev) ? prev : list[0].id
        );
      } else {
        setSelectedMemberId("");
      }
    }

    setNotices(noticeRows || []);
    setDataLoading(false);
  }, [session, userIsAdmin]);

  useEffect(() => {
    if (session && !showAdminView) {
      loadMemberData();
    } else {
      setProfiles([]);
      setNotices([]);
      setSelectedMemberId("");
    }
  }, [session, userIsAdmin, loadMemberData]);

  const activeProfile =
    profiles.find((p) => p.id === selectedMemberId) || profiles[0] || null;

  useEffect(() => {
    if (activeProfile) {
      setContactInput(activeProfile.contact || "");
    } else {
      setContactInput("");
    }
  }, [activeProfile]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");
    if (!supabase) return;

    setSubmittingAuth(true);

    if (authMode === "login") {
      const { data: signInData, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setSubmittingAuth(false);
        setAuthError(error.message && error.message !== "Invalid login credentials" ? `${t.loginError} (${error.message})` : t.loginError);
        return;
      }

      const signedUser = signInData?.user;
      if (signedUser) {
        const { data: accProfile } = await supabase
          .from("account_profiles")
          .select("status, active, approved, role")
          .eq("user_id", signedUser.id)
          .maybeSingle();

        const isBlockedByApproval =
          accProfile &&
          (accProfile.active === false ||
            accProfile.approved === false ||
            ["pending", "rejected", "disabled", "inactive"].includes(
              String(accProfile.status || "").toLowerCase()
            ));

        if (isBlockedByApproval) {
          await supabase.auth.signOut();
          setSubmittingAuth(false);
          setAuthError(
            t.approvalPendingError ||
              "Ваш аккаунт ещё не одобрен администратором или ожидает проверки."
          );
          return;
        }
      }
      if (signedUser) {
        let queued = null;
        try {
          if (typeof window !== "undefined") {
            const rawQueued = window.sessionStorage.getItem(PENDING_REQUEST_STORAGE_KEY);
            if (rawQueued) {
              queued = JSON.parse(rawQueued);
            }
          }
        } catch (_err) {
          queued = null;
        }

        if (queued && (queued.name || queued.contact)) {
          const { error: reqInsertErr } = await supabase.from("trial_requests").insert([
            {
              name: queued.name || signedUser.email || "Athlete",
              group_key: queued.groupKey || "Beginners",
              contact: queued.contact || signedUser.email || "",
              notes: queued.notes || null,
              lang: queued.lang || lang,
              status: "pending",
            },
          ]);
          try {
            if (typeof window !== "undefined") {
              window.sessionStorage.removeItem(PENDING_REQUEST_STORAGE_KEY);
            }
          } catch (_err) {
            // ignore
          }
          setSubmittingAuth(false);
          if (reqInsertErr) {
            setAuthError(
              "Вход выполнен, но не удалось автоматически отправить сохранённую заявку."
            );
          } else if (typeof onQueuedRequestSubmitted === "function") {
            onQueuedRequestSubmitted(queued);
          }
          return;
        }
      }
      setSubmittingAuth(false);
    } else {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      const cleanEmail = email.trim();
      const contactParts = [cleanEmail, phone.trim()].filter(Boolean);
      const noteParts = [
        "[ACCOUNT_APPROVAL_REQUEST]",
        phone.trim() ? `Phone: ${phone.trim()}` : "",
        requestNotes.trim(),
      ].filter(Boolean);

      if (password.length < 6) {
        setSubmittingAuth(false);
        setAuthError(t.passwordTooShortError);
        return;
      }

      // 1) Create the real login account. It stays "pending" until a coach approves it.
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { full_name: fullName, phone: phone.trim() } },
      });

      const alreadyRegistered =
        (signUpError && /already|registered|exists/i.test(signUpError.message || "")) ||
        (signUpData?.user &&
          Array.isArray(signUpData.user.identities) &&
          signUpData.user.identities.length === 0);

      if (alreadyRegistered) {
        setSubmittingAuth(false);
        setAuthError(t.registerExistsError);
        return;
      }

      if (signUpError) {
        setSubmittingAuth(false);
        setAuthError(
          signUpError.message ? `${t.registerError} (${signUpError.message})` : t.registerError
        );
        return;
      }

      // The new account must not be signed in until a coach approves it.
      if (signUpData?.session) {
        await supabase.auth.signOut();
      }

      // 2) Create the request the coach sees in the admin panel.
      const { error } = await supabase.from("trial_requests").insert([
        {
          name: fullName || cleanEmail,
          group_key: requestGroupKey || "Beginners",
          contact: contactParts.join(" • "),
          notes: noteParts.join(" | "),
          lang,
          status: "pending",
        },
      ]);

      setSubmittingAuth(false);

      if (error) {
        setAuthError(t.registerError);
      } else {
        setPendingModal(true);
        setFirstName("");
        setLastName("");
        setPhone("");
        setRequestNotes("");
        setPassword("");
      }
    }
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  const handleSaveContact = async (e) => {
    e.preventDefault();
    if (!supabase || !activeProfile || !contactInput.trim()) return;
    setProfileNotice("");
    setProfileError("");

    const { error } = await supabase
      .from("members")
      .update({ contact: contactInput.trim() })
      .eq("id", activeProfile.id);

    if (error) {
      setProfileError(t.contactSaveError);
    } else {
      setProfileNotice(t.contactSavedNotice);
      await loadMemberData();
    }
  };

  const handleSendAbsence = async (e) => {
    e.preventDefault();
    if (!supabase || !session?.user || !activeProfile) return;
    setAbsenceNotice("");
    setAbsenceError("");
    setSendingAbsence(true);

    const { error } = await supabase.from("attendance_notices").insert([
      {
        member_id: activeProfile.id,
        user_id: session.user.id,
        notice_date: noticeDate,
        reason,
        comment: comment.trim() || null,
      },
    ]);

    setSendingAbsence(false);

    if (error) {
      setAbsenceError(t.absenceError);
    } else {
      setComment("");
      setAbsenceNotice(t.absenceSentNotice);
      await loadMemberData();
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="admin-card">
        <h3 className="font-display" style={{ fontSize: 26, marginTop: 0 }}>
          {t.notConfiguredTitle}
        </h3>
        <p style={{ color: "var(--muted)", margin: 0 }}>{t.notConfiguredDesc}</p>
      </div>
    );
  }

  if (authLoading) {
    return <div className="admin-card">{t.checkingSession}</div>;
  }

  if (!session) {
    return (
      <div className="auth-card">
        <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
          <button
            type="button"
            className={`filter-btn ${authMode === "login" ? "active" : ""}`}
            onClick={() => {
              setAuthMode("login");
              setAuthError("");
              setAuthNotice("");
            }}
          >
            {t.loginTab}
          </button>
          <button
            type="button"
            className={`filter-btn ${authMode === "register" ? "active" : ""}`}
            onClick={() => {
              setAuthMode("register");
              setAuthError("");
              setAuthNotice("");
            }}
          >
            {t.registerTab}
          </button>
        </div>

        <h3 className="font-display" style={{ fontSize: 28, margin: "0 0 8px" }}>
          {authMode === "login" ? t.loginTitle : t.registerTitle}
        </h3>
        <p style={{ color: "var(--muted)", fontSize: 14, margin: "0 0 18px" }}>
          {authMode === "login" ? t.loginDesc : t.registerDesc}
        </p>

        <form onSubmit={handleAuthSubmit} className="form-grid">
          {authMode === "register" && (
            <>
              <div className="auth-row-2">
                <label>
                  {t.firstNameLabel || "Имя"}
                  <input
                    type="text"
                    required
                    placeholder={t.firstNamePlaceholder || "Имя"}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </label>
                <label>
                  {t.lastNameLabel || "Фамилия"}
                  <input
                    type="text"
                    required
                    placeholder={t.lastNamePlaceholder || "Фамилия"}
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </label>
              </div>
            </>
          )}

          <label>
            {t.emailLabel}
            <input
              type="email"
              required
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder={t.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          {authMode === "register" && (
            <>
              <label>
                {t.phoneLabel || "Телефон / WhatsApp"}
                <input
                  type="tel"
                  required
                  placeholder={t.phonePlaceholder || "+32 ..."}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </label>

              <label>
                {t.groupSelectLabel || "Группа"}
                <select
                  value={requestGroupKey}
                  onChange={(e) => setRequestGroupKey(e.target.value)}
                >
                  {Object.entries(t.groups || { Beginners: "Beginners", Kinderen: "Kinderen", Volwassenen: "Volwassenen" }).map(
                    ([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    )
                  )}
                </select>
              </label>
            </>
          )}

          <label>
            {t.passwordLabel}
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={t.passwordPlaceholder}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingRight: 44 }}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                style={{
                  position: "absolute",
                  right: 10,
                  background: "none",
                  border: "none",
                  color: "var(--muted)",
                  cursor: "pointer",
                  padding: 4,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          {authMode === "register" && (
            <label>
              {t.requestNotesLabel || "Комментарий (необязательно)"}
              <input
                type="text"
                placeholder={t.requestNotesPlaceholder || ""}
                value={requestNotes}
                onChange={(e) => setRequestNotes(e.target.value)}
              />
            </label>
          )}

          {authError && (
            <div style={{ color: "#fca5a5", fontSize: 13, fontWeight: 700 }}>
              {authError}
            </div>
          )}
          {authNotice && (
            <div className="success-box" style={{ padding: 12, fontSize: 13 }}>
              {authNotice}
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={submittingAuth}>
            {submittingAuth ? "..." : authMode === "login" ? t.loginBtn : t.registerBtn}
          </button>
        </form>
        {pendingModal && (
          <div
            className="pending-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pending-modal-title"
          >
            <div className="pending-modal">
              <div className="pending-modal-icon">
                <Clock3 size={30} />
              </div>
              <h3 id="pending-modal-title">{t.pendingModalTitle}</h3>
              <p>{t.pendingModalText}</p>
              <button
                type="button"
                className="btn btn-primary"
                autoFocus
                onClick={() => {
                  setPendingModal(false);
                  setAuthMode("login");
                  setAuthError("");
                  setAuthNotice("");
                }}
              >
                {t.pendingModalBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (showAdminView) {
    return (
      <div style={{ display: "grid", gap: 14 }}>
        <div
          className="admin-card"
          style={{
            padding: "14px 18px",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            {t.loggedInAs}{" "}
            <strong style={{ color: "#fff" }}>{session.user.email}</strong>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="filter-btn active"
              onClick={() => setViewMode("admin")}
            >
              {t.switchToAdminBtn}
            </button>
            <button
              type="button"
              className="filter-btn"
              onClick={() => setViewMode("member")}
            >
              {t.switchToMemberBtn}
            </button>
          </div>
        </div>
        <AdminPanel lang={lang} />
      </div>
    );
  }

  const groupKey = activeProfile?.group_key || "Beginners";
  const groupLabel = t.groups?.[groupKey] || groupKey;
  const scheduleInfo =
    t.scheduleByGroup?.[groupKey] || t.scheduleByGroup.Beginners;

  return (
    <div className="admin-card">
      <div className="admin-topbar">
        <div>
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <span className="time-badge">
              <Shield
                size={13}
                style={{ marginRight: 5, verticalAlign: "-2px" }}
              />
              {t.memberBadge}
            </span>
            <span style={{ fontSize: 12, color: "#94a3b8" }}>
              {t.loggedInAs}{" "}
              <strong style={{ color: "#fff" }}>{session.user.email}</strong>
            </span>
          </div>

          {profiles.length > 1 && (
            <div
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                marginTop: 10,
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontSize: 13, color: "var(--muted)" }}>
                {t.selectAthleteLabel}
              </span>
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`filter-btn ${
                    activeProfile?.id === p.id ? "active" : ""
                  }`}
                  onClick={() => setSelectedMemberId(p.id)}
                >
                  {p.full_name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {userIsAdmin && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setViewMode("admin")}
            >
              {t.switchToAdminBtn}
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={loadMemberData}
            disabled={dataLoading}
          >
            <RefreshCw size={16} />
            {t.refreshBtn}
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleLogout}>
            <LogOut size={16} />
            {t.logoutBtn}
          </button>
        </div>
      </div>

      {!activeProfile ? (
        <div className="info-row" style={{ marginTop: 20 }}>
          <User size={20} color="#f87171" />
          <div>
            <strong>{t.noProfileTitle}</strong>
            <span>{t.noProfileDesc}</span>
          </div>
        </div>
      ) : (
        <div style={{ marginTop: 20, display: "grid", gap: 20 }}>
          <div className="admin-row">
            <div>
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <strong style={{ fontSize: 20 }}>
                  {activeProfile.full_name}
                </strong>
                <span className="time-badge">{groupLabel}</span>
                <span
                  className={`status-pill ${
                    activeProfile.active ? "status-confirmed" : "status-rejected"
                  }`}
                >
                  {activeProfile.active ? t.activeStatus : t.pausedStatus}
                </span>
              </div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>
                {t.groupLabel}:{" "}
                <strong style={{ color: "#e2e8f0" }}>{groupLabel}</strong> •{" "}
                {t.statusLabel}:{" "}
                <strong style={{ color: "#e2e8f0" }}>
                  {activeProfile.active ? t.activeStatus : t.pausedStatus}
                </strong>
              </div>
            </div>
          </div>

          <div className="schedule-grid">
            <div className="feature-card">
              <div className="icon-box">
                <Calendar size={20} />
              </div>
              <h3 className="feature-title">{t.scheduleTitle}</h3>
              <div className="days-text" style={{ marginTop: 4 }}>
                {scheduleInfo.days}
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: "#93c5fd",
                  fontWeight: 700,
                  marginTop: 4,
                }}
              >
                {scheduleInfo.time}
              </div>
              <p className="feature-text" style={{ marginTop: 8 }}>
                {t.gearReminder}
              </p>
            </div>

            <div className="feature-card">
              <div className="icon-box">
                <FileText size={20} />
              </div>
              <h3 className="feature-title">{t.coachNotesTitle}</h3>
              <p className="feature-text">
                {activeProfile.coach_notes || t.noCoachNotes}
              </p>
            </div>

            <div className="feature-card">
              <div className="icon-box">
                <Phone size={20} />
              </div>
              <h3 className="feature-title">{t.contactCardTitle}</h3>
              <form
                onSubmit={handleSaveContact}
                className="form-grid"
                style={{ gap: 10 }}
              >
                <label style={{ fontSize: 12 }}>
                  {t.contactLabel}
                  <input
                    type="text"
                    required
                    value={contactInput}
                    onChange={(e) => setContactInput(e.target.value)}
                  />
                </label>
                {profileError && (
                  <div
                    style={{ color: "#fca5a5", fontSize: 12, fontWeight: 700 }}
                  >
                    {profileError}
                  </div>
                )}
                {profileNotice && (
                  <div
                    style={{ color: "#6ee7b7", fontSize: 12, fontWeight: 700 }}
                  >
                    {profileNotice}
                  </div>
                )}
                <button
                  type="submit"
                  className="btn btn-ghost"
                  style={{ padding: "9px 14px", fontSize: 13 }}
                >
                  {t.saveContactBtn}
                </button>
              </form>
            </div>
          </div>

          <div className="booking-layout">
            <div className="form-panel">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 6,
                }}
              >
                <BellOff size={18} color="#f87171" />
                <h3 className="font-display" style={{ fontSize: 24, margin: 0 }}>
                  {t.absenceTitle}
                </h3>
              </div>
              <p
                style={{ color: "var(--muted)", fontSize: 13, margin: "0 0 14px" }}
              >
                {t.absenceDesc}
              </p>

              <form onSubmit={handleSendAbsence} className="form-grid">
                <label>
                  {t.absenceDateLabel}
                  <input
                    type="date"
                    required
                    value={noticeDate}
                    onChange={(e) => setNoticeDate(e.target.value)}
                  />
                </label>

                <label>
                  {t.absenceReasonLabel}
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  >
                    {Object.entries(t.reasons || {}).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {t.absenceCommentLabel}
                  <input
                    type="text"
                    placeholder={t.absenceCommentPlaceholder}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </label>

                {absenceError && (
                  <div
                    style={{ color: "#fca5a5", fontSize: 13, fontWeight: 700 }}
                  >
                    {absenceError}
                  </div>
                )}
                {absenceNotice && (
                  <div
                    className="success-box"
                    style={{ padding: 12, fontSize: 13 }}
                  >
                    <CheckCircle2
                      size={15}
                      style={{ marginRight: 6, verticalAlign: "-2px" }}
                    />
                    {absenceNotice}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={sendingAbsence}
                >
                  {sendingAbsence ? "..." : t.absenceSubmitBtn}
                </button>
              </form>
            </div>

            <div className="info-panel">
              <h3
                className="font-display"
                style={{ fontSize: 24, margin: "0 0 12px" }}
              >
                {t.recentNoticesTitle}
              </h3>
              {notices.length === 0 ? (
                <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>
                  {t.noNoticesYet}
                </p>
              ) : (
                <div className="admin-list">
                  {notices.map((n) => (
                    <div
                      key={n.id}
                      className="admin-row"
                      style={{ padding: 12 }}
                    >
                      <div>
                        <strong style={{ fontSize: 14 }}>{n.notice_date}</strong>
                        <span className="time-badge" style={{ marginLeft: 8 }}>
                          {t.reasons?.[n.reason] || n.reason}
                        </span>
                        {n.comment && (
                          <div
                            style={{
                              fontSize: 13,
                              color: "var(--muted)",
                              marginTop: 4,
                            }}
                          >
                            {n.comment}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
