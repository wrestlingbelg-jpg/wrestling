import React from "react";
import { MessageCircle, Phone } from "lucide-react";
import { phoneHref } from "../../lib/contact";

const TEXT = {
  nl: { group: "Gekozen groep", phone: "Telefoon", email: "E-mail", note: "Opmerking", noNote: "Niets ingevuld", date: "Aangemeld op", lang: "Taal", langs: { nl: "Nederlands", en: "Engels", ru: "Russisch" }, empty: "Niet ingevuld", more: "Gegevens bekijken", lost: "Bij dit account hoort geen aanvraag met gegevens. Vraag de persoon om naam en telefoon voor je goedkeurt." },
  en: { group: "Chosen group", phone: "Phone", email: "Email", note: "Note", noNote: "Nothing filled in", date: "Registered on", lang: "Language", langs: { nl: "Dutch", en: "English", ru: "Russian" }, empty: "Not filled in", more: "Show details", lost: "There is no request with details for this account. Ask the person for a name and phone number before you approve." },
  ru: { group: "Выбранная группа", phone: "Телефон", email: "Email", note: "Комментарий", noNote: "Ничего не написал", date: "Дата регистрации", lang: "Язык", langs: { nl: "Нидерландский", en: "Английский", ru: "Русский" }, empty: "Не указан", more: "Показать данные", lost: "К этому аккаунту нет заявки с данными. Перед одобрением узнайте у человека имя и телефон." },
};
const LOCALE = { nl: "nl-BE", en: "en-GB", ru: "ru-RU" };

// The registration form keeps everything in one request: contact "email • phone",
// notes "[ACCOUNT_APPROVAL_REQUEST] | Phone: ... | note".
export function readRequest(request) {
  const parts = String(request?.notes || "").split("|").map((part) => part.trim()).filter((part) => part && part !== "[ACCOUNT_APPROVAL_REQUEST]");
  const phonePart = parts.find((part) => /^Phone:/i.test(part));
  const contact = String(request?.contact || "").split("•").slice(1).join(" ").trim();
  return {
    phone: phonePart ? phonePart.replace(/^Phone:\s*/i, "") : contact,
    note: parts.filter((part) => part !== phonePart).join(" | "),
  };
}

// Belgian numbers are often written as 0470...; WhatsApp needs the country code.
function whatsapp(phone) {
  let digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `32${digits.slice(1)}`;
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

// Everything the person filled in when registering. Open while the account waits for approval.
export default function AccountInfo({ lang, account, request, card, groups, pending }) {
  const x = TEXT[lang] || TEXT.nl;
  const { phone, note } = request ? readRequest(request) : readRequest(card);
  const group = request?.group_key || card?.group_key;
  const created = request?.created_at || account.created_at;
  const wa = phone && whatsapp(phone);
  const rows = [
    request && [x.group, groups?.[group] || group],
    [x.phone, phone ? (
      <span className="adm-info-phone">
        <a href={phoneHref(phone)}><Phone size={15} aria-hidden="true" />{phone}</a>
        {wa && <a href={wa} target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true" />WhatsApp</a>}
      </span>
    ) : x.empty],
    [x.email, account.email ? <a href={`mailto:${account.email}`}>{account.email}</a> : x.empty],
    request && [x.note, note || x.noNote],
    created && [x.date, new Date(created).toLocaleString(LOCALE[lang] || LOCALE.nl, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })],
    request?.lang && [x.lang, x.langs[request.lang] || request.lang],
  ].filter(Boolean);
  const list = (
    <dl className="adm-info">
      {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
  if (pending) return <>{!request && <p className="adm-info-lost">{x.lost}</p>}{list}</>;
  return <details className="adm-info-more"><summary>{x.more}</summary>{list}</details>;
}
