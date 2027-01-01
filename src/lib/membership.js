// Membership: three free trial sessions, then one fee per year (see SQL script 9).
import { supabase } from "./supabase";
import { bankText } from "./qr";

export const MEMBERSHIP_KEY = "membership";
export const STANDARD = { price: 500, reduced: 100, visits: 3, days: 7, iban: "", holder: "" };

const number = (value, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 && n <= max ? n : fallback;
};
export function getMembershipSettings(overrides = []) {
  const saved = (overrides || []).find((r) => r.content_key === MEMBERSHIP_KEY && r.lang === "all")?.value_json || {};
  return {
    price: number(saved.price, 99999, STANDARD.price),
    reduced: number(saved.reduced, 99999, STANDARD.reduced), // with a certificate of the OCMW
    visits: Math.round(number(saved.visits, 99, STANDARD.visits)),
    days: Math.round(number(saved.days, 999, STANDARD.days)),
    iban: String(saved.iban || ""),
    holder: String(saved.holder || ""),
  };
}

const brussels = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
export const today = () => brussels(new Date());
export function addDays(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// The same rules as club_state() in the database.
// active | legacy (added before this system) | trial | trial_over | expired
export function memberState(member, visits, settings) {
  const used = (visits || []).filter((v) => v.member_id === member?.id).length;
  const started = member?.trial_started_at ? brussels(new Date(member.trial_started_at)) : "";
  const lastDay = started ? addDays(started, settings.days - 1) : "";
  let state = "trial";
  if (member?.paid_until && member.paid_until >= today()) state = "active";
  else if (!started) state = "legacy";
  else if (member.paid_until) state = "expired";
  else if (used >= settings.visits || today() > lastDay) state = "trial_over";
  const daysLeft = state === "active" ? Math.round((new Date(member.paid_until) - new Date(today())) / 86400000) : 0;
  return { state, used, lastDay, daysLeft, mayTrain: ["active", "legacy", "trial"].includes(state) };
}

const LOCALE = { nl: "nl-BE", en: "en-GB", ru: "ru-RU" };
export const euro = (value, lang) =>
  new Intl.NumberFormat(LOCALE[lang] || "nl-BE", { style: "currency", currency: "EUR", minimumFractionDigits: Number(value) % 1 ? 2 : 0 }).format(Number(value) || 0);
export const longDate = (iso, lang) =>
  iso ? new Intl.DateTimeFormat(LOCALE[lang] || "nl-BE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${String(iso).slice(0, 10)}T00:00:00Z`)) : "";

// The description (mededeling) of the bank transfer: the first and last name of the student, in the
// Latin letters that banks accept. The code is only for a name that has no such letters at all.
export const payNote = (member) => bankText(member?.full_name) || referenceOf(member?.id);

// What a member has to pay now. Same rules as club_due() in the database.
export const referenceOf = (memberId) => `WG${String(memberId || "").replace(/-/g, "").slice(0, 6).toUpperCase()}`;
export function dueFor(memberId, requests, settings) {
  const own = (requests || []).filter((r) => r.member_id === memberId).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const approved = own.some((r) => r.status === "approved");
  return { amount: approved ? settings.reduced : settings.price, reduced: approved, request: own[0] || null };
}

// The letters (Supabase Edge Function "mails"). Returns null when it cannot be reached.
export async function callClub(body) {
  try {
    const { data, error } = await supabase.functions.invoke("mails", { body });
    return error ? null : data;
  } catch (_err) {
    return null;
  }
}
// Sends the letters that are due for this member. Never blocks the page.
export const mailMember = (member) => {
  callClub({ action: "mail", member });
};

const GROUPS = {
  nl: { Beginners: "Beginners", Kinderen: "Kinderen", Volwassenen: "Volwassenen" },
  en: { Beginners: "Beginners", Kinderen: "Kids", Volwassenen: "Adults" },
  ru: { Beginners: "Новички", Kinderen: "Дети", Volwassenen: "Взрослые" },
};
export const groupTitle = (key, lang) => (GROUPS[lang] || GROUPS.nl)[key] || key;
