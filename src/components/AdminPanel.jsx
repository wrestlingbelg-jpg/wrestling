import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Trash2,
  UserPlus,
  Users,
  ClipboardList,
  LogOut,
  MessageCircle,
  RefreshCw,
  BellOff,
  Pencil,
} from "lucide-react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { TRANSLATIONS } from "../translations";

const GROUP_KEYS = ["Beginners", "Kinderen", "Volwassenen"];

function interpolate(template, vars = {}) {
  return Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)),
    template || ""
  );
}

function buildWhatsAppLink(contact, name, groupLabel, template) {
  const digits = (contact || "").replace(/[^\d]/g, "");
  if (!digits) return null;
  const rawMessage =
    template ||
    "Hallo {name}! Je aanvraag voor een proefles bij Wrestling Gym ({group}) is bevestigd.";
  const text = encodeURIComponent(
    interpolate(rawMessage, { name, group: groupLabel })
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export default function AdminPanel({ lang = "nl" }) {
  const t = TRANSLATIONS[lang]?.adminPanel || TRANSLATIONS.nl.adminPanel;
  const groupOptions = GROUP_KEYS.map((key) => ({
    key,
    label: t.groups?.[key] || key,
  }));

  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [tab, setTab] = useState("requests");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [requests, setRequests] = useState([]);
  const [members, setMembers] = useState([]);
  const [absences, setAbsences] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteValue, setEditingNoteValue] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const [newMember, setNewMember] = useState({
    full_name: "",
    group_key: "Beginners",
    contact: "",
    coach_notes: "",
  });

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

  const loadData = useCallback(async () => {
    if (!supabase || !session) return;
    setDataLoading(true);
    setNotice("");

    const [
      { data: reqData, error: reqError },
      { data: memData, error: memError },
      { data: absData, error: absError },
    ] = await Promise.all([
      supabase
        .from("trial_requests")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("members")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("attendance_notices")
        .select("*")
        .order("notice_date", { ascending: false }),
    ]);

    if (reqError || memError || absError) {
      const details = [
        reqError && `trial_requests: ${reqError.message}`,
        memError && `members: ${memError.message}`,
        absError && `attendance_notices: ${absError.message}`,
      ]
        .filter(Boolean)
        .join(" | ");
      setNotice(details ? `${t.loadError} (${details})` : t.loadError);
    } else {
      setRequests(reqData || []);
      setMembers(memData || []);
      setAbsences(absData || []);
    }
    setDataLoading(false);
  }, [session, t.loadError]);

  useEffect(() => {
    if (session) {
      loadData();
    }
  }, [session, loadData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    if (!supabase) return;

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setLoginError(t.loginError);
    }
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setRequests([]);
    setMembers([]);
    setAbsences([]);
  };

  const handleConfirmRequest = async (req) => {
    if (!supabase) return;
    setNotice("");

    const { error: updateErr } = await supabase
      .from("trial_requests")
      .update({ status: "confirmed" })
      .eq("id", req.id);

    if (updateErr) {
      setNotice(t.confirmError);
      return;
    }

    const { error: memberErr } = await supabase.from("members").insert([
      {
        full_name: req.name,
        group_key: req.group_key,
        contact: req.contact,
        coach_notes: req.notes || t.defaultCoachNote,
        active: true,
        request_id: req.id,
      },
    ]);

    if (memberErr) {
      setNotice(t.memberAddError);
    } else {
      setNotice(interpolate(t.confirmSuccess, { name: req.name }));
    }

    await loadData();
  };

  const handleRejectRequest = async (id) => {
    if (!supabase) return;
    await supabase
      .from("trial_requests")
      .update({ status: "rejected" })
      .eq("id", id);
    await loadData();
  };

  const handleDeleteRequest = async (id) => {
    if (!supabase) return;
    await supabase.from("trial_requests").delete().eq("id", id);
    await loadData();
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!supabase || !newMember.full_name.trim() || !newMember.contact.trim()) {
      return;
    }

    const { error } = await supabase.from("members").insert([
      {
        full_name: newMember.full_name.trim(),
        group_key: newMember.group_key,
        contact: newMember.contact.trim(),
        coach_notes: newMember.coach_notes.trim() || null,
        active: true,
      },
    ]);

    if (!error) {
      setNewMember({
        full_name: "",
        group_key: "Beginners",
        contact: "",
        coach_notes: "",
      });
      setNotice(t.memberAddedNotice);
      await loadData();
    }
  };

  const handleMemberGroupChange = async (memberId, nextGroup) => {
    if (!supabase) return;
    await supabase
      .from("members")
      .update({ group_key: nextGroup })
      .eq("id", memberId);
    await loadData();
  };

  const handleToggleMemberActive = async (member) => {
    if (!supabase) return;
    await supabase
      .from("members")
      .update({ active: !member.active })
      .eq("id", member.id);
    await loadData();
  };

  const handleStartEditNote = (member) => {
    setEditingNoteId(member.id);
    setEditingNoteValue(member.coach_notes || "");
  };

  const handleCancelEditNote = () => {
    setEditingNoteId(null);
    setEditingNoteValue("");
  };

  const handleSaveCoachNote = async (memberId) => {
    if (!supabase) return;
    setSavingNote(true);
    const trimmed = editingNoteValue.trim();
    const { error } = await supabase
      .from("members")
      .update({ coach_notes: trimmed || null })
      .eq("id", memberId);
    setSavingNote(false);

    if (!error) {
      setEditingNoteId(null);
      setEditingNoteValue("");
      setNotice(t.coachNotesSavedNotice || "Заметка тренера сохранена.");
      await loadData();
    }
  };

  const handleDeleteAbsence = async (absenceId) => {
    if (!supabase) return;
    await supabase.from("attendance_notices").delete().eq("id", absenceId);
    await loadData();
  };

  const handleDeleteMember = async (memberId) => {
    if (!supabase) return;
    await supabase.from("members").delete().eq("id", memberId);
    await loadData();
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="admin-card">
        <h3 className="font-display" style={{ fontSize: 26, marginTop: 0 }}>
          {t.notConfiguredTitle}
        </h3>
        <p style={{ color: "var(--muted)", margin: 0 }}>
          {t.notConfiguredDescBefore}
          <code>VITE_SUPABASE_URL</code>
          {t.notConfiguredDescMiddle}
          <code>VITE_SUPABASE_ANON_KEY</code>
          {t.notConfiguredDescAfter}
        </p>
      </div>
    );
  }

  if (authLoading) {
    return <div className="admin-card">{t.checkingSession}</div>;
  }

  if (!session) {
    return (
      <div className="admin-card" style={{ maxWidth: 460 }}>
        <h3 className="font-display" style={{ fontSize: 28, margin: "0 0 8px" }}>
          {t.loginTitle}
        </h3>
        <p style={{ color: "var(--muted)", fontSize: 14, margin: "0 0 18px" }}>
          {t.loginDesc}
        </p>

        <form onSubmit={handleLogin} className="form-grid">
          <label>
            {t.emailLabel}
            <input
              type="email"
              required
              placeholder={t.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            {t.passwordLabel}
            <input
              type="password"
              required
              placeholder={t.passwordPlaceholder}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {loginError && (
            <div style={{ color: "#fca5a5", fontSize: 13, fontWeight: 700 }}>
              {loginError}
            </div>
          )}
          <button type="submit" className="btn btn-primary">
            {t.loginBtn}
          </button>
        </form>
      </div>
    );
  }

  const filteredRequests =
    statusFilter === "all"
      ? requests
      : requests.filter((item) => item.status === statusFilter);

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return (
    <div className="admin-card">
      <div className="admin-topbar">
        <div>
          <div style={{ fontSize: 12, color: "#94a3b8" }}>
            {t.loggedInAs}{" "}
            <strong style={{ color: "#fff" }}>{session.user.email}</strong>
          </div>
          <div
            style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}
          >
            <button
              type="button"
              className={`filter-btn ${tab === "requests" ? "active" : ""}`}
              onClick={() => setTab("requests")}
            >
              <ClipboardList
                size={15}
                style={{ marginRight: 6, verticalAlign: "-2px" }}
              />
              {interpolate(t.requestsTab, { count: pendingCount })}
            </button>
            <button
              type="button"
              className={`filter-btn ${tab === "members" ? "active" : ""}`}
              onClick={() => setTab("members")}
            >
              <Users
                size={15}
                style={{ marginRight: 6, verticalAlign: "-2px" }}
              />
              {interpolate(t.membersTab, { count: members.length })}
            </button>
            <button
              type="button"
              className={`filter-btn ${tab === "absences" ? "active" : ""}`}
              onClick={() => setTab("absences")}
            >
              <BellOff
                size={15}
                style={{ marginRight: 6, verticalAlign: "-2px" }}
              />
              {interpolate(t.absencesTab || "Пропуски ({count})", {
                count: absences.length,
              })}
            </button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={loadData}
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

      {notice && (
        <div className="success-box" style={{ marginTop: 16 }}>
          {notice}
        </div>
      )}

      {tab === "requests" ? (
        <div style={{ marginTop: 20 }}>
          <div className="filter-bar">
            {[
              { id: "pending", label: t.statusFilters.pending },
              { id: "confirmed", label: t.statusFilters.confirmed },
              { id: "rejected", label: t.statusFilters.rejected },
              { id: "all", label: t.statusFilters.all },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`filter-btn ${statusFilter === f.id ? "active" : ""}`}
                onClick={() => setStatusFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredRequests.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>{t.noRequestsInStatus}</p>
          ) : (
            <div className="admin-list">
              {filteredRequests.map((req) => {
                const groupLabel = t.groups?.[req.group_key] || req.group_key;
                const statusLabel =
                  t.statusFilters?.[req.status] || req.status;
                const waUrl = buildWhatsAppLink(
                  req.contact,
                  req.name,
                  groupLabel,
                  t.whatsappMessage
                );
                return (
                  <div key={req.id} className="admin-row">
                    <div>
                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <strong style={{ fontSize: 16 }}>{req.name}</strong>
                        <span className="time-badge">{groupLabel}</span>
                        <span className={`status-pill status-${req.status}`}>
                          {statusLabel}
                        </span>
                      </div>
                      <div
                        style={{ fontSize: 13, color: "#cbd5e1", marginTop: 6 }}
                      >
                        {t.contactLabel} <strong>{req.contact}</strong>
                        {req.lang
                          ? ` • ${t.langLabel} ${req.lang.toUpperCase()}`
                          : ""}
                      </div>
                      {req.notes && (
                        <div
                          style={{
                            fontSize: 13,
                            color: "var(--muted)",
                            marginTop: 4,
                          }}
                        >
                          {t.noteLabel} {req.notes}
                        </div>
                      )}
                    </div>

                    <div className="admin-actions">
                      {req.status !== "confirmed" && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: "8px 14px", fontSize: 13 }}
                          onClick={() => handleConfirmRequest(req)}
                        >
                          <CheckCircle2 size={16} />
                          {t.confirmBtn}
                        </button>
                      )}
                      {req.status === "pending" && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ padding: "8px 14px", fontSize: 13 }}
                          onClick={() => handleRejectRequest(req.id)}
                        >
                          <XCircle size={16} />
                          {t.rejectBtn}
                        </button>
                      )}
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-ghost"
                          style={{ padding: "8px 14px", fontSize: 13 }}
                        >
                          <MessageCircle size={16} />
                          {t.whatsappBtn}
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ padding: "8px 12px", fontSize: 13 }}
                        onClick={() => handleDeleteRequest(req.id)}
                        title={t.deleteRequestTitle}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === "absences" ? (
        <div style={{ marginTop: 20 }}>
          {absences.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>
              {t.noAbsencesYet || "Уведомлений о пропусках пока нет."}
            </p>
          ) : (
            <div className="admin-list">
              {absences.map((a) => {
                const matchedMember = members.find((m) => m.id === a.member_id);
                const memberName =
                  matchedMember?.full_name || t.unknownMember || "Участник";
                const memberGroup = matchedMember?.group_key
                  ? t.groups?.[matchedMember.group_key] || matchedMember.group_key
                  : null;
                const reasonText =
                  t.absenceReasons?.[a.reason] || a.reason;

                return (
                  <div key={a.id} className="admin-row">
                    <div>
                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <strong style={{ fontSize: 16 }}>{memberName}</strong>
                        <span className="time-badge">{a.notice_date}</span>
                        {memberGroup && (
                          <span className="status-pill status-confirmed">
                            {memberGroup}
                          </span>
                        )}
                        <span className="status-pill status-pending">
                          {reasonText}
                        </span>
                      </div>
                      {a.comment && (
                        <div
                          style={{
                            fontSize: 13,
                            color: "#cbd5e1",
                            marginTop: 6,
                          }}
                        >
                          {t.noteLabel} {a.comment}
                        </div>
                      )}
                    </div>

                    <div className="admin-actions">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ padding: "8px 12px", fontSize: 13 }}
                        onClick={() => handleDeleteAbsence(a.id)}
                        title={t.deleteAbsenceTitle || "Удалить уведомление"}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div style={{ marginTop: 20 }}>
          <form onSubmit={handleAddMember} className="add-member-grid">
            <input
              type="text"
              required
              placeholder={t.newMemberNamePlaceholder}
              value={newMember.full_name}
              onChange={(e) =>
                setNewMember((p) => ({ ...p, full_name: e.target.value }))
              }
            />
            <select
              value={newMember.group_key}
              onChange={(e) =>
                setNewMember((p) => ({ ...p, group_key: e.target.value }))
              }
            >
              {groupOptions.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder={t.newMemberContactPlaceholder}
              value={newMember.contact}
              onChange={(e) =>
                setNewMember((p) => ({ ...p, contact: e.target.value }))
              }
            />
            <input
              type="text"
              placeholder={t.newMemberNotesPlaceholder}
              value={newMember.coach_notes}
              onChange={(e) =>
                setNewMember((p) => ({ ...p, coach_notes: e.target.value }))
              }
            />
            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: "10px 14px" }}
            >
              <UserPlus size={16} />
              {t.addMemberBtn}
            </button>
          </form>

          <div className="admin-list" style={{ marginTop: 18 }}>
            {members.map((m) => (
              <div key={m.id} className="admin-row">
                <div>
                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <strong style={{ fontSize: 16 }}>{m.full_name}</strong>
                    <span
                      className={`status-pill ${
                        m.active ? "status-confirmed" : "status-rejected"
                      }`}
                    >
                      {m.active ? t.activeStatus : t.pausedStatus}
                    </span>
                  </div>
                  <div
                    style={{ fontSize: 13, color: "#cbd5e1", marginTop: 4 }}
                  >
                    {m.contact}
                  </div>
                  {editingNoteId === m.id ? (
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        flexWrap: "wrap",
                        marginTop: 8,
                      }}
                    >
                      <input
                        type="text"
                        placeholder={
                          t.coachNotesPlaceholder || "Заметка тренера..."
                        }
                        value={editingNoteValue}
                        onChange={(e) => setEditingNoteValue(e.target.value)}
                        style={{
                          width: "min(360px, 100%)",
                          padding: "7px 10px",
                          fontSize: 13,
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ padding: "7px 12px", fontSize: 12 }}
                        disabled={savingNote}
                        onClick={() => handleSaveCoachNote(m.id)}
                      >
                        {t.saveNotesBtn || "Сохранить"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ padding: "7px 12px", fontSize: 12 }}
                        onClick={handleCancelEditNote}
                      >
                        {t.cancelNotesBtn || "Отмена"}
                      </button>
                    </div>
                  ) : (
                    m.coach_notes && (
                      <div
                        style={{
                          fontSize: 13,
                          color: "var(--muted)",
                          marginTop: 4,
                        }}
                      >
                        {t.noteLabel} {m.coach_notes}
                      </div>
                    )
                  )}
                </div>

                <div className="admin-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: "8px 12px", fontSize: 13 }}
                    onClick={() => handleStartEditNote(m)}
                  >
                    <Pencil size={14} />
                    {t.editNotesBtn || "Заметка"}
                  </button>

                  <select
                    value={m.group_key}
                    onChange={(e) =>
                      handleMemberGroupChange(m.id, e.target.value)
                    }
                    style={{ width: "auto", padding: "8px 10px", fontSize: 13 }}
                  >
                    {groupOptions.map((g) => (
                      <option key={g.key} value={g.key}>
                        {g.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: "8px 12px", fontSize: 13 }}
                    onClick={() => handleToggleMemberActive(m)}
                  >
                    {m.active ? t.pauseBtn : t.activateBtn}
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: "8px 12px", fontSize: 13 }}
                    onClick={() => handleDeleteMember(m.id)}
                    title={t.deleteMemberTitle}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
