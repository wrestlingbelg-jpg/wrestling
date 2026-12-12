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
} from "lucide-react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

const GROUP_OPTIONS = [
  { key: "Beginners", label: "Beginners (Новички)" },
  { key: "Kinderen", label: "Kinderen (Дети)" },
  { key: "Volwassenen", label: "Volwassenen (Взрослые)" },
];

function buildWhatsAppLink(contact, name, groupKey) {
  const digits = (contact || "").replace(/[^\d]/g, "");
  if (!digits) return null;
  const text = encodeURIComponent(
    `Hallo ${name}! Je aanvraag voor een proefles bij Wrestling Gym (${groupKey}) is bevestigd.`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export default function AdminPanel() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [tab, setTab] = useState("requests");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [requests, setRequests] = useState([]);
  const [members, setMembers] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [notice, setNotice] = useState("");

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

    const [{ data: reqData, error: reqError }, { data: memData, error: memError }] =
      await Promise.all([
        supabase
          .from("trial_requests")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("members")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

    if (reqError || memError) {
      setNotice(
        "Ошибка загрузки данных из Supabase. Проверьте таблицы и политики RLS."
      );
    } else {
      setRequests(reqData || []);
      setMembers(memData || []);
    }
    setDataLoading(false);
  }, [session]);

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
      setLoginError("Неверный email или пароль.");
    }
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setRequests([]);
    setMembers([]);
  };

  const handleConfirmRequest = async (req) => {
    if (!supabase) return;
    setNotice("");

    const { error: updateErr } = await supabase
      .from("trial_requests")
      .update({ status: "confirmed" })
      .eq("id", req.id);

    if (updateErr) {
      setNotice("Не удалось подтвердить заявку.");
      return;
    }

    const { error: memberErr } = await supabase.from("members").insert([
      {
        full_name: req.name,
        group_key: req.group_key,
        contact: req.contact,
        coach_notes: req.notes || "Добавлен после пробной тренировки",
        active: true,
        request_id: req.id,
      },
    ]);

    if (memberErr) {
      setNotice(
        "Заявка подтверждена, но при добавлении в ученики возникла ошибка."
      );
    } else {
      setNotice(
        `Заявка для «${req.name}» подтверждена, спортсмен добавлен в список учеников.`
      );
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
      setNotice("Новый спортсмен добавлен в базу клуба.");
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

  const handleDeleteMember = async (memberId) => {
    if (!supabase) return;
    await supabase.from("members").delete().eq("id", memberId);
    await loadData();
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="admin-card">
        <h3 className="font-display" style={{ fontSize: 26, marginTop: 0 }}>
          SUPABASE НЕ НАСТРОЕН
        </h3>
        <p style={{ color: "var(--muted)", margin: 0 }}>
          Добавьте <code>VITE_SUPABASE_URL</code> и{" "}
          <code>VITE_SUPABASE_ANON_KEY</code> в Environment Variables на Vercel,
          затем сделайте Redeploy.
        </p>
      </div>
    );
  }

  if (authLoading) {
    return <div className="admin-card">Проверка сессии тренера...</div>;
  }

  if (!session) {
    return (
      <div className="admin-card" style={{ maxWidth: 460 }}>
        <h3 className="font-display" style={{ fontSize: 28, margin: "0 0 8px" }}>
          ВХОД ДЛЯ ТРЕНЕРА И АДМИНА
        </h3>
        <p style={{ color: "var(--muted)", fontSize: 14, margin: "0 0 18px" }}>
          Используйте учётную запись, созданную в Supabase Authentication.
        </p>

        <form onSubmit={handleLogin} className="form-grid">
          <label>
            Email
            <input
              type="email"
              required
              placeholder="coach@wrestling-gym.be"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Пароль
            <input
              type="password"
              required
              placeholder="••••••••"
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
            Войти в панель управления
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
            Вы вошли как:{" "}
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
              Заявки ({pendingCount} новых)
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
              Ученики ({members.length})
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
            Обновить
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleLogout}>
            <LogOut size={16} />
            Выйти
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
              { id: "pending", label: "Новые" },
              { id: "confirmed", label: "Подтверждённые" },
              { id: "rejected", label: "Отклонённые" },
              { id: "all", label: "Все" },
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
            <p style={{ color: "var(--muted)" }}>
              Заявок в выбранном статусе пока нет.
            </p>
          ) : (
            <div className="admin-list">
              {filteredRequests.map((req) => {
                const waUrl = buildWhatsAppLink(
                  req.contact,
                  req.name,
                  req.group_key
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
                        <span className="time-badge">{req.group_key}</span>
                        <span className={`status-pill status-${req.status}`}>
                          {req.status}
                        </span>
                      </div>
                      <div
                        style={{ fontSize: 13, color: "#cbd5e1", marginTop: 6 }}
                      >
                        Контакт: <strong>{req.contact}</strong>
                        {req.lang ? ` • Язык: ${req.lang.toUpperCase()}` : ""}
                      </div>
                      {req.notes && (
                        <div
                          style={{
                            fontSize: 13,
                            color: "var(--muted)",
                            marginTop: 4,
                          }}
                        >
                          Заметка: {req.notes}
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
                          Подтвердить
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
                          Отклонить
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
                          WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ padding: "8px 12px", fontSize: 13 }}
                        onClick={() => handleDeleteRequest(req.id)}
                        title="Удалить заявку"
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
              placeholder="Имя спортсмена"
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
              {GROUP_OPTIONS.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Телефон / WhatsApp / Email"
              value={newMember.contact}
              onChange={(e) =>
                setNewMember((p) => ({ ...p, contact: e.target.value }))
              }
            />
            <input
              type="text"
              placeholder="Заметка тренера"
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
              Добавить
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
                      {m.active ? "Активен" : "Пауза"}
                    </span>
                  </div>
                  <div
                    style={{ fontSize: 13, color: "#cbd5e1", marginTop: 4 }}
                  >
                    {m.contact}
                  </div>
                  {m.coach_notes && (
                    <div
                      style={{
                        fontSize: 13,
                        color: "var(--muted)",
                        marginTop: 4,
                      }}
                    >
                      {m.coach_notes}
                    </div>
                  )}
                </div>

                <div className="admin-actions">
                  <select
                    value={m.group_key}
                    onChange={(e) =>
                      handleMemberGroupChange(m.id, e.target.value)
                    }
                    style={{ width: "auto", padding: "8px 10px", fontSize: 13 }}
                  >
                    {GROUP_OPTIONS.map((g) => (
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
                    {m.active ? "На паузу" : "Активировать"}
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: "8px 12px", fontSize: 13 }}
                    onClick={() => handleDeleteMember(m.id)}
                    title="Удалить ученика"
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
