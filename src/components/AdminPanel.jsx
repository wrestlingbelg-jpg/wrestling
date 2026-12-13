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
  UserCog,
  Shield,
  Newspaper,
  Wallet,
  Upload,
  Eye,
  EyeOff,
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

async function mtTranslate(text, target, source = "ru") {
  const src = String(text || "").trim();
  if (!src) return "";
  const chunks = [];
  src.split(/\n/).forEach((line) => {
    if (!line.trim()) {
      chunks.push(null);
      return;
    }
    let buf = "";
    line.split(/(?<=[.!?…])\s+/).forEach((sentence) => {
      if ((buf + " " + sentence).trim().length > 450 && buf) {
        chunks.push(buf.trim());
        buf = sentence;
      } else {
        buf = (buf + " " + sentence).trim();
      }
    });
    if (buf) chunks.push(buf.trim());
    chunks.push("\n");
  });
  let out = "";
  for (const chunk of chunks) {
    if (chunk === null || chunk === "\n") {
      out += "\n";
      continue;
    }
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${source}|${target}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("translate http " + res.status);
    const json = await res.json();
    const text2 = json?.responseData?.translatedText;
    if (!text2 || Number(json.responseStatus) !== 200) throw new Error("translate failed");
    out += (out && !out.endsWith("\n") ? " " : "") + text2;
  }
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

const hasCyrillic = (text) => /[\u0400-\u04FF]/.test(String(text || ""));

// Translates the post fields into every site language except the one it was written in.
// Fields whose text did not change reuse `previous` translations.
async function buildPostTranslations(fields, previousFields = null, previous = null) {
  const sample = `${fields.title} ${fields.description}`;
  const src = hasCyrillic(sample) ? "ru" : "Autodetect";
  const targets = TR_LANGS.filter((l) => !(src === "ru" && l === "ru"));
  const keys = ["title", "category", "badge_text", "description"];
  const out = {};
  for (const lang of targets) {
    const row = {};
    for (const key of keys) {
      const text = String(fields[key] || "").trim();
      if (!text) continue;
      const unchanged =
        previousFields && String(previousFields[key] || "").trim() === text;
      const kept = unchanged && previous?.[lang]?.[key];
      row[key] = kept || (await mtTranslate(text, lang, src));
    }
    out[lang] = row;
  }
  return out;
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
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [tab, setTab] = useState("requests");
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
  const [uploadingImage, setUploadingImage] = useState(false);

  const [contentLang, setContentLang] = useState("all");
  const [contentKey, setContentKey] = useState("group_enrollment");
  const [contentDraft, setContentDraft] = useState({
    liveTag: "",
    title: "",
    subtitle: "",
    chipsText: "",
    scheduleTitle: "",
    scheduleDesc: "",
    scheduleItemsJson: "",
    heroTitle1: "",
    heroTitle2: "",
    heroSubtitle: "",
    clubTitle: "",
    clubDesc: "",
  });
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
            coach_notes: req.notes || t.defaultCoachNote,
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
  const handleAddAccountToStudents = async (acc) => {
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

  const handleSaveAccount = async (acc) => {
    if (!supabase) return;
    setSavingAccount(true);
    setNotice("");

    const nextRole = ["member", "coach", "admin"].includes(editingAccountForm.role)
      ? editingAccountForm.role
      : "member";

    const { error } = await supabase
      .from("account_profiles")
      .update({ role: nextRole, updated_at: new Date().toISOString() })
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

  const handleDeleteAccount = async (acc) => {
    if (!supabase) return;
    const msg = interpolate(
      t.deleteAccountConfirm || "Удалить учётную запись «{email}»?",
      { email: acc.email || acc.user_id }
    );
    if (typeof window !== "undefined" && !window.confirm(msg)) {
      return;
    }

    const { error } = await supabase
      .from("account_profiles")
      .delete()
      .eq("user_id", acc.user_id);

    if (error) {
      setNotice(t.accountDeleteError || "Не удалось удалить учётную запись.");
      return;
    }

    if (editingAccountId === acc.user_id) {
      handleCancelEditAccount();
    }
    setNotice(t.accountDeletedNotice || "Учётная запись удалена.");
    await loadData();
  };

  const uploadMediaFile = async (file) => {
    if (!supabase || !file) return null;
    setUploadingImage(true);
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `posts/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("site-media")
      .upload(path, file, { upsert: false });
    setUploadingImage(false);
    if (upErr) {
      setNotice(t.cmsPostError || "Не удалось загрузить изображение.");
      return null;
    }
    const { data } = supabase.storage.from("site-media").getPublicUrl(path);
    return data?.publicUrl || null;
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!supabase || !postForm.title.trim() || !postForm.description.trim()) return;
    setNotice("");

    let translations = null;
    try {
      translations = await buildPostTranslations(postForm);
    } catch (_e) {
      translations = null; // post is still saved; translations are retried when the admin panel opens
    }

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

  const handleSaveEditPost = async (postId) => {
    const post0 = cmsPosts.find((p) => p.id === postId);
    if (!supabase || !editingPostForm.title.trim() || !editingPostForm.description.trim()) return;
    setNotice("");

    let translations = null;
    try {
      translations = await buildPostTranslations(editingPostForm, post0, post0?.translations);
    } catch (_e) {
      translations = {}; // drop stale translations; they are rebuilt when the admin panel opens
    }

    const { error } = await supabase
      .from("site_posts")
      .update({
        title: editingPostForm.title.trim(),
        category: editingPostForm.category.trim() || "News",
        badge_text: editingPostForm.badge_text.trim() || null,
        image_url: editingPostForm.image_url.trim() || null,
        description: editingPostForm.description.trim(),
        published: Boolean(editingPostForm.published),
        ...(translations ? { translations } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", postId);

    if (error) {
      setNotice(t.cmsPostError || "Не удалось сохранить пост.");
      return;
    }

    setEditingPostId(null);
    setNotice(t.cmsPostSavedNotice || "Пост сохранён.");
    await loadData();
  };

  const handleDeletePost = async (post) => {
    if (!supabase) return;
    const confirmMsg = interpolate(
      t.cmsPostDeleteConfirm || "Удалить пост «{title}»?",
      { title: post.title || post.id }
    );
    if (typeof window !== "undefined" && !window.confirm(confirmMsg)) return;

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
          const translations = await buildPostTranslations(post);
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

  useEffect(() => {
    const samplePack =
      contentLang === "all"
        ? TRANSLATIONS[lang] || TRANSLATIONS.nl
        : TRANSLATIONS[contentLang] || TRANSLATIONS.nl;
    const existing = cmsOverrides.find(
      (r) => r.lang === contentLang && r.content_key === contentKey
    );
    const val = existing?.value_json || {};

    setContentDraft({
      liveTag: val.liveTag ?? samplePack.panel?.liveTag ?? "",
      title: val.title ?? samplePack.panel?.title ?? "",
      subtitle: val.subtitle ?? samplePack.panel?.subtitle ?? "",
      chipsText: Array.isArray(val.chips)
        ? val.chips.join(", ")
        : (samplePack.panel?.chips || []).join(", "),
      scheduleTitle: val.title ?? samplePack.scheduleSection?.title ?? "",
      scheduleDesc: val.desc ?? samplePack.scheduleSection?.desc ?? "",
      scheduleItemsJson: JSON.stringify(
        val.items || samplePack.scheduleSection?.items || [],
        null,
        2
      ),
      heroTitle1: val.titleLine1 ?? samplePack.hero?.titleLine1 ?? "",
      heroTitle2: val.titleLine2 ?? samplePack.hero?.titleLine2 ?? "",
      heroSubtitle: val.subtitle ?? samplePack.hero?.subtitle ?? "",
      clubTitle: val.title ?? samplePack.clubSection?.title ?? "",
      clubDesc: val.desc ?? samplePack.clubSection?.desc ?? "",
    });
  }, [contentLang, contentKey, cmsOverrides, lang]);

  const handleSaveContentOverride = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setNotice("");

    let payload = {};
    if (contentKey === "group_enrollment") {
      payload = {
        liveTag: contentDraft.liveTag.trim(),
        title: contentDraft.title.trim(),
        subtitle: contentDraft.subtitle.trim(),
        chips: contentDraft.chipsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
    } else if (contentKey === "schedule") {
      let parsedItems = [];
      try {
        parsedItems = JSON.parse(contentDraft.scheduleItemsJson);
      } catch (_err) {
        setNotice("Ошибка в JSON списка групп расписания.");
        return;
      }
      payload = {
        title: contentDraft.scheduleTitle.trim(),
        desc: contentDraft.scheduleDesc.trim(),
        items: parsedItems,
      };
    } else if (contentKey === "hero") {
      payload = {
        titleLine1: contentDraft.heroTitle1.trim(),
        titleLine2: contentDraft.heroTitle2.trim(),
        subtitle: contentDraft.heroSubtitle.trim(),
      };
    } else if (contentKey === "club") {
      payload = {
        title: contentDraft.clubTitle.trim(),
        desc: contentDraft.clubDesc.trim(),
      };
    }

    const { error } = await supabase.from("site_content_overrides").upsert(
      [
        {
          lang: contentLang,
          content_key: contentKey,
          value_json: payload,
          updated_at: new Date().toISOString(),
        },
      ],
      { onConflict: "lang,content_key" }
    );

    if (error) {
      setNotice(t.cmsContentError || "Не удалось сохранить изменения.");
      return;
    }

    setNotice(t.cmsContentSavedNotice || "Изменения для главной страницы сохранены.");
    await loadData();
  };

  const handleResetContentOverride = async () => {
    if (!supabase) return;
    setNotice("");
    const { error } = await supabase
      .from("site_content_overrides")
      .delete()
      .eq("lang", contentLang)
      .eq("content_key", contentKey);

    if (error) {
      setNotice(t.cmsContentError || "Не удалось сбросить изменения.");
      return;
    }
    setNotice(t.cmsContentResetNotice || "Стандартный текст восстановлен.");
    await loadData();
  };

  const handleSaveMemberFee = async (member) => {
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

  const handleTogglePaymentStatus = async (member, existingPayment) => {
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

  return (
    <div className="admin-card">
      <div className="admin-topbar">
        <div>
          <div
            style={{ display: "flex", gap: 10, flexWrap: "wrap" }}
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
            <button
              type="button"
              className={`filter-btn ${tab === "accounts" ? "active" : ""}`}
              onClick={() => setTab("accounts")}
            >
              <UserCog
                size={15}
                style={{ marginRight: 6, verticalAlign: "-2px" }}
              />
              {interpolate(t.accountsTab || "Аккаунты ({count})", {
                count: accounts.length,
              })}
              {pendingAccountsCount > 0 ? ` • ${pendingAccountsCount} ${t.newBadge || "new"}` : ""}
            </button>
            <button
              type="button"
              className={`filter-btn ${tab === "cms" ? "active" : ""}`}
              onClick={() => setTab("cms")}
            >
              <Newspaper
                size={15}
                style={{ marginRight: 6, verticalAlign: "-2px" }}
              />
              {t.cmsTab || "Сайт и новости"}
            </button>
            <button
              type="button"
              className={`filter-btn ${tab === "payments" ? "active" : ""}`}
              onClick={() => setTab("payments")}
            >
              <Wallet
                size={15}
                style={{ marginRight: 6, verticalAlign: "-2px" }}
              />
              {interpolate(t.paymentsTab || "Оплаты ({paid}/{total})", {
                paid: payments.filter((p) => p.period_month === paymentMonth && p.status === "paid").length,
                total: members.length,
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
      ) : tab === "accounts" ? (
        <div style={{ marginTop: 20 }}>
          <div style={{ marginBottom: 14 }}>
            <h3 className="font-display" style={{ fontSize: 22, margin: "0 0 4px" }}>
              {t.accountsTitle || "АККАУНТЫ"}
            </h3>
            <p style={{ color: "var(--muted)", fontSize: 13, margin: 0 }}>
              {t.accountsDesc ||
                "Новые регистрации появляются здесь. Выберите группу и нажмите «Добавить в ученики»."}
            </p>
          </div>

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
                          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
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
                              style={{ width: "auto", minHeight: 40, padding: "8px 10px", fontSize: 13 }}
                            >
                              <option value="member">{t.roleMember || "Участник"}</option>
                              <option value="coach">{t.roleCoach || "Тренер"}</option>
                              <option value="admin">{t.roleAdmin || "Админ"}</option>
                            </select>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: "8px 12px", fontSize: 13 }}
                              disabled={savingAccount}
                              onClick={() => handleSaveAccount(acc)}
                            >
                              {t.saveAccountBtn || "Сохранить"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ padding: "8px 12px", fontSize: 13 }}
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
                                style={{ width: "auto", minHeight: 40, padding: "8px 10px", fontSize: 13 }}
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
                                style={{ padding: "8px 14px", fontSize: 13 }}
                                onClick={() => handleAddAccountToStudents(acc)}
                              >
                                <CheckCircle2 size={16} />
                                {t.addToStudentsBtn || "Добавить в ученики"}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ padding: "8px 12px", fontSize: 13 }}
                              onClick={() => handleStartEditAccount(acc)}
                              title={t.editAccountBtn || "Роль"}
                            >
                              <Pencil size={14} />
                              {t.editAccountBtn || "Роль"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ padding: "8px 12px", fontSize: 13 }}
                              onClick={() => handleDeleteAccount(acc)}
                              title={t.deleteAccountTitle || "Удалить учётную запись"}
                            >
                              <Trash2 size={16} />
                            </button>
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
        <div style={{ marginTop: 20, display: "grid", gap: 24 }}>
          <div>
            <h3 className="font-display" style={{ fontSize: 22, margin: "0 0 4px" }}>
              {t.cmsTitle || "УПРАВЛЕНИЕ ГЛАВНОЙ СТРАНИЦЕЙ И ПОСТАМИ"}
            </h3>
            <p style={{ color: "var(--muted)", fontSize: 13, margin: 0 }}>
              {t.cmsDesc ||
                "Публикуйте новости, турниры или объявления о чемпионах с фото и описанием, а также редактируйте расписание и набор в группы."}
            </p>
          </div>

          <div className="form-panel">
            <h4 className="font-display" style={{ fontSize: 20, margin: "0 0 12px" }}>
              {t.cmsPostsHeading || "НОВОСТИ, ТУРНИРЫ И ЧЕМПИОНЫ"}
            </h4>

            <form onSubmit={handleCreatePost} className="form-grid" style={{ gap: 12 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: 10,
                }}
              >
                <input
                  type="text"
                  required
                  placeholder={t.cmsPostTitlePlaceholder || "Заголовок поста"}
                  value={postForm.title}
                  onChange={(e) =>
                    setPostForm((p) => ({ ...p, title: e.target.value }))
                  }
                />
                <input
                  type="text"
                  placeholder={
                    t.cmsPostCategoryPlaceholder || "Категория (Турнир / Чемпионы)"
                  }
                  value={postForm.category}
                  onChange={(e) =>
                    setPostForm((p) => ({ ...p, category: e.target.value }))
                  }
                />
                <input
                  type="text"
                  placeholder={
                    t.cmsPostBadgePlaceholder || "Метка (например, ЧЕМПИОНЫ)"
                  }
                  value={postForm.badge_text}
                  onChange={(e) =>
                    setPostForm((p) => ({ ...p, badge_text: e.target.value }))
                  }
                />
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <input
                  type="url"
                  placeholder={
                    t.cmsPostImageUrlPlaceholder || "Ссылка на картинку (https://...)"
                  }
                  value={postForm.image_url}
                  onChange={(e) =>
                    setPostForm((p) => ({ ...p, image_url: e.target.value }))
                  }
                  style={{ flex: "1 1 280px" }}
                />
                <label className="btn btn-ghost" style={{ cursor: "pointer", padding: "9px 14px" }}>
                  <Upload size={15} />
                  {uploadingImage
                    ? t.cmsPostUploading || "Загрузка..."
                    : t.cmsPostUploadBtn || "Загрузить фото"}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const url = await uploadMediaFile(file);
                      if (url) {
                        setPostForm((p) => ({ ...p, image_url: url }));
                      }
                    }}
                  />
                </label>
              </div>

              <textarea
                rows={3}
                required
                placeholder={
                  t.cmsPostDescPlaceholder ||
                  "Описание новости, турнира или объявление о чемпионах..."
                }
                value={postForm.description}
                onChange={(e) =>
                  setPostForm((p) => ({ ...p, description: e.target.value }))
                }
              />

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={postForm.published}
                    onChange={(e) =>
                      setPostForm((p) => ({ ...p, published: e.target.checked }))
                    }
                  />
                  {t.cmsPostPublishedLabel || "Опубликовано на главной странице"}
                </label>

                <button type="submit" className="btn btn-primary">
                  {t.cmsPostPublishBtn || "Опубликовать пост"}
                </button>
              </div>
            </form>

            <div className="admin-list" style={{ marginTop: 18 }}>
              {cmsPosts.length === 0 ? (
                <p style={{ color: "var(--muted)", fontSize: 13 }}>
                  {t.cmsNoPostsYet || "Опубликованных постов пока нет."}
                </p>
              ) : (
                cmsPosts.map((post) => {
                  const isEditingPost = editingPostId === post.id;
                  return (
                    <div key={post.id} className="admin-row">
                      <div style={{ flex: "1 1 340px" }}>
                        {isEditingPost ? (
                          <div className="form-grid" style={{ gap: 8 }}>
                            <input
                              type="text"
                              value={editingPostForm.title}
                              onChange={(e) =>
                                setEditingPostForm((p) => ({
                                  ...p,
                                  title: e.target.value,
                                }))
                              }
                            />
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                              <input
                                type="text"
                                placeholder="Category"
                                value={editingPostForm.category}
                                onChange={(e) =>
                                  setEditingPostForm((p) => ({
                                    ...p,
                                    category: e.target.value,
                                  }))
                                }
                                style={{ width: "auto", flex: "1 1 150px" }}
                              />
                              <input
                                type="url"
                                placeholder="Image URL"
                                value={editingPostForm.image_url}
                                onChange={(e) =>
                                  setEditingPostForm((p) => ({
                                    ...p,
                                    image_url: e.target.value,
                                  }))
                                }
                                style={{ width: "auto", flex: "2 1 220px" }}
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={editingPostForm.description}
                              onChange={(e) =>
                                setEditingPostForm((p) => ({
                                  ...p,
                                  description: e.target.value,
                                }))
                              }
                            />
                          </div>
                        ) : (
                          <>
                            <div
                              style={{
                                display: "flex",
                                gap: 8,
                                alignItems: "center",
                                flexWrap: "wrap",
                              }}
                            >
                              <strong style={{ fontSize: 16 }}>{post.title}</strong>
                              <span className="time-badge">
                                {post.category || "News"}
                              </span>
                              {post.badge_text && (
                                <span className="status-pill status-confirmed">
                                  {post.badge_text}
                                </span>
                              )}
                            </div>
                            <div
                              style={{
                                fontSize: 13,
                                color: "#cbd5e1",
                                marginTop: 6,
                              }}
                            >
                              {post.description}
                            </div>
                            {post.image_url && (
                              <div
                                style={{
                                  fontSize: 12,
                                  color: "var(--muted)",
                                  marginTop: 4,
                                  wordBreak: "break-all",
                                }}
                              >
                                {post.image_url}
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      <div className="admin-actions">
                        {isEditingPost ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: "8px 12px", fontSize: 13 }}
                              onClick={() => handleSaveEditPost(post.id)}
                            >
                              {t.cmsPostSaveBtn || "Сохранить"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ padding: "8px 12px", fontSize: 13 }}
                              onClick={() => setEditingPostId(null)}
                            >
                              {t.cmsPostCancelBtn || "Отмена"}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ padding: "8px 12px", fontSize: 13 }}
                              onClick={() => handleStartEditPost(post)}
                            >
                              <Pencil size={14} />
                              {t.cmsPostEditBtn || "Редактировать"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ padding: "8px 12px", fontSize: 13 }}
                              onClick={() => handleDeletePost(post)}
                              title={t.cmsPostDeleteBtn || "Удалить"}
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="form-panel">
            <h4 className="font-display" style={{ fontSize: 20, margin: "0 0 12px" }}>
              {t.cmsContentHeading || "РЕДАКТИРОВАНИЕ РАЗДЕЛОВ И РАСПИСАНИЯ"}
            </h4>

            <form onSubmit={handleSaveContentOverride} className="form-grid" style={{ gap: 12 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 10,
                }}
              >
                <label>
                  {t.cmsContentLangLabel || "Язык правки:"}
                  <select
                    value={contentLang}
                    onChange={(e) => setContentLang(e.target.value)}
                  >
                    <option value="all">
                      {t.cmsContentLangAll || "Все языки (общий)"}
                    </option>
                    <option value="nl">Nederlands (NL)</option>
                    <option value="en">English (EN)</option>
                    <option value="ru">Русский (RU)</option>
                  </select>
                </label>

                <label>
                  {t.cmsContentFieldLabel || "Раздел на главной:"}
                  <select
                    value={contentKey}
                    onChange={(e) => setContentKey(e.target.value)}
                  >
                    <option value="group_enrollment">
                      {t.cmsFieldGroupEnrollment || "Набор в группы и панель записи"}
                    </option>
                    <option value="schedule">
                      {t.cmsFieldSchedule || "Расписание занятий (группы, дни, время)"}
                    </option>
                    <option value="hero">
                      {t.cmsFieldHero || "Главный заголовок и описание (Hero)"}
                    </option>
                    <option value="club">
                      {t.cmsFieldClub || "Преимущества клуба (3 карточки)"}
                    </option>
                  </select>
                </label>
              </div>

              {contentKey === "group_enrollment" && (
                <>
                  <label>
                    Live Tag / Статус набора
                    <input
                      type="text"
                      value={contentDraft.liveTag}
                      onChange={(e) =>
                        setContentDraft((d) => ({ ...d, liveTag: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Заголовок блока
                    <input
                      type="text"
                      value={contentDraft.title}
                      onChange={(e) =>
                        setContentDraft((d) => ({ ...d, title: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Описание блока
                    <textarea
                      rows={2}
                      value={contentDraft.subtitle}
                      onChange={(e) =>
                        setContentDraft((d) => ({ ...d, subtitle: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Метки через запятую
                    <input
                      type="text"
                      value={contentDraft.chipsText}
                      onChange={(e) =>
                        setContentDraft((d) => ({ ...d, chipsText: e.target.value }))
                      }
                    />
                  </label>
                </>
              )}

              {contentKey === "schedule" && (
                <>
                  <label>
                    Заголовок расписания
                    <input
                      type="text"
                      value={contentDraft.scheduleTitle}
                      onChange={(e) =>
                        setContentDraft((d) => ({
                          ...d,
                          scheduleTitle: e.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    Описание расписания
                    <input
                      type="text"
                      value={contentDraft.scheduleDesc}
                      onChange={(e) =>
                        setContentDraft((d) => ({
                          ...d,
                          scheduleDesc: e.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    Группы, дни и время (JSON)
                    <textarea
                      rows={7}
                      value={contentDraft.scheduleItemsJson}
                      onChange={(e) =>
                        setContentDraft((d) => ({
                          ...d,
                          scheduleItemsJson: e.target.value,
                        }))
                      }
                    />
                  </label>
                </>
              )}

              {contentKey === "hero" && (
                <>
                  <label>
                    Строка 1 заголовка
                    <input
                      type="text"
                      value={contentDraft.heroTitle1}
                      onChange={(e) =>
                        setContentDraft((d) => ({
                          ...d,
                          heroTitle1: e.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    Строка 2 заголовка
                    <input
                      type="text"
                      value={contentDraft.heroTitle2}
                      onChange={(e) =>
                        setContentDraft((d) => ({
                          ...d,
                          heroTitle2: e.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    Подзаголовок
                    <textarea
                      rows={2}
                      value={contentDraft.heroSubtitle}
                      onChange={(e) =>
                        setContentDraft((d) => ({
                          ...d,
                          heroSubtitle: e.target.value,
                        }))
                      }
                    />
                  </label>
                </>
              )}

              {contentKey === "club" && (
                <>
                  <label>
                    Заголовок раздела клуба
                    <input
                      type="text"
                      value={contentDraft.clubTitle}
                      onChange={(e) =>
                        setContentDraft((d) => ({
                          ...d,
                          clubTitle: e.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    Описание раздела клуба
                    <textarea
                      rows={2}
                      value={contentDraft.clubDesc}
                      onChange={(e) =>
                        setContentDraft((d) => ({
                          ...d,
                          clubDesc: e.target.value,
                        }))
                      }
                    />
                  </label>
                </>
              )}

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="submit" className="btn btn-primary">
                  {t.cmsContentSaveBtn || "Сохранить раздел"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={handleResetContentOverride}
                >
                  {t.cmsContentResetBtn || "Сбросить к стандарту"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : tab === "payments" ? (
        <div style={{ marginTop: 20 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <h3 className="font-display" style={{ fontSize: 22, margin: "0 0 4px" }}>
                УЧЁТ ЕЖЕМЕСЯЧНЫХ ОПЛАТ И ВЗНОСОВ
              </h3>
              <p style={{ color: "var(--muted)", fontSize: 13, margin: 0 }}>
                Настраивайте сумму взноса для каждого участника и отмечайте оплату за выбранный месяц.
              </p>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <span>Месяц:</span>
              <input
                type="month"
                value={paymentMonth}
                onChange={(e) => setPaymentMonth(e.target.value)}
                style={{ width: "auto", padding: "8px 10px", fontSize: 13 }}
              />
            </label>
          </div>

          {members.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>Участников пока нет.</p>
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
                          {isPaid ? `Оплачено (${paymentMonth})` : `Не оплачено (${paymentMonth})`}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
                        {m.contact || "—"}
                        {m.paid_until ? ` • Оплачено до: ${m.paid_until}` : ""}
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
                          style={{ width: 92, padding: "8px 10px", fontSize: 13 }}
                          aria-label="Monthly fee EUR"
                        />
                        <span style={{ fontSize: 13, color: "#cbd5e1" }}>€</span>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ padding: "8px 12px", fontSize: 13 }}
                          disabled={savingFeeId === m.id}
                          onClick={() => handleSaveMemberFee(m)}
                        >
                          {savingFeeId === m.id ? "..." : "Сохранить сумму"}
                        </button>
                      </div>

                      <button
                        type="button"
                        className={isPaid ? "btn btn-ghost" : "btn btn-primary"}
                        style={{ padding: "8px 14px", fontSize: 13 }}
                        disabled={togglingPaymentId === busyKey}
                        onClick={() => handleTogglePaymentStatus(m, payRecord)}
                      >
                        {togglingPaymentId === busyKey
                          ? "..."
                          : isPaid
                          ? "Отменить оплату"
                          : "Отметить оплачено"}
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
