import React, { useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Phone, Plus } from "lucide-react";
import { supabase } from "../lib/supabase";
import { PATHS } from "../lib/router";
import { phoneHref } from "../lib/contact";
import { levelNames, LEVELS, packPrice } from "../lib/sponsors";
import logoUrl from "../assets/logo.svg";

const ICON = { strokeWidth: 1.75, "aria-hidden": true };

const TEXT = {
  nl: {
    packs: "Kies je plaats op het podium",
    choose: "Kies {level}",
    current: "Onze sponsors",
    yourLogo: "Hier kan jouw logo staan",
    become: "Word sponsor",
    all: "Bekijk de pakketten",
    formTitle: "Laat van je horen",
    formLead: "Vul je gegevens in. We nemen contact met je op om de afspraken te bespreken.",
    call: "Liever bellen?",
    company: "Bedrijf",
    contactName: "Contactpersoon",
    email: "E-mail",
    phone: "Telefoon (optioneel)",
    pack: "Pakket",
    other: "Nog niet zeker",
    message: "Bericht (optioneel)",
    messageHint: "Bijvoorbeeld wat je graag zou willen",
    send: "Aanvraag versturen",
    sending: "Even geduld…",
    privacy: "We gebruiken je gegevens alleen om over sponsoring contact op te nemen.",
    supported: "met steun van",
    yourCompany: "jouw bedrijf",
    supportedNote: "Zo staat je naam naast die van de club als gouden sponsor.",
    sentTitle: "Bedankt!",
    sentText: "Je aanvraag is verzonden. We nemen contact op via {email}.",
    another: "Nog een aanvraag",
    failed: "De aanvraag is niet verzonden. Probeer het later opnieuw of stuur ons een bericht op Instagram.",
  },
  en: {
    packs: "Choose your place on the podium",
    choose: "Choose {level}",
    current: "Our sponsors",
    yourLogo: "Your logo could be here",
    become: "Become a sponsor",
    all: "View the packages",
    formTitle: "Get in touch",
    formLead: "Leave your details. We will contact you to discuss the arrangements.",
    call: "Prefer to call?",
    company: "Company",
    contactName: "Contact person",
    email: "Email",
    phone: "Phone (optional)",
    pack: "Package",
    other: "Not sure yet",
    message: "Message (optional)",
    messageHint: "For example, what you would like",
    send: "Send request",
    sending: "One moment…",
    privacy: "We use your details only to contact you about sponsoring.",
    supported: "supported by",
    yourCompany: "your company",
    supportedNote: "This is how your name appears next to the club's as a gold sponsor.",
    sentTitle: "Thank you!",
    sentText: "Your request has been sent. We will contact you at {email}.",
    another: "Send another request",
    failed: "The request was not sent. Try again later or send us a message on Instagram.",
  },
  ru: {
    packs: "Выберите место на пьедестале",
    choose: "Выбрать «{level}»",
    current: "Наши спонсоры",
    yourLogo: "Здесь может быть ваш логотип",
    become: "Станьте спонсором",
    all: "Смотреть пакеты",
    formTitle: "Давайте познакомимся",
    formLead: "Оставьте свои данные. Мы свяжемся с вами и обсудим условия.",
    call: "Удобнее по телефону?",
    company: "Компания",
    contactName: "Контактное лицо",
    email: "Email",
    phone: "Телефон (необязательно)",
    pack: "Пакет",
    other: "Пока не решили",
    message: "Сообщение (необязательно)",
    messageHint: "Например, что для вас важно",
    send: "Отправить заявку",
    sending: "Подождите…",
    privacy: "Мы используем ваши данные только для связи по поводу спонсорства.",
    supported: "при поддержке",
    yourCompany: "вашей компании",
    supportedNote: "Так ваше имя будет стоять рядом с именем клуба у золотого партнёра.",
    sentTitle: "Спасибо!",
    sentText: "Заявка отправлена. Мы свяжемся с вами по адресу {email}.",
    another: "Отправить ещё одну",
    failed: "Заявка не отправлена. Попробуйте позже или напишите нам в Instagram.",
  },
};
const sponsorText = (lang) => TEXT[lang] || TEXT.nl;

