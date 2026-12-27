import React from "react";
import { euro } from "../lib/membership";

const TEXT = {
  nl: { title: "Wat kost het?", free: "Eerst proberen", freePrice: "Gratis", freeText: "{visits} trainingen in de eerste {days} dagen na je goedkeuring.", full: "Lid voor een jaar", fullText: "Je betaalt met een QR-code en traint een heel jaar mee in je groep.", ocmw: "Met attest van het OCMW", ocmwText: "Heb je recht op steun? Vraag het attest aan bij het OCMW van je gemeente voor je je inschrijft. Het OCMW betaalt dan {rest} aan de club." },
  en: { title: "What does it cost?", free: "Try it first", freePrice: "Free", freeText: "{visits} sessions in the first {days} days after your approval.", full: "Member for one year", fullText: "You pay with a QR code and train in your group for a full year.", ocmw: "With an OCMW certificate", ocmwText: "Are you entitled to support? Ask the OCMW (social services) of your municipality for the certificate before you sign up. The OCMW then pays {rest} to the club." },
  ru: { title: "Сколько это стоит?", free: "Сначала попробовать", freePrice: "Бесплатно", freeText: "Бесплатных тренировок: {visits}, в первые {days} дней после одобрения.", full: "Участник на год", fullText: "Вы платите по QR-коду и тренируетесь в своей группе целый год.", ocmw: "Со справкой (attest) OCMW", ocmwText: "Есть право на помощь? Попросите справку в OCMW вашей коммуны до записи в клуб. Тогда OCMW заплатит клубу {rest}." },
};

export default function FeeInfo({ lang, membership }) {
  const x = TEXT[lang] || TEXT.nl;
  const fill = (text) => text.replace("{visits}", membership.visits).replace("{days}", membership.days).replace("{rest}", euro(Math.max(membership.price - membership.reduced, 0), lang));
  const rows = [
    [x.free, x.freePrice, x.freeText],
    [x.full, euro(membership.price, lang), x.fullText],
    [x.ocmw, euro(membership.reduced, lang), x.ocmwText],
  ];
  return (
    <section className="d-page-body d-fees">
      <div className="d-wrap">
        <h2>{x.title}</h2>
        <ul>
          {rows.map(([title, price, text]) => (
            <li key={title}><h3>{title}</h3><strong>{price}</strong><p>{fill(text)}</p></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
