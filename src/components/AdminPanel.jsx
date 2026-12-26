import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BellOff,
  CheckCircle2,
  ClipboardList,
  Eye,
  Handshake,
  EyeOff,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Newspaper,
  PanelsTopLeft,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  UserCog,
  UserPlus,
  UserRound,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { useConfirm } from "./ConfirmDialog";
import SiteEditor from "./SiteEditor";
import SponsorManager from "./admin/SponsorManager";
import VideoManager from "./admin/VideoManager";
import { PostPhotoField } from "./admin/PhotoField";
import { adminText } from "./admin/adminText";
import { prepareImage } from "../lib/images";
import { hasCyrillic, mtTranslate } from "../lib/translate";
import { unsaved } from "../lib/unsaved";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { TRANSLATIONS } from "../translations";
import logoUrl from "../assets/logo-small.webp";

const GROUP_KEYS = ["Beginners", "Kinderen", "Volwassenen"];

const OVERVIEW_TEXT = {
  nl: {
        newRequests: "Nieuwe aanvragen", pendingAccounts: "Accounts wachten", activeMembers: "Actieve leerlingen",
    paidMonth: "Betaald deze maand", unpaid: "Nog niet betaald", absences: "Afwezigheidsmeldingen",
    allClear: "Alles is afgehandeld. Geen openstaande aanvragen.",
    open: "Openen", requestSub: "Nieuwe aanvraag", accountSub: "Account wacht op goedkeuring",
    quickPost: "Nieuw bericht", quickSite: "Site bewerken", quickMember: "Leerlingen",
  },
  en: {
        newRequests: "New requests", pendingAccounts: "Accounts waiting", activeMembers: "Active students",
    paidMonth: "Paid this month", unpaid: "Not paid yet", absences: "Absence notices",
    allClear: "All clear. No pending requests.",
    open: "Open", requestSub: "New request", accountSub: "Account waiting for approval",
    quickPost: "New post", quickSite: "Edit site", quickMember: "Students",
  },
  ru: {
        newRequests: "Новые заявки", pendingAccounts: "Аккаунты ждут", activeMembers: "Активные ученики",
    paidMonth: "Оплатили в этом месяце", unpaid: "Ещё не оплатили", absences: "Уведомления о пропусках",
    allClear: "Всё обработано. Новых заявок нет.",
    open: "Открыть", requestSub: "Новая заявка", accountSub: "Аккаунт ждёт одобрения",
    quickPost: "Новый пост", quickSite: "Редактировать сайт", quickMember: "Ученики",
  },
};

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

const TR_LANGS = ["nl", "en", "ru"];
const emptyTr = () =>
  Object.fromEntries(
    TR_LANGS.map((l) => [l, { title: "", category: "", badge_text: "", description: "" }])
  );
const mergeTr = (saved) => {
  const base = emptyTr();
  if (saved && typeof saved === "object") {
    TR_LANGS.forEach((l) => {
      base[l] = { ...base[l], ...(saved[l] || {}) };
    });
  }
  return base;
};
const cleanTr = (tr) => {
  const out = {};
  TR_LANGS.forEach((l) => {
    const row = {};
    Object.entries(tr?.[l] || {}).forEach(([k, v]) => {
      if (typeof v === "string" && v.trim()) row[k] = v.trim();
    });
    if (Object.keys(row).length) out[l] = row;
  });
  return out;
};

const TR_FIELDS = ["title", "category", "badge_text", "description"];
const isRussianPost = (fields) => hasCyrillic(`${fields.title} ${fields.description}`);
// The language a post is written in needs no translation tab.
const translationTargets = (fields) => TR_LANGS.filter((l) => !(l === "ru" && isRussianPost(fields)));

// Builds the translations of a post. For every field, in this order:
//  1. text typed by hand in the translation editor (`fields.translations`) wins;
//  2. an existing translation is kept while the main text has not changed;
//  3. otherwise (empty, or main text changed) it is translated automatically.
// `failed` lists what could not be translated; the site shows the main text there.
async function buildPostTranslations(fields, previousFields = null, previous = null) {
  const src = isRussianPost(fields) ? "ru" : "Autodetect";
  const clean = (value) => String(value || "").trim();
  const translations = {};
  const failed = [];
  for (const lang of translationTargets(fields)) {
    const row = {};
    for (const key of TR_FIELDS) {
      const text = clean(fields[key]);
      if (!text) continue;
      const saved = clean(previous?.[lang]?.[key]);
      const draft = fields.translations ? clean(fields.translations[lang]?.[key]) : saved;
      const unchanged = previousFields && clean(previousFields[key]) === text;
      if (draft && (draft !== saved || unchanged)) {
        row[key] = draft;
        continue;
      }
      try {
        row[key] = await mtTranslate(text, lang, src);
      } catch (_e) {
        failed.push(`${lang.toUpperCase()}: ${key}`);
      }
    }
    if (Object.keys(row).length) translations[lang] = row;
  }
  return { translations, failed };
}