// A medal with the place on it: 1 gold, 2 silver, 3 bronze.
function Medal({ place, size }) {
  return (
    <svg className="sp-medal" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      <path d="M8.6 9.6 4.4 2h5l2.6 4.8L14.6 2h5l-4.2 7.6" />
      <circle cx="12" cy="15.4" r="6.6" fill="currentColor" />
      <text x="12" y="18.6" textAnchor="middle" fontSize="9" fontWeight="700" stroke="none" fill="#0a0a0a">{place}</text>
    </svg>
  );
}

const siteLabel = (url) => {
  const host = new URL(url).hostname.replace(/^www\./, "");
  return { "instagram.com": "Instagram", "facebook.com": "Facebook" }[host] || host;
};

// ---------- companies that already support the club ----------
function SponsorLogos({ lang, sponsors, onChoose }) {
  const x = sponsorText(lang);
  const names = levelNames(lang);
  return LEVELS.map((level) => {
    const list = sponsors.filter((s) => s.level === level);
    if (list.length === 0) return null;
    const free = <><Plus size={30} {...ICON} strokeWidth={1.5} /><span>{x.yourLogo}</span></>;
    return (
      <div key={level} className={`sp-level is-${level}`}>
        <h3><Medal place={LEVELS.indexOf(level) + 1} size={24} />{names[level]}</h3>
        <ul>
          {list.map((s) => {
            const body = (
              <>
                <span className="sp-logo">{s.logo ? <img src={s.logo} alt="" loading="lazy" /> : <b>{s.name}</b>}</span>
                <span className="sp-name">
                  <strong>{s.name}</strong>
                  {s.url && <small>{siteLabel(s.url)}<ArrowUpRight size={16} {...ICON} /></small>}
                </span>
              </>
            );
            return (
              <li key={s.id}>
                {s.url ? <a className="sp-card" href={s.url} target="_blank" rel="sponsored noopener noreferrer">{body}</a> : <div className="sp-card">{body}</div>}
              </li>
            );
          })}
          <li>
            {onChoose ? (
              <button type="button" className="sp-free" onClick={() => onChoose(level)}>{free}</button>
            ) : (
              <a className="sp-free" href={PATHS.sponsors}>{free}</a>
            )}
          </li>
        </ul>
      </div>
    );
  });
}

// ---------- the block on the home page ----------
export function HomeSponsors({ lang, t, sponsors }) {
  const x = sponsorText(lang);
  const has = sponsors.length > 0;
  return (
    <section className="d-sec sp-home">
      <div className="d-wrap">
        <div className={has ? "d-sec-head" : "sp-invite"}>
          <div>
            <h2>{has ? x.current : x.become}</h2>
            {!has && <p className="d-lead">{t.sponsorSection.desc}</p>}
          </div>
          <a href={PATHS.sponsors} className={has ? "d-link" : "d-btn"}>
            {has ? x.become : x.all}<ArrowRight size={20} {...ICON} />
          </a>
        </div>
        {has && <SponsorLogos lang={lang} sponsors={sponsors} />}
      </div>
    </section>
  );
}

