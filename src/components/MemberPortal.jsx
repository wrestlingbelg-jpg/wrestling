import React, { useCallback, useEffect, useState } from "react";
import { mailReturnUrl } from "../lib/recovery";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { TRANSLATIONS } from "../translations";
import AdminPanel from "./AdminPanel";
import AuthScreen, { authText } from "./AuthScreen";
import { endRecovery } from "../lib/recovery";
import { getMembershipSettings, mailMember, MEMBERSHIP_KEY } from "../lib/membership";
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

export default function MemberPortal({ lang = "nl", onQueuedRequestSubmitted, initialAuthMode = "login", initialView = "auto", scheduleItems = [], onAdminView, onAuthView, authNotice = "", authPhoto, recovery = null, onRecoveryEnd, onClose }) {
  const t = TRANSLATIONS[lang]?.loginPortal || TRANSLATIONS.nl.loginPortal;

  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState(recovery === "ok" ? "newPassword" : recovery === "expired" ? "forgot" : initialAuthMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState(recovery === "expired" ? authText(lang).expired : "");
  const [authInfo, setAuthInfo] = useState("");
  const [pendingModal, setPendingModal] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [requestGroupKey, setRequestGroupKey] = useState(""); // the person chooses, nothing is chosen beforehand
  const [requestNotes, setRequestNotes] = useState("");
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const [viewMode, setViewMode] = useState(initialView);
  const [dbRole, setDbRole] = useState("");
  const [profiles, setProfiles] = useState([]);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [notices, setNotices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [visits, setVisits] = useState([]);
  const [clubPayments, setClubPayments] = useState([]);
  const [settings, setSettings] = useState(() => getMembershipSettings());
  const [requests, setRequests] = useState([]); // certificates of the OCMW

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
      // these tables exist after SQL script 9; without them the cabinet works as before
      const [{ data: visitRows }, { data: clubRows }, { data: settingRows }, { data: requestRows }] = await Promise.all([
        supabase.from("trial_visits").select("*").in("member_id", memberIds),
        supabase.from("club_payments").select("*").in("member_id", memberIds).order("created_at", { ascending: false }),
        supabase.from("site_content_overrides").select("*").eq("content_key", MEMBERSHIP_KEY),
        supabase.from("ocmw_requests").select("*").in("member_id", memberIds),
      ]);
      setRequests(requestRows || []);
      setVisits(visitRows || []);
      setClubPayments(clubRows || []);
      setSettings(getMembershipSettings(settingRows || []));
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

  // Both return true when it worked. The coach still has to confirm.
  const handleClaim = async (member) => {
    const { error } = await supabase.rpc("claim_club_payment", { p_member: member.id });
    if (error) return false;
    mailMember(member.id);
    await loadMemberData();
    return true;
  };
  const handleAttest = async (member, file) => {
    const extension = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }[file.type];
    const path = `${session.user.id}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("attesten").upload(path, file, { contentType: file.type });
    if (uploadError) return false;
    const { error } = await supabase.rpc("submit_ocmw", { p_member: member.id, p_path: path, p_name: file.name });
    if (error) return false;
    mailMember(member.id);
    await loadMemberData();
    return true;
  };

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
              authText(lang).queuedError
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
        options: { emailRedirectTo: mailReturnUrl(lang), data: { taal: lang, full_name: fullName, phone: phone.trim() } },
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
        setRequestGroupKey("");
        setRequestNotes("");
        setPassword("");
      }
    }
  };

  // "Forgot password": step 1, send the link.
  const handleForgot = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setAuthError("");
    setSubmittingAuth(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: mailReturnUrl(lang),
    });
    setSubmittingAuth(false);
    const x = authText(lang);
    if (!error) setPendingModal(true); // the same answer whether or not the account exists
    else if (error.status === 429 || /rate_limit/.test(error.code || "")) setAuthError(x.tooMany);
    else setAuthError(x.mailError);
  };

  // Step 2, after the link in the e-mail: save the new password.
  const handleNewPassword = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    const x = authText(lang);
    setAuthError("");
    setSubmittingAuth(true);
    const { error } = await supabase.auth.updateUser({ password, data: { taal: lang } });
    if (error) {
      setSubmittingAuth(false);
      if (error.code === "same_password") setAuthError(x.samePassword);
      else if (error.code === "weak_password") setAuthError(x.weakPassword);
      else if (/session/i.test(`${error.code} ${error.name}`)) leaveRecovery("forgot", x.expired);
      else setAuthError(x.passwordError);
      return;
    }
    // The normal login follows, with its check that the coach approved the account.
    if (session?.user?.email) setEmail(session.user.email);
    await supabase.auth.signOut();
    setSubmittingAuth(false);
    leaveRecovery("login", "");
    setAuthInfo(x.changed);
  };

  const leaveRecovery = (mode, error) => {
    endRecovery();
    setPassword("");
    setAuthMode(mode);
    setAuthError(error);
    onRecoveryEnd?.();
  };

  // Without a session there is nothing to change the password of: ask for a new link.
  useEffect(() => {
    if (authMode === "newPassword" && !authLoading && !submittingAuth && !session) {
      leaveRecovery("forgot", authText(lang).expired);
    }
  }, [authMode, authLoading, submittingAuth, session]);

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

  if (!session || authMode === "newPassword") {
    return (
      <AuthScreen
        t={t}
        lang={lang}
        mode={authMode}
        onMode={(next) => {
          setAuthMode(next);
          setAuthError("");
          setAuthInfo("");
          setPendingModal(false);
        }}
        values={{ firstName, lastName, email, phone, group: requestGroupKey, password, note: requestNotes }}
        setters={{
          firstName: setFirstName,
          lastName: setLastName,
          email: setEmail,
          phone: setPhone,
          group: setRequestGroupKey,
          password: setPassword,
          note: setRequestNotes,
        }}
        onSubmit={{ forgot: handleForgot, newPassword: handleNewPassword }[authMode] || handleAuthSubmit}
        busy={submittingAuth}
        error={authError}
        sent={pendingModal}
        notice={authInfo || authNotice}
        photo={authPhoto}
        onOpen={onAuthView}
        onClose={onClose}
      />
    );
  }

  if (showAdminView) {
    return (
      <AdminPanel
        lang={lang}
        canManageRoles={canManageRoles}
        onFullScreen={onAdminView}
        onClose={onClose}
        onMemberView={() => setViewMode("member")}
      />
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
      visits={visits}
      clubPayments={clubPayments}
      settings={settings}
      requests={requests}
      onClaim={() => handleClaim(activeProfile)}
      onAttest={(file) => handleAttest(activeProfile, file)}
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