function PostTranslationsEditor({ t, form, onChange }) {
  const targets = translationTargets(form);
  const [active, setActive] = useState("nl");
  const current = targets.includes(active) ? active : targets[0];
  const setField = (key, value) =>
    onChange({
      ...form.translations,
      [current]: { ...form.translations[current], [key]: value },
    });
  const row = form.translations[current] || {};
  return (
    <details className="tr-editor" open>
      <summary>{t.cmsTrHeading}</summary>
      <p className="tr-hint">{t.cmsTrHint}</p>
      <div className="tr-tabs" role="group" aria-label={t.cmsTrHeading}>
        {targets.map((l) => (
          <button
            key={l}
            type="button"
            className={`filter-btn tr-tab ${l === current ? "is-active" : ""}`}
            aria-pressed={l === current}
            onClick={() => setActive(l)}
          >
            {l.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="form-grid" style={{ gap: 10 }}>
        <label>
          {t.cmsTrTitle}
          <input type="text" value={row.title || ""} onChange={(e) => setField("title", e.target.value)} />
        </label>
        <div className="auth-row-2">
          <label>
            {t.cmsTrCategory}
            <input type="text" value={row.category || ""} onChange={(e) => setField("category", e.target.value)} />
          </label>
          {form.badge_text.trim() && (
            <label>
              {t.cmsTrBadge}
              <input type="text" value={row.badge_text || ""} onChange={(e) => setField("badge_text", e.target.value)} />
            </label>
          )}
        </div>
        <label>
          {t.cmsTrDesc}
          <textarea rows={6} value={row.description || ""} onChange={(e) => setField("description", e.target.value)} />
        </label>
      </div>
    </details>
  );
}

// The panel fills the window only while the real panel is on screen (not a login or a message).
function FullScreen({ onChange }) {
  useEffect(() => {
    onChange?.(true);
    return () => onChange?.(false);
  }, [onChange]);
  return null;
}

function PostForm({ t, x, form, setForm, upload, busy, isNew, onSubmit, onCancel }) {
  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  return (
    <form className="adm-panel adm-post-form" onSubmit={onSubmit}>
      <PostPhotoField x={x} value={form.image_url} upload={upload} onChange={(image_url) => setForm((f) => ({ ...f, image_url }))} />
      <div className="adm-fields">
        <label>
          {x.title}
          <input type="text" required value={form.title} onChange={set("title")} />
        </label>
        <div className="adm-two">
          <label>
            {x.category}
            <input type="text" placeholder={x.categoryHint} value={form.category} onChange={set("category")} />
          </label>
          <label>
            {x.badge} ({x.optional})
            <input type="text" value={form.badge_text} onChange={set("badge_text")} />
          </label>
        </div>
        <label>
          {x.text}
          <textarea rows={9} required value={form.description} onChange={set("description")} />
        </label>
        <label className="adm-check">
          <input type="checkbox" checked={form.published} onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))} />
          {x.published}
        </label>
        {isNew ? (
          <p className="adm-hint">{x.autoTranslate}</p>
        ) : (
          <PostTranslationsEditor t={t} form={form} onChange={(translations) => setForm((f) => ({ ...f, translations }))} />
        )}
        <div className="admin-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? x.busy : isNew ? x.publish : x.save}</button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={onCancel}>{x.cancel}</button>
        </div>
      </div>
    </form>
  );
}

const DATE_LOCALE = { nl: "nl-BE", en: "en-GB", ru: "ru-RU" };

export default function AdminPanel({ lang = "nl", canManageRoles = false, onFullScreen, onClose, onMemberView }) {
  const x = adminText(lang);
  const t = TRANSLATIONS[lang]?.adminPanel || TRANSLATIONS.nl.adminPanel;
  const groupOptions = GROUP_KEYS.map((key) => ({
    key,
    label: t.groups?.[key] || key,
  }));

  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [tab, setTab] = useState("overview");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [requests, setRequests] = useState([]);
  const [members, setMembers] = useState([]);
  const [absences, setAbsences] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paymentMonth, setPaymentMonth] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  });
  const [feeDrafts, setFeeDrafts] = useState({});
  const [savingFeeId, setSavingFeeId] = useState(null);
  const [togglingPaymentId, setTogglingPaymentId] = useState(null);
  const [cmsPosts, setCmsPosts] = useState([]);
  const [cmsOverrides, setCmsOverrides] = useState([]);
  const [postForm, setPostForm] = useState({
    title: "",
    category: "",
    badge_text: "",
    image_url: "",
    description: "",
    published: true,
    translations: emptyTr(),
  });
  const [editingPostId, setEditingPostId] = useState(null);
  const [editingPostForm, setEditingPostForm] = useState({
    title: "",
    category: "",
    badge_text: "",
    image_url: "",
    description: "",
    published: true,
    translations: emptyTr(),
  });
  const [savingPost, setSavingPost] = useState(false);

  const [creatingPost, setCreatingPost] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState(null);
  const [accountGroupDrafts, setAccountGroupDrafts] = useState({});
  const [editingAccountForm, setEditingAccountForm] = useState({
    email: "",
    role: "member",
    member_id: "",
  });
  const [savingAccount, setSavingAccount] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeBad, setNoticeBad] = useState(false);
  useEffect(() => {
    if (!notice) {
      setNoticeBad(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setNotice(""), 8000);
    return () => window.clearTimeout(timer);
  }, [notice]);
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

  const [sponsorRequests, setSponsorRequests] = useState([]);
  const [sponsorReady, setSponsorReady] = useState(true); // false until script 8 has been run
  const loadSponsorRequests = useCallback(async () => {
    if (!supabase || !session) return;
    const { data, error } = await supabase
      .from("sponsor_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error) setSponsorRequests(data || []);
    if (!error || ["42P01", "PGRST205"].includes(error.code)) setSponsorReady(!error);
  }, [session]);

  const loadData = useCallback(async () => {
    if (!supabase || !session) return;
    loadSponsorRequests();
    setDataLoading(true);

    const [
      { data: reqData, error: reqError },
      { data: memData, error: memError },
      { data: absData, error: absError },
      { data: accData, error: accError },
      { data: payData, error: payError },
      { data: postsData },
      { data: overridesData },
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
      supabase
        .from("account_profiles")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("membership_payments")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("site_posts")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("site_content_overrides")
        .select("*"),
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
      if (accError) {
        setNotice((prev) =>
          prev
            ? `${prev} | account_profiles: ${accError.message}`
            : `account_profiles: ${accError.message}`
        );
      } else {
        setAccounts(accData || []);
      }
      if (!payError) {
        setPayments(payData || []);
      }
      setMembers((prevMembers) => {
        const nextList = memData || [];
        setFeeDrafts((prevDrafts) => {
          const updated = { ...prevDrafts };
          nextList.forEach((m) => {
            if (updated[m.id] === undefined) {
              updated[m.id] =
                m.monthly_fee !== undefined && m.monthly_fee !== null
                  ? String(m.monthly_fee)
                  : "0";
            }
          });
          return updated;
        });
        return nextList;
      });
      setCmsPosts(postsData || []);
      setCmsOverrides(overridesData || []);
    }
    setDataLoading(false);
  }, [session, t.loadError, loadSponsorRequests]);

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

  const handleLogoutRun = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setRequests([]);
    setMembers([]);
    setAbsences([]);
  };

  const handleConfirmRequestRun = async (req) => {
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

    const isAccountRequest = String(req.notes || "").includes("[ACCOUNT_APPROVAL_REQUEST]");
    const reqEmail = String(req.contact || "").split("•")[0].trim().toLowerCase();

    // Reuse an existing member card instead of creating a duplicate.
    let memberId =
      members.find((m) => m.request_id === req.id)?.id ||
      (isAccountRequest && reqEmail
        ? members.find((m) => String(m.contact || "").toLowerCase().includes(reqEmail))?.id
        : null) ||
      null;

    if (!memberId) {
      const { data: created, error: memberErr } = await supabase
        .from("members")
        .insert([
          {
            full_name: req.name,
            group_key: req.group_key,
            contact: req.contact,
            // members see this field, so the service text of account requests must not go in
            coach_notes: isAccountRequest ? null : req.notes || t.defaultCoachNote,
            active: true,
            request_id: req.id,
          },
        ])
        .select("id")
        .single();

      if (memberErr) {
        setNotice(t.memberAddError);
        await loadData();
        return;
      }
      memberId = created?.id || null;
    }

    let message = interpolate(t.confirmSuccess, { name: req.name });

    // Account requests: switch on the login account that was created at registration.
    if (isAccountRequest && reqEmail) {
      const { data: profile } = await supabase
        .from("account_profiles")
        .select("user_id")
        .ilike("email", reqEmail)
        .maybeSingle();

      if (profile?.user_id) {
        await supabase
          .from("account_profiles")
          .update({
            approved: true,
            active: true,
            status: "active",
            member_id: memberId,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", profile.user_id);
        if (memberId) {
          await supabase.from("members").update({ user_id: profile.user_id }).eq("id", memberId);
        }
        message += " " + (t.accountActivatedNote || "Аккаунт активирован, участник может войти.");
      } else {
        message +=
          " " +
          (t.accountMissingNote ||
            "Аккаунта для входа с этим e-mail ещё нет: участнику нужно зарегистрироваться заново.");
      }
    }

    setNotice(message);
    await loadData();
  };

  const emailOf = (value) => String(value || "").split("•")[0].trim().toLowerCase();
  const isAccountRequest = (r) => String(r?.notes || "").includes("[ACCOUNT_APPROVAL_REQUEST]");

  const findAccountRequest = (acc) => {
    const em = String(acc.email || "").trim().toLowerCase();
    if (!em) return null;
    return (
      requests
        .filter((r) => isAccountRequest(r) && emailOf(r.contact) === em)
        .sort((x, y) => String(y.created_at || "").localeCompare(String(x.created_at || "")))[0] ||
      null
    );
  };

  const findCardForAccount = (acc) => {
    const em = String(acc.email || "").trim().toLowerCase();
    const linked =
      members.find((m) => m.user_id === acc.user_id || (acc.member_id && m.id === acc.member_id)) ||
      null;
    const waiting =
      !linked && em
        ? members.find((m) => !m.user_id && String(m.contact || "").toLowerCase().includes(em)) ||
          null
        : null;
    return { linked, waiting };
  };

  // One button: approve the account, create (or reuse) the student card, put it in a group.
  const handleAddAccountToStudentsRun = async (acc) => {
    if (!supabase) return;
    setNotice("");

    const accReq = findAccountRequest(acc);
    const { linked, waiting } = findCardForAccount(acc);
    const existing = linked || waiting;
    const em = String(acc.email || "").trim();
    const groupKey =
      accountGroupDrafts[acc.user_id] || existing?.group_key || accReq?.group_key || "Beginners";

    let cardId = existing?.id || null;

    if (existing) {
      const { error } = await supabase
        .from("members")
        .update({ group_key: groupKey, user_id: acc.user_id, active: true })
        .eq("id", existing.id);
      if (error) {
        setNotice(t.memberAddError);
        return;
      }
    } else {
      const { data: created, error } = await supabase
        .from("members")
        .insert([
          {
            full_name: accReq?.name || em.split("@")[0] || "—",
            group_key: groupKey,
            contact: accReq?.contact || em,
            coach_notes: null,
            active: true,
            user_id: acc.user_id,
            request_id: accReq?.id || null,
          },
        ])
        .select("id")
        .single();
      if (error) {
        setNotice(t.memberAddError);
        return;
      }
      cardId = created?.id || null;
    }

    const { error: accErr } = await supabase
      .from("account_profiles")
      .update({
        approved: true,
        active: true,
        status: "active",
        member_id: cardId,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", acc.user_id);

    if (accErr) {
      setNotice(t.accountSaveError || "Не удалось обновить учётную запись.");
      return;
    }

    if (accReq && accReq.status !== "confirmed") {
      await supabase.from("trial_requests").update({ status: "confirmed" }).eq("id", accReq.id);
    }

    setNotice(
      interpolate(t.accountAddedNotice || "{email}: добавлен в группу {group}.", {
        email: em || acc.user_id,
        group: t.groups?.[groupKey] || groupKey,
      })
    );
    await loadData();
  };

  const handleRejectRequestRun = async (id) => {
    if (!supabase) return;
    await supabase
      .from("trial_requests")
      .update({ status: "rejected" })
      .eq("id", id);
    await loadData();
  };

  const handleDeleteRequestRun = async (id) => {
    if (!supabase) return;
    await supabase.from("trial_requests").delete().eq("id", id);
    await loadData();
  };

  const handleAddMemberRun = async (e) => {
    e.preventDefault();
    if (!supabase || !newMember.full_name.trim() || !newMember.contact.trim()) {
      return;
    }

    const contactTrim = newMember.contact.trim();
    const matchedAccount = accounts.find(
      (a) =>
        a.email &&
        a.role === "member" &&
        contactTrim.toLowerCase().includes(String(a.email).trim().toLowerCase())
    );

    const { data: created, error } = await supabase
      .from("members")
      .insert([
        {
          full_name: newMember.full_name.trim(),
          group_key: newMember.group_key,
          contact: contactTrim,
          coach_notes: newMember.coach_notes.trim() || null,
          active: true,
          user_id: matchedAccount?.user_id || null,
        },
      ])
      .select("id")
      .single();

    if (!error) {
      // The person already registered with this e-mail: switch the account on too.
      if (matchedAccount && created?.id) {
        await supabase
          .from("account_profiles")
          .update({
            approved: true,
            active: true,
            status: "active",
            member_id: created.id,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", matchedAccount.user_id);
      }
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

  const handleMemberGroupChangeRun = async (memberId, nextGroup) => {
    if (!supabase) return;
    await supabase
      .from("members")
      .update({ group_key: nextGroup })
      .eq("id", memberId);
    await loadData();
  };

  const handleToggleMemberActiveRun = async (member) => {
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

  const handleSaveCoachNoteRun = async (memberId) => {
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

  const handleDeleteAbsenceRun = async (absenceId) => {
    if (!supabase) return;
    await supabase.from("attendance_notices").delete().eq("id", absenceId);
    await loadData();
  };

  const handleStartEditAccount = (acc) => {
    setEditingAccountId(acc.user_id);
    setEditingAccountForm({
      email: acc.email || "",
      role: acc.role || "member",
      member_id: acc.member_id || "",
    });
  };

  const handleCancelEditAccount = () => {
    setEditingAccountId(null);
    setEditingAccountForm({ email: "", role: "member", member_id: "" });
  };

  const handleSaveAccountRun = async (acc) => {
    if (!supabase) return;
    setSavingAccount(true);
    setNotice("");

    const nextRole = ["member", "coach", "admin"].includes(editingAccountForm.role)
      ? editingAccountForm.role
      : "member";

    const { error } = await supabase
      .from("account_profiles")
      .update({
        role: nextRole,
        // a coach/admin must be able to log in right away
        ...(nextRole !== "member"
          ? { approved: true, active: true, status: "active" }
          : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", acc.user_id);

    setSavingAccount(false);

    if (error) {
      setNotice(t.accountSaveError || "Не удалось обновить учётную запись.");
      return;
    }

    setEditingAccountId(null);
    setNotice(
      interpolate(t.accountSavedNotice || "Учётная запись «{email}» обновлена.", {
        email: acc.email,
      })
    );
    await loadData();
  };

  const handleDeleteAccountRun = async (acc) => {
    if (!supabase) return;
    // Removes the login itself, not only the profile row (SQL script 7).
    const { error } = await supabase.rpc("delete_account", { target_user_id: acc.user_id });

    if (error) {
      setNotice(
        error.code === "PGRST202"
          ? t.accountDeleteNeedsSql
          : `${t.accountDeleteError} (${error.message})`
      );
      return;
    }

    if (editingAccountId === acc.user_id) {
      handleCancelEditAccount();
    }
    setNotice(t.accountDeletedNotice || "Учётная запись удалена.");
    await loadData();
  };

  const uploadMediaFile = async (file, folder, options) => {
    if (!supabase || !file) return null;
    let image;
    try {
      image = await prepareImage(file, options);
    } catch (_err) {
      setNotice(x.badImage);
      setNoticeBad(true);
      return null;
    }
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${image.ext}`;
    const { error: upErr } = await supabase.storage
      .from("site-media")
      .upload(path, image.blob, { upsert: false, contentType: image.blob.type || undefined, cacheControl: "31536000" });
    if (upErr) {
      setNotice(x.uploadError);
      setNoticeBad(true);
      return null;
    }
    const { data } = supabase.storage.from("site-media").getPublicUrl(path);
    if (!data?.publicUrl) return null;
    return options?.logo ? { logo: data.publicUrl, plate: image.plate } : data.publicUrl;
  };
  const uploadSitePhoto = (file) => uploadMediaFile(file, "site");
  const uploadLogo = (file) => uploadMediaFile(file, "sponsors", { maxSide: 1600, logo: true });
  const uploadPostPhoto = (file) => uploadMediaFile(file, "posts");

  const handleCreatePostRun = async (e) => {
    e.preventDefault();
    if (!supabase || !postForm.title.trim() || !postForm.description.trim()) return;
    setNotice("");

    setSavingPost(true);
    const built = await buildPostTranslations(postForm);
    // incomplete: save the post without translations, they are retried when the admin panel opens
    const translations = built.failed.length ? null : built.translations;

    const { error } = await supabase.from("site_posts").insert([
      {
        title: postForm.title.trim(),
        category: postForm.category.trim() || "News",
        badge_text: postForm.badge_text.trim() || null,
        image_url: postForm.image_url.trim() || null,
        description: postForm.description.trim(),
        published: Boolean(postForm.published),
        ...(translations ? { translations } : {}),
      },
    ]);

    setSavingPost(false);

    if (error) {
      setNotice(t.cmsPostError || "Не удалось сохранить пост.");
      return;
    }

    setPostForm({
      title: "",
      category: "",
      badge_text: "",
      image_url: "",
      description: "",
      published: true,
      translations: emptyTr(),
    });
    setCreatingPost(false);
    setNotice(t.cmsPostSavedNotice || "Пост сохранён.");
    await loadData();
  };

  const handleStartEditPost = (post) => {
    setEditingPostId(post.id);
    setEditingPostForm({
      title: post.title || "",
      category: post.category || "",
      badge_text: post.badge_text || "",
      image_url: post.image_url || "",
      description: post.description || "",
      published: post.published !== false,
      translations: mergeTr(post.translations),
    });
  };

  const handleSaveEditPostRun = async (postId) => {
    const post0 = cmsPosts.find((p) => p.id === postId);
    if (!supabase || !editingPostForm.title.trim() || !editingPostForm.description.trim()) return;
    setNotice("");

    setSavingPost(true);
    const { translations, failed } = await buildPostTranslations(
      editingPostForm,
      post0,
      post0?.translations
    );

    const { error } = await supabase
      .from("site_posts")
      .update({
        title: editingPostForm.title.trim(),
        category: editingPostForm.category.trim() || "News",
        badge_text: editingPostForm.badge_text.trim() || null,
        image_url: editingPostForm.image_url.trim() || null,
        description: editingPostForm.description.trim(),
        published: Boolean(editingPostForm.published),
        translations,
        updated_at: new Date().toISOString(),
      })
      .eq("id", postId);
    setSavingPost(false);

    if (error) {
      setNotice(t.cmsPostError || "Не удалось сохранить пост.");
      return;
    }

    setEditingPostId(null);
    setNotice(
      failed.length
        ? `${t.cmsPostSavedNotice} ${t.cmsTrAutoError} (${failed.join(", ")})`
        : t.cmsPostSavedNotice || "Пост сохранён."
    );
    await loadData();
  };

  const handleDeletePostRun = async (post) => {
    if (!supabase) return;
    const { error } = await supabase.from("site_posts").delete().eq("id", post.id);
    if (error) {
      setNotice(t.cmsPostError || "Не удалось удалить пост.");
      return;
    }
    setNotice(t.cmsPostDeletedNotice || "Пост удалён.");
    await loadData();
  };

  // Existing posts without translations get them automatically (once per post per session).
  const translatedIdsRef = React.useRef(new Set());
  useEffect(() => {
    if (!supabase || cmsPosts.length === 0) return;
    const todo = cmsPosts.filter(
      (post) =>
        !translatedIdsRef.current.has(post.id) &&
        (!post.translations || Object.keys(post.translations).length === 0)
    );
    if (todo.length === 0) return;
    todo.forEach((post) => translatedIdsRef.current.add(post.id));
    let cancelled = false;
    (async () => {
      let saved = 0;
      for (const post of todo) {
        try {
          const { translations, failed } = await buildPostTranslations(post);
          if (failed.length) continue; // retried the next time the admin panel is opened
          const { error } = await supabase
            .from("site_posts")
            .update({ translations })
            .eq("id", post.id);
          if (!error) saved += 1;
        } catch (_e) {
          // leave for the next time the admin panel is opened
        }
      }
      if (!cancelled && saved > 0) await loadData();
    })();
    return () => {
      cancelled = true;
    };
  }, [cmsPosts, loadData]);

  // Rows of site_content_overrides: [{ lang, content_key, value_json }]
  const handleSaveSite = async (rows) => {
    if (!supabase || rows.length === 0) return false;
    setNotice("");
    const now = new Date().toISOString();
    const { error } = await supabase.from("site_content_overrides").upsert(
      rows.map((row) => {
        const saved = cmsOverrides.find((o) => o.content_key === row.content_key && o.lang === row.lang);
        // fields of this row that the editor does not show stay as they are
        const value_json = ["photos", "videos", "design", "layout", "sponsors", "sponsor_packs"].includes(row.content_key)
          ? row.value_json
          : { ...(saved?.value_json || {}), ...row.value_json };
        return { lang: row.lang, content_key: row.content_key, value_json, updated_at: now };
      }),
      { onConflict: "lang,content_key" }
    );
    if (error) {
      setNotice(x.saveError);
      setNoticeBad(true);
      return false;
    }
    await loadData();
    setNotice(x.saved);
    return true;
  };

  const handleSaveMemberFeeRun = async (member) => {
    if (!supabase) return;
    setSavingFeeId(member.id);
    setNotice("");
    const rawVal = String(feeDrafts[member.id] ?? member.monthly_fee ?? "0").replace(",", ".");
    const parsedFee = Number.parseFloat(rawVal);
    const safeFee = Number.isFinite(parsedFee) && parsedFee >= 0 ? Number(parsedFee.toFixed(2)) : 0;

    const { error } = await supabase
      .from("members")
      .update({ monthly_fee: safeFee })
      .eq("id", member.id);

    setSavingFeeId(null);
    if (error) {
      setNotice(`Ошибка сохранения суммы взноса: ${error.message}`);
      return;
    }
    setNotice(`Ежемесячный взнос для «${member.full_name}» обновлён: ${safeFee.toFixed(2)} €`);
    await loadData();
  };

  const handleTogglePaymentStatusRun = async (member, existingPayment) => {
    if (!supabase) return;
    setTogglingPaymentId(`${member.id}-${paymentMonth}`);
    setNotice("");

    const rawVal = String(feeDrafts[member.id] ?? existingPayment?.amount ?? member.monthly_fee ?? "0").replace(",", ".");
    const parsedFee = Number.parseFloat(rawVal);
    const amount = Number.isFinite(parsedFee) && parsedFee >= 0 ? Number(parsedFee.toFixed(2)) : 0;

    const isCurrentlyPaid = existingPayment?.status === "paid";
    const nextStatus = isCurrentlyPaid ? "unpaid" : "paid";
    const paidAt = nextStatus === "paid" ? new Date().toISOString() : null;

    const { error } = await supabase.from("membership_payments").upsert(
      [
        {
          member_id: member.id,
          period_month: paymentMonth,
          amount,
          status: nextStatus,
          payment_method: member.payment_method || "bank_transfer",
          paid_at: paidAt,
          updated_at: new Date().toISOString(),
        },
      ],
      { onConflict: "member_id,period_month" }
    );

    if (error) {
      setTogglingPaymentId(null);
      setNotice(`Ошибка обновления оплаты: ${error.message}`);
      return;
    }

    if (nextStatus === "paid") {
      const [yStr, mStr] = paymentMonth.split("-");
      const yNum = Number.parseInt(yStr, 10);
      const mNum = Number.parseInt(mStr, 10);
      if (yNum && mNum) {
        const lastDay = new Date(yNum, mNum, 0).getDate();
        const paidUntilStr = `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`;
        await supabase
          .from("members")
          .update({ paid_until: paidUntilStr, monthly_fee: amount })
          .eq("id", member.id);
      }
    }

    setTogglingPaymentId(null);
    setNotice(
      nextStatus === "paid"
        ? `Оплата за ${paymentMonth} для «${member.full_name}» отмечена как оплаченная (${amount.toFixed(2)} €).`
        : `Статус оплаты за ${paymentMonth} для «${member.full_name}» сброшен на «Не оплачено».`
    );
    await loadData();
  };

  const handleDeleteMemberRun = async (memberId) => {
    if (!supabase) return;
    await supabase.from("members").delete().eq("id", memberId);
    await loadData();
  };

  // ---- every action goes through an explicit confirmation dialog ----
  const { ask: askConfirm, dialog: confirmDialog } = useConfirm(lang);
  const memberName = (id) => members.find((m) => m.id === id)?.full_name || "";
  const run = (key, varsFn, fn) => async (...args) => {
    const first = args[0];
    if (first && typeof first.preventDefault === "function") first.preventDefault();
    const ok = await askConfirm(key, varsFn ? varsFn(...args) : {});
    if (!ok) return undefined;
    return fn(...args);
  };
  const groupName = (g) => (g ? String(g) : "");
  const handleLogout = run("logout", null, handleLogoutRun);
  const handleConfirmRequest = run("confirmRequest", (req) => ({ name: req.name, group: groupName(req.group_key) }), handleConfirmRequestRun);
  const handleAddAccountToStudents = run(
    "addAccountToStudents",
    (acc) => ({ name: acc.full_name || acc.email || "", group: groupName(accountGroupDrafts?.[acc.user_id] || "Beginners") }),
    handleAddAccountToStudentsRun
  );
  const handleRejectRequest = run("rejectRequest", (id) => ({ name: requests.find((r) => r.id === id)?.name || "" }), handleRejectRequestRun);
  const handleDeleteRequest = run("deleteRequest", (id) => ({ name: requests.find((r) => r.id === id)?.name || "" }), handleDeleteRequestRun);
  const handleAddMember = run("addMember", () => ({ name: newMember.full_name.trim(), group: groupName(newMember.group_key) }), handleAddMemberRun);
  const handleMemberGroupChange = run("memberGroup", (id, g) => ({ name: memberName(id), group: groupName(g) }), handleMemberGroupChangeRun);
  const handleToggleMemberActive = run(
    "toggleActive",
    (m) => ({
      name: m.full_name,
      state: m.active ? (lang === "ru" ? "станет неактивным" : lang === "en" ? "will become inactive" : "wordt inactief") : (lang === "ru" ? "станет активным" : lang === "en" ? "will become active" : "wordt actief"),
    }),
    handleToggleMemberActiveRun
  );
  const handleSaveCoachNote = run("saveNote", (id) => ({ name: memberName(id) }), handleSaveCoachNoteRun);
  const handleDeleteAbsence = run("deleteAbsence", null, handleDeleteAbsenceRun);
  const handleSaveAccount = run("saveAccount", (acc) => ({ name: acc.email || acc.full_name || "", role: editingAccountForm.role }), handleSaveAccountRun);
  const handleDeleteAccount = run("deleteAccount", (acc) => ({ name: acc.email || acc.user_id }), handleDeleteAccountRun);
  const handleCreatePost = run("createPost", () => ({ title: postForm.title.trim() }), handleCreatePostRun);
  const handleSaveEditPost = run("saveEditPost", () => ({ title: editingPostForm.title.trim() }), handleSaveEditPostRun);
  const handleDeletePost = run("deletePost", (post) => ({ title: post.title || post.id }), handleDeletePostRun);
  const handleSaveMemberFee = run("saveFee", (m) => ({ name: m.full_name, amount: String(feeDrafts[m.id] ?? m.monthly_fee ?? "0") }), handleSaveMemberFeeRun);
  const handleTogglePaymentStatus = run(
    "togglePayment",
    (m, existing) => ({
      name: m.full_name,
      month: paymentMonth,
      state: existing?.status === "paid" ? (lang === "ru" ? "будет отмечено «не оплачено»" : lang === "en" ? "will be marked unpaid" : "wordt onbetaald") : (lang === "ru" ? "будет отмечено «оплачено»" : lang === "en" ? "will be marked paid" : "wordt betaald"),
    }),
    handleTogglePaymentStatusRun
  );
  const confirmSaveSite = run("saveContent", null, handleSaveSite);
  const handleDeleteMember = run("deleteMember", (id) => ({ name: memberName(id) }), handleDeleteMemberRun);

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
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input
                type={showPassword ? "text" : "password"}
                required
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
          {loginError && (
            <div style={{ color: "#fca5a5", fontSize: 14, fontWeight: 700 }}>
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

  const accountEmails = new Set(
    accounts.map((a) => String(a.email || "").trim().toLowerCase()).filter(Boolean)
  );
  // Registrations that already have a login account are handled in the Accounts tab.
  const visibleRequests = requests.filter(
    (r) => !(isAccountRequest(r) && accountEmails.has(emailOf(r.contact)))
  );

  const filteredRequests =
    statusFilter === "all"
      ? visibleRequests
      : visibleRequests.filter((item) => item.status === statusFilter);

  const pendingCount = visibleRequests.filter((r) => r.status === "pending").length;
  const pendingAccountsCount = accounts.filter((a) => a.approved === false).length;
  const paidThisMonth = payments.filter((p) => p.period_month === paymentMonth && p.status === "paid").length;
  const OV = OVERVIEW_TEXT[lang] || OVERVIEW_TEXT.nl;
  const newSponsorRequests = sponsorRequests.filter((r) => r.status === "new");
  const changeSponsorRequest = async (query) => {
    const { error } = await query;
    if (error) {
      setNotice(x.saveError);
      setNoticeBad(true);
    }
    await loadSponsorRequests();
  };
  const handleSponsorHandled = (r) =>
    changeSponsorRequest(supabase.from("sponsor_requests").update({ status: "contacted" }).eq("id", r.id));
  const handleSponsorDelete = async (r) => {
    if (await askConfirm("deleteRequest", { name: r.company })) {
      await changeSponsorRequest(supabase.from("sponsor_requests").delete().eq("id", r.id));
    }
  };
  const attentionItems = [
    ...newSponsorRequests.map((r) => ({
      key: `sponsor-${r.id}`,
      title: r.company,
      sub: [x.nav.sponsors, r.contact_name].join(", "),
      go: "sponsors",
    })),
    ...visibleRequests
      .filter((r) => r.status === "pending")
      .slice(0, 5)
      .map((r) => ({ key: `r-${r.id}`, title: r.name, sub: [OV.requestSub, t.groups?.[r.group_key] || r.group_key].filter(Boolean).join(", "), go: "requests" })),
    ...accounts
      .filter((a) => a.approved === false)
      .slice(0, 5)
      .map((a) => ({ key: `a-${a.user_id}`, title: a.email || a.full_name || "", sub: OV.accountSub, go: "accounts" })),
  ];

  const openTab = async (next) => {
    if (next === tab) return;
    if (unsaved.current && !(await askConfirm("leaveEditor", {}))) return;
    setNotice("");
    setEditingPostId(null);
    setCreatingPost(false);
    setTab(next);
  };
  const unpaidCount = members.filter((m) => m.active !== false).length
    ? Math.max(members.length - paidThisMonth, 0)
    : 0;
  const navigation = [
    [null, [["overview", LayoutDashboard]]],
    [x.groupClub, [
      ["requests", ClipboardList, pendingCount],
      ["accounts", UserCog, pendingAccountsCount],
      ["members", Users],
      ["absences", BellOff, absences.length, "quiet"],
      ["payments", Wallet, unpaidCount, "quiet"],
      ["sponsors", Handshake, newSponsorRequests.length],
    ]],
    [x.groupSite, [
      ["site", PanelsTopLeft],
      ["cms", Newspaper],
      ["videos", Play],
    ]],
  ];

  return (
    <div className="admin-shell">
      <FullScreen onChange={onFullScreen} />
      {confirmDialog}
      <aside className="admin-sidebar">
        <div className="adm-brand">
          <img src={logoUrl} alt="" width="48" height="48" />
          <strong>{x.brand}</strong>
        </div>
        <nav className="admin-nav" aria-label={x.menu}>
          {navigation.map(([title, items]) => (
            <div key={title || "top"} className="adm-nav-group">
              {title && <span className="adm-nav-title">{title}</span>}
              {items.map(([id, Icon, count, tone]) => (
                <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => openTab(id)}>
                  <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>{x.nav[id]}</span>
                  {count > 0 && <em className={tone || ""}>{count}</em>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="admin-side-actions">
          <span className="adm-user" title={session.user.email}>{x.signedIn}<strong>{session.user.email}</strong></span>
          {onMemberView && (
            <button type="button" onClick={async () => (!unsaved.current || (await askConfirm("leaveEditor", {}))) && onMemberView()}>
              <UserRound size={17} strokeWidth={1.75} aria-hidden="true" />{x.memberView}
            </button>
          )}
          <button type="button" onClick={handleLogout}>
            <LogOut size={17} strokeWidth={1.75} aria-hidden="true" />{t.logoutBtn}
          </button>
        </div>
      </aside>

      <section className={`admin-content ${tab === "site" ? "is-wide" : ""}`}>
        <header className="adm-head">
          <div>
            <h2>{x.nav[tab]}</h2>
            <p>{x.desc[tab]}</p>
          </div>
          <div className="admin-actions">
            {tab === "cms" && !creatingPost && !editingPostId && (
              <button type="button" className="btn btn-primary" onClick={() => setCreatingPost(true)}>
                <Plus size={18} aria-hidden="true" />{x.newPost}
              </button>
            )}
            {tab === "cms" && (creatingPost || editingPostId) && (
              <button type="button" className="btn btn-ghost" onClick={() => { setCreatingPost(false); setEditingPostId(null); }}>
                <ArrowLeft size={17} aria-hidden="true" />{x.back}
              </button>
            )}
            {tab === "payments" && (
              <label className="adm-inline">
                <span>{x.month}</span>
                <input type="month" value={paymentMonth} onChange={(e) => setPaymentMonth(e.target.value)} />
              </label>
            )}
            {tab !== "site" && (
              <button type="button" className="icon-btn" title={t.refreshBtn} aria-label={t.refreshBtn} onClick={loadData} disabled={dataLoading}>
                <RefreshCw size={18} />
              </button>
            )}
            <button type="button" className="btn btn-ghost" onClick={onClose}><X size={18} aria-hidden="true" />{x.toSite}</button>
          </div>
        </header>

        {notice && (
          <div className={`adm-toast ${noticeBad ? "is-bad" : ""}`} role="status">
            <span>{notice}</span>
            <button type="button" aria-label={x.closeNotice} onClick={() => setNotice("")}><X size={17} /></button>
          </div>
        )}

      {tab === "overview" ? (
        <div className="adm-stack">
          <div className="stat-grid">
            {[
              { key: "requests", label: OV.newRequests, value: pendingCount, tone: pendingCount > 0 ? "warn" : "", go: "requests" },
              { key: "accounts", label: OV.pendingAccounts, value: pendingAccountsCount, tone: pendingAccountsCount > 0 ? "warn" : "", go: "accounts" },
              { key: "members", label: OV.activeMembers, value: members.filter((m) => m.active !== false).length, tone: "", go: "members" },
              { key: "paid", label: OV.paidMonth, value: `${paidThisMonth}/${members.length}`, tone: "", go: "payments" },
              { key: "unpaid", label: OV.unpaid, value: Math.max(members.length - paidThisMonth, 0), tone: members.length - paidThisMonth > 0 ? "bad" : "", go: "payments" },
              { key: "absences", label: OV.absences, value: absences.length, tone: "", go: "absences" },
            ].map((card) => (
              <button key={card.key} type="button" className={`stat-card ${card.tone}`} onClick={() => openTab(card.go)}>
                <span className="stat-value">{card.value}</span>
                <span className="stat-label">{card.label}</span>
              </button>
            ))}
          </div>

          <section className="adm-panel">
            <h4>{x.attention}</h4>
            {attentionItems.length === 0 ? (
              <p style={{ color: "var(--muted)", margin: 0 }}>{OV.allClear}</p>
            ) : (
              <div className="attention-list">
                {attentionItems.map((item) => (
                  <button key={item.key} type="button" className="attention-item" onClick={() => openTab(item.go)}>
                    <span className="attention-dot" />
                    <span className="attention-text"><strong>{item.title}</strong><small>{item.sub}</small></span>
                    <span className="attention-go">{OV.open}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="adm-panel">
            <h4>{x.quick}</h4>
            <div className="admin-actions">
              <button type="button" className="btn btn-ghost" onClick={() => { setTab("cms"); setCreatingPost(true); }}><Plus size={17} aria-hidden="true" />{x.newPost}</button>
              <button type="button" className="btn btn-ghost" onClick={() => setTab("videos")}><Play size={17} aria-hidden="true" />{x.videoAdd}</button>
              <button type="button" className="btn btn-ghost" onClick={() => setTab("site")}><PanelsTopLeft size={17} aria-hidden="true" />{x.nav.site}</button>
            </div>
          </section>
        </div>
      ) : tab === "requests" ? (
        <div>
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
                        style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 6 }}
                      >
                        {t.contactLabel} <strong>{req.contact}</strong>
                        {req.lang
                          ? ` • ${t.langLabel} ${req.lang.toUpperCase()}`
                          : ""}
                      </div>
                      {req.notes && (
                        <div
                          style={{
                            fontSize: 14,
                            color: "var(--muted)",
                            marginTop: 4,
                          }}
                        >
                          {t.noteLabel} {req.notes.replace(/\[ACCOUNT_APPROVAL_REQUEST\]\s*\|?\s*/, "")}
                        </div>
                      )}
                    </div>

                    <div className="admin-actions">
                      {req.status !== "confirmed" && (
                        <button
                          type="button"
                          className="btn btn-primary"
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
                        >
                          <MessageCircle size={16} />
                          {t.whatsappBtn}
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost"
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
      ) : tab === "accounts" ? (
        <div>
          {accounts.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>
              {t.noAccountsYet || "Учётных записей пока нет."}
            </p>
          ) : (
            <div className="admin-list">
              {[...accounts]
                .sort((x, y) => (x.approved === false ? 0 : 1) - (y.approved === false ? 0 : 1))
                .map((acc) => {
                  const isEditing = editingAccountId === acc.user_id;
                  const isStaff = acc.role === "admin" || acc.role === "coach";
                  const isPending = acc.approved === false;
                  const accReq = findAccountRequest(acc);
                  const { linked, waiting } = findCardForAccount(acc);
                  const card = linked || waiting;
                  const groupValue =
                    accountGroupDrafts[acc.user_id] ||
                    card?.group_key ||
                    accReq?.group_key ||
                    "Beginners";
                  const displayName = card?.full_name || accReq?.name || "";
                  const roleLabel =
                    acc.role === "admin"
                      ? t.roleAdmin || "Админ"
                      : acc.role === "coach"
                      ? t.roleCoach || "Тренер"
                      : t.roleMember || "Участник";
                  const groupOptions = Object.entries(t.groups || {});
                  const alreadyStudent = !!linked && !isPending;

                  return (
                    <div key={acc.user_id} className="admin-row">
                      <div style={{ flex: "1 1 260px", minWidth: 0 }}>
                        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                          <strong style={{ fontSize: 15, overflowWrap: "anywhere" }}>
                            {acc.email || acc.user_id}
                          </strong>
                          {isStaff && (
                            <span className="status-pill status-confirmed">{roleLabel}</span>
                          )}
                          {isPending && !isStaff && (
                            <span className="status-pill status-pending">
                              {t.accountPendingLabel || "Ожидает одобрения"}
                            </span>
                          )}
                          {alreadyStudent && !isStaff && (
                            <span className="status-pill status-confirmed">
                              {t.accountStudentLabel || "Ученик"}
                            </span>
                          )}
                        </div>
                        {!isStaff && displayName && (
                          <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 4 }}>
                            {displayName}
                          </div>
                        )}
                      </div>

                      <div className="admin-actions">
                        {isEditing ? (
                          <>
                            <select
                              value={editingAccountForm.role}
                              onChange={(e) =>
                                setEditingAccountForm((prev) => ({ ...prev, role: e.target.value }))
                              }
                            >
                              <option value="member">{t.roleMember || "Участник"}</option>
                              <option value="coach">{t.roleCoach || "Тренер"}</option>
                              <option value="admin">{t.roleAdmin || "Админ"}</option>
                            </select>
                            <button
                              type="button"
                              className="btn btn-primary"
                              disabled={savingAccount}
                              onClick={() => handleSaveAccount(acc)}
                            >
                              {t.saveAccountBtn || "Сохранить"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              onClick={handleCancelEditAccount}
                            >
                              {t.cancelAccountBtn || "Отмена"}
                            </button>
                          </>
                        ) : (
                          <>
                            {!isStaff && (
                              <select
                                value={groupValue}
                                aria-label="Group"
                                onChange={(e) => {
                                  const next = e.target.value;
                                  setAccountGroupDrafts((prev) => ({ ...prev, [acc.user_id]: next }));
                                  if (alreadyStudent) handleMemberGroupChange(linked.id, next);
                                }}
                              >
                                {groupOptions.map(([key, label]) => (
                                  <option key={key} value={key}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            )}
                            {!isStaff && !alreadyStudent && (
                              <button
                                type="button"
                                className="btn btn-primary"
                                onClick={() => handleAddAccountToStudents(acc)}
                              >
                                <CheckCircle2 size={16} />
                                {t.addToStudentsBtn || "Добавить в ученики"}
                              </button>
                            )}
                            {canManageRoles && (
                              <button
                                type="button"
                                className="btn btn-ghost"
                                onClick={() => handleStartEditAccount(acc)}
                                title={t.editAccountBtn || "Роль"}
                              >
                                <Pencil size={14} />
                                {t.editAccountBtn || "Роль"}
                              </button>
                            )}
                            {acc.user_id !== session.user.id && (canManageRoles || !isStaff) && (
                              <button
                                type="button"
                                className="btn btn-ghost"
                                onClick={() => handleDeleteAccount(acc)}
                                title={t.deleteAccountTitle || "Удалить учётную запись"}
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      ) : tab === "cms" ? (
        creatingPost ? (
          <PostForm t={t} x={x} isNew form={postForm} setForm={setPostForm} upload={uploadPostPhoto} busy={savingPost} onSubmit={handleCreatePost} onCancel={() => setCreatingPost(false)} />
        ) : editingPostId ? (
          <PostForm
            t={t}
            x={x}
            form={editingPostForm}
            setForm={setEditingPostForm}
            upload={uploadPostPhoto}
            busy={savingPost}
            onSubmit={(event) => {
              event.preventDefault();
              handleSaveEditPost(editingPostId);
            }}
            onCancel={() => setEditingPostId(null)}
          />
        ) : cmsPosts.length === 0 ? (
          <div className="adm-empty"><strong>{t.cmsNoPostsYet}</strong></div>
        ) : (
          <ul className="adm-posts">
            {cmsPosts.map((post) => (
              <li key={post.id}>
                <span className="adm-thumb">{post.image_url && <img src={post.image_url} alt="" loading="lazy" />}</span>
                <div>
                  <strong>{post.title}</strong>
                  <small>
                    {[post.category, post.created_at && new Date(post.created_at).toLocaleDateString(DATE_LOCALE[lang])].filter(Boolean).join(", ")}
                  </small>
                  {post.published === false && <span className="status-pill status-pending">{x.hidden}</span>}
                </div>
                <div className="admin-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => handleStartEditPost(post)}><Pencil size={16} aria-hidden="true" />{x.edit}</button>
                  <button type="button" className="icon-btn danger" title={x.remove} aria-label={`${x.remove}: ${post.title}`} onClick={() => handleDeletePost(post)}><Trash2 size={17} /></button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : tab === "videos" ? (
        <VideoManager lang={lang} overrides={cmsOverrides} onSave={handleSaveSite} confirmRemove={(title) => askConfirm("deleteVideo", { title })} />
      ) : tab === "sponsors" ? (
        <SponsorManager
          lang={lang}
          overrides={cmsOverrides}
          requests={sponsorRequests}
          ready={sponsorReady}
          upload={uploadLogo}
          onSave={handleSaveSite}
          confirmRemove={(name) => askConfirm("deleteSponsor", { name })}
          onHandled={handleSponsorHandled}
          onDelete={handleSponsorDelete}
        />
      ) : tab === "site" ? (
        <SiteEditor
          lang={lang}
          overrides={cmsOverrides}
          upload={uploadSitePhoto}
          onSave={confirmSaveSite}
          onNotice={(text, bad) => {
            setNotice(text);
            setNoticeBad(Boolean(bad));
          }}
          goTo={openTab}
        />
      ) : tab === "payments" ? (
        <div>
          {members.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>{x.noMembers}</p>
          ) : (
            <div className="admin-list">
              {members.map((m) => {
                const payRecord = payments.find(
                  (p) => p.member_id === m.id && p.period_month === paymentMonth
                );
                const isPaid = payRecord?.status === "paid";
                const feeInputVal =
                  feeDrafts[m.id] !== undefined
                    ? feeDrafts[m.id]
                    : String(m.monthly_fee ?? 0);
                const busyKey = `${m.id}-${paymentMonth}`;

                return (
                  <div key={m.id} className="admin-row">
                    <div style={{ flex: "1 1 280px" }}>
                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <strong style={{ fontSize: 16 }}>{m.full_name}</strong>
                        <span className="time-badge">
                          {t.groups?.[m.group_key] || m.group_key}
                        </span>
                        <span
                          className={`status-pill ${
                            isPaid ? "status-confirmed" : "status-pending"
                          }`}
                        >
                          {isPaid ? x.paid : x.unpaid}
                        </span>
                      </div>
                      <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 4 }}>
                        {m.contact || "—"}
                        {m.paid_until ? `, ${x.paidUntil.toLowerCase()} ${m.paid_until}` : ""}
                      </div>
                    </div>

                    <div className="admin-actions">
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={feeInputVal}
                          onChange={(e) =>
                            setFeeDrafts((prev) => ({
                              ...prev,
                              [m.id]: e.target.value,
                            }))
                          }
                          style={{ width: 92, padding: "8px 10px", fontSize: 14 }}
                          aria-label={`${x.fee}, EUR: ${m.full_name}`}
                        />
                        <span style={{ fontSize: 14, color: "var(--text-secondary)" }}>€</span>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          disabled={savingFeeId === m.id}
                          onClick={() => handleSaveMemberFee(m)}
                        >
                          {savingFeeId === m.id ? "…" : x.saveFee}
                        </button>
                      </div>

                      <button
                        type="button"
                        className={isPaid ? "btn btn-ghost" : "btn btn-primary"}
                        disabled={togglingPaymentId === busyKey}
                        onClick={() => handleTogglePaymentStatus(m, payRecord)}
                      >
                        {togglingPaymentId === busyKey
                          ? "…"
                          : isPaid
                          ? x.undoPaid
                          : x.markPaid}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === "absences" ? (
        <div>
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
                            fontSize: 14,
                            color: "var(--text-secondary)",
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
        <div>
          <form onSubmit={handleAddMember} className="add-member-grid adm-panel">
            <h4>{x.addMember}</h4>
            <label>
              {x.name}
              <input type="text" required value={newMember.full_name} onChange={(e) => setNewMember((p) => ({ ...p, full_name: e.target.value }))} />
            </label>
            <label>
              {x.group}
              <select value={newMember.group_key} onChange={(e) => setNewMember((p) => ({ ...p, group_key: e.target.value }))}>
                {groupOptions.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
              </select>
            </label>
            <label>
              {x.contact}
              <input type="text" required placeholder={t.newMemberContactPlaceholder} value={newMember.contact} onChange={(e) => setNewMember((p) => ({ ...p, contact: e.target.value }))} />
            </label>
            <label>
              {x.note} ({x.optional})
              <input type="text" value={newMember.coach_notes} onChange={(e) => setNewMember((p) => ({ ...p, coach_notes: e.target.value }))} />
            </label>
            <button type="submit" className="btn btn-primary"><UserPlus size={17} aria-hidden="true" />{t.addMemberBtn}</button>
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
                    style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 4 }}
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
                          fontSize: 14,
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={savingNote}
                        onClick={() => handleSaveCoachNote(m.id)}
                      >
                        {t.saveNotesBtn || "Сохранить"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={handleCancelEditNote}
                      >
                        {t.cancelNotesBtn || "Отмена"}
                      </button>
                    </div>
                  ) : (
                    m.coach_notes && (
                      <div
                        style={{
                          fontSize: 14,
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
                    onClick={() => handleToggleMemberActive(m)}
                  >
                    {m.active ? t.pauseBtn : t.activateBtn}
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost"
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
      </section>
    </div>
  );
}