// ---------- the packages as a winners' podium ----------
function Podium({ lang, packs, onChoose }) {
  const x = sponsorText(lang);
  const names = levelNames(lang);
  return (
    <ol className="sp-podium">
      {LEVELS.map((level) => {
        const price = packPrice(packs[level], lang);
        return (
          <li key={level} className={`is-${level}`}>
            <h3><Medal place={LEVELS.indexOf(level) + 1} size={42} />{names[level]}</h3>
            <p className="sp-price"><strong>{price.amount}</strong> {price.year}</p>
            <ul>
              {packs[level].items[lang].map((item) => (
                <li key={item}><Check size={20} {...ICON} strokeWidth={2.25} /><span>{item}</span></li>
              ))}
            </ul>
            <button type="button" className="d-btn" onClick={() => onChoose(level)}>
              {x.choose.replace("{level}", lang === "ru" ? names[level] : names[level].toLowerCase())}
              <ArrowRight size={20} {...ICON} />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

const EMPTY = { company: "", contact_name: "", email: "", phone: "", message: "" };

function SponsorForm({ lang, form, setForm, pack, setPack, instagramUrl, phone, locked }) {
  const x = sponsorText(lang);
  const names = levelNames(lang);
  const [state, setState] = useState("idle"); // idle | sending | failed | sent
  const trap = useRef(null); // people do not see this field, spam robots fill it in
  const field = (name) => ({ value: form[name], onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })) });

  const submit = async (event) => {
    event.preventDefault();
    if (locked) return;
    if (trap.current?.value) {
      setState("sent");
      return;
    }
    if (!supabase) {
      setState("failed");
      return;
    }
    setState("sending");
    const row = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim() || null]));
    const { error } = await supabase.from("sponsor_requests").insert([{ ...row, package: pack, lang }]);
    setState(error ? "failed" : "sent");
  };

  if (state === "sent") {
    return (
      <div className="sp-sent" role="status">
        <Check size={48} {...ICON} />
        <h2>{x.sentTitle}</h2>
        <p>{x.sentText.replace("{email}", form.email.trim())}</p>
        <button type="button" className="d-btn d-btn-line" onClick={() => { setForm(EMPTY); setState("idle"); }}>{x.another}</button>
      </div>
    );
  }
  return (
    <>
      <h2>{x.formTitle}</h2>
      <p className="d-lead">{x.formLead}</p>
      {phone && (
        <p className="sp-call">
          <Phone size={20} {...ICON} />
          <span>{x.call} <a href={phoneHref(phone)}>{phone}</a></span>
        </p>
      )}
      <form className="auth-form" onSubmit={submit}>
        <fieldset className="auth-groups sp-choice">
          <legend>{x.pack}</legend>
          {[...LEVELS, "other"].map((level) => (
            <label key={level}>
              <input type="radio" name="sponsor-pack" value={level} checked={pack === level} onChange={() => setPack(level)} />
              <span>{names[level] || x.other}</span>
            </label>
          ))}
        </fieldset>
        <div className="auth-two">
          <label>{x.company}<input type="text" required maxLength={150} pattern=".*\S.*" autoComplete="organization" {...field("company")} /></label>
          <label>{x.contactName}<input type="text" required maxLength={120} pattern=".*\S.*" autoComplete="name" {...field("contact_name")} /></label>
          <label>{x.email}<input type="email" required maxLength={200} pattern="[^@\s]+@[^@\s]+\.[^@\s]+" autoComplete="email" {...field("email")} /></label>
          <label>{x.phone}<input type="tel" maxLength={60} autoComplete="tel" {...field("phone")} /></label>
        </div>
        <label>{x.message}<textarea rows={4} maxLength={2000} placeholder={x.messageHint} {...field("message")} /></label>
        <div className="sp-trap" aria-hidden="true"><input ref={trap} type="text" name="fax" tabIndex={-1} autoComplete="off" /></div>
        {state === "failed" && (
          <p className="auth-error" role="alert">
            {x.failed} <a href={instagramUrl} target="_blank" rel="noreferrer">@wrestling_gym</a>
          </p>
        )}
        <button type="submit" className="d-btn" disabled={state === "sending"}>
          {state === "sending" ? x.sending : <>{x.send}<ArrowRight size={20} {...ICON} /></>}
        </button>
        <small className="sp-privacy">{x.privacy}</small>
      </form>
    </>
  );
}

export function SponsorsPage({ head, lang, packs, sponsors, instagramUrl, phone, locked }) {
  const x = sponsorText(lang);
  const [form, setForm] = useState(EMPTY);
  const [pack, setPack] = useState("other");
  const contact = useRef(null);
  const choose = (level) => {
    setPack(level);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    contact.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    contact.current?.querySelector('input[autocomplete="organization"]')?.focus({ preventScroll: true });
  };
  return (
    <>
      {head}
      <section className="d-page-body sp-packs">
        <div className="d-wrap">
          <h2>{x.packs}</h2>
          <Podium lang={lang} packs={packs} onChoose={choose} />
        </div>
      </section>
      {sponsors.length > 0 && (
        <section className="d-sec sp-current">
          <div className="d-wrap">
            <h2>{x.current}</h2>
            <SponsorLogos lang={lang} sponsors={sponsors} onChoose={choose} />
          </div>
        </section>
      )}
      <section className="sp-contact" ref={contact}>
        <div className="d-wrap sp-contact-in">
          <div className="sp-form">
            <SponsorForm lang={lang} form={form} setForm={setForm} pack={pack} setPack={setPack} instagramUrl={instagramUrl} phone={phone} locked={locked} />
          </div>
          <figure className="sp-lockup">
            <div>
              <img src={logoUrl} alt="" width="224" height="130" />
              <strong>Wrestling Gym</strong>
              <span>{x.supported}</span>
              <em>{form.company.trim() || x.yourCompany}</em>
            </div>
            <figcaption>{x.supportedNote}</figcaption>
          </figure>
        </div>
      </section>
    </>
  );
}
