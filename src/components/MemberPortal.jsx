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
import MemberCabinet from "./MemberCabinet";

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

export default function MemberPortal({ lang = "nl", onQueuedRequestSubmitted, initialAuthMode = "login", initialView = "auto", scheduleItems = [] }) {
  const t = TRANSLATIONS[lang]?.loginPortal || TRANSLATIONS.nl.loginPortal;

  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState(initialAuthMode);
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

  const [viewMode, setViewMode] = useState(initialView);
  const [dbRole, setDbRole] = useState("");
  const [profiles, setProfiles] = useState([]);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [notices, setNotices] = useState([]);
  const [payments, setPayments] = useState([]);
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
  // only real admins may change roles; coaches manage everything else
  const canManageRoles =
    String(session?.user?.app_metadata?.role || "").toLowerCase() === "admin" ||
    String(dbRole).toLowerCase() === "admin";
  const effectiveView = !userIsAdmin
    ? "member"
    : viewMode === "auto"
    ? "admin"
    : viewMode;
  const showAdminView = effectiveView === "admin";

  useEffect(() => {
    setViewMode(initialView);
  }, [session?.user?.id, initialView]);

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

    const memberIds = (memberRows || []).map((m) => m.id);
    if (memberIds.length > 0) {
      const { data: paymentRows } = await supabase
        .from("membership_payments")
        .select("*")
        .in("member_id", memberIds)
        .order("period_month", { ascending: false });
      setPayments(paymentRows || []);
    } else {
      setPayments([]);
    }
    setDataLoading(false);
  }, [session, userIsAdmin]);

  useEffect(() => {
    if (session && !showAdminView) {
      loadMemberData();
    } else {
      setProfiles([]);
      setNotices([]);
      setPayments([]);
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
        const { data: accProfile, error: accProfileError } = await supabase
          .from("account_profiles")
          .select("status, active, approved, role")
          .eq("user_id", signedUser.id)
          .maybeSingle();

        const staffRole = ["admin", "coach"].includes(
          String(accProfile?.role || "").toLowerCase()
        );
        const statusText = String(accProfile?.status || "").toLowerCase();
        // coaches/admins are trusted by role; they are only blocked if explicitly disabled
        // no profile row = the account was deleted in the admin panel
        const isDeletedAccount = !accProfile && !accProfileError && !isAdminUser(signedUser);
        const isBlockedByApproval =
          isDeletedAccount ||
          (accProfile &&
          (staffRole
            ? ["rejected", "disabled"].includes(statusText)
            : accProfile.active === false ||
              accProfile.approved === false ||
              ["pending", "rejected", "disabled", "inactive"].includes(statusText)));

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
        <AdminPanel lang={lang} canManageRoles={canManageRoles} />
      </div>
    );
  }

  return (
    <MemberCabinet
      lang={lang}
      t={t}
      session={session}
      scheduleItems={scheduleItems}
      profiles={profiles}
      activeProfile={activeProfile}
      onSelectProfile={setSelectedMemberId}
      notices={notices}
      payments={payments}
      dataLoading={dataLoading}
      isStaff={userIsAdmin}
      onOpenAdmin={() => setViewMode("admin")}
      onRefresh={loadMemberData}
      onLogout={handleLogout}
      contactInput={contactInput}
      setContactInput={setContactInput}
      profileNotice={profileNotice}
      profileError={profileError}
      onSaveContact={handleSaveContact}
      noticeDate={noticeDate}
      setNoticeDate={setNoticeDate}
      reason={reason}
      setReason={setReason}
      comment={comment}
      setComment={setComment}
      absenceNotice={absenceNotice}
      absenceError={absenceError}
      sendingAbsence={sendingAbsence}
      onSendAbsence={handleSendAbsence}
    />
  );
}
