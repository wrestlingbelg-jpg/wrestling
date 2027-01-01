import React, { useMemo, useRef, useState } from "react";
import { Check, CheckCircle2, Clock, Copy, FileUp } from "lucide-react";
import { dueFor, euro, longDate, payNote } from "../lib/membership";
import { bankText, cleanIban, qrMatrix, qrPath, showIban, transferCode, validIban } from "../lib/qr";

const MAX_FILE = 10 * 1024 * 1024;
const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

const TEXT = {
  nl: {
    trial: "Proefperiode", trialLead: "Je hebt {used} van de {visits} gratis trainingen gedaan. Proberen kan tot en met {date}.",
    trialNext: "Wil je blijven? Betaal het lidgeld, dan kom je voor een jaar in de groep {group}.",
    over: "Je proefperiode is voorbij", overLead: "Betaal het lidgeld om verder te trainen. Je komt dan voor een jaar in de groep {group}.",
    active: "Je zit in de groep {group}", activeLead: "Je lidmaatschap loopt tot en met {date}.",
    renewLead: "Je kunt al verlengen. Het nieuwe jaar start pas na {date}, dus je verliest geen dagen.",
    expired: "Je lidmaatschap is afgelopen", expiredLead: "Het liep tot en met {date}. Betaal voor een nieuw jaar om weer mee te trainen in de groep {group}.",
    legacy: "Lidgeld", legacyLead: "Je jaarlijkse betaling is hier nog niet geregistreerd. Heb je al betaald? Dan zet de coach dat voor je in orde.",
    visit: "Training {n}", done: "gedaan", open: "nog vrij",
    choose: "Hoe wil je betalen?", full: "Volledig lidgeld", fullNote: "voor 1 jaar", ocmw: "Met attest van het OCMW", ocmwNote: "het OCMW betaalt {rest} aan de club",
    scan: "Scan de code met de app van je bank. Het bedrag en de mededeling met je naam staan al ingevuld.", onPhone: "Betaal je op deze telefoon? Kopieer dan de gegevens naar de app van je bank.",
    amount: "Bedrag", iban: "Rekening", holder: "Naam", note: "Mededeling", copy: "Kopieer", copied: "Gekopieerd",
    paidButton: "Ik heb betaald", paidNote: "Klik hierop nadat je betaald hebt. De coach kijkt de betaling na, daarna zit je meteen in de groep.", busy: "Even geduld…",
    checking: "We kijken je betaling na", checkingNote: "Je meldde een betaling van {amount} op {date}, mededeling {reference}. Een overschrijving kan een paar dagen duren. Zodra het geld er is, kom je in de groep {group}.",
    notFound: "We zien je betaling van {amount} niet op onze rekening. Kijk het bedrag en de mededeling na. Is het geld wel vertrokken? Neem dan contact op met de coach.",
    ocmwHow: "Vraag eerst een attest aan bij het OCMW van je gemeente. Stuur het hier door als PDF of als duidelijke foto. We kijken het na bij het OCMW. Is alles in orde, dan betaal je zelf nog {reduced}.",
    pick: "Kies je attest", other: "Kies een ander bestand", send: "Attest versturen", privacy: "Alleen jij en de coaches van de club kunnen dit document zien.",
    badFile: "Kies een PDF, JPG of PNG van maximaal 10 MB.",
    sent: "We kijken je attest na", sentNote: "Verstuurd op {date}: {file}. We nemen contact op met het OCMW. Je krijgt een e-mail zodra we meer weten.", replace: "Ander document sturen",
    refused: "Je attest is niet aanvaard.", reason: "Reden: {note}", approved: "Je attest is goedgekeurd. Je betaalt zelf nog {reduced}.",
    offline: "Betaal bij de coach in de zaal. Hij bevestigt je betaling, daarna kom je in de groep.", error: "Dat is niet gelukt. Probeer het opnieuw of spreek de coach aan.",
  },
  en: {
    trial: "Trial period", trialLead: "You have used {used} of your {visits} free sessions. You can try until {date}.",
    trialNext: "Would you like to stay? Pay the membership fee and you join the group {group} for one year.",
    over: "Your trial has ended", overLead: "Pay the membership fee to keep training. You then join the group {group} for one year.",
    active: "You are in the group {group}", activeLead: "Your membership runs until {date}.",
    renewLead: "You can already renew. The new year only starts after {date}, so you do not lose any days.",
    expired: "Your membership has ended", expiredLead: "It ran until {date}. Pay for a new year to train in the group {group} again.",
    legacy: "Membership fee", legacyLead: "Your yearly payment is not registered here yet. Have you already paid? The coach will add it for you.",
    visit: "Session {n}", done: "done", open: "available",
    choose: "How would you like to pay?", full: "Full membership fee", fullNote: "for 1 year", ocmw: "With an OCMW certificate", ocmwNote: "the OCMW pays {rest} to the club",
    scan: "Scan the code with your bank app. The amount and the reference with your name are already filled in.", onPhone: "Paying on this phone? Copy the details to your bank app.",
    amount: "Amount", iban: "Account", holder: "Name", note: "Reference", copy: "Copy", copied: "Copied",
    paidButton: "I have paid", paidNote: "Click here after you have paid. The coach checks the payment and then you are in the group right away.", busy: "One moment…",
    checking: "We are checking your payment", checkingNote: "You reported a payment of {amount} on {date}, reference {reference}. A bank transfer can take a few days. You join the group {group} as soon as the money arrives.",
    notFound: "We do not see your payment of {amount} in our account. Please check the amount and the reference. Has the money left your account? Contact the coach.",
    ocmwHow: "First ask the OCMW (social services) of your municipality for a certificate (attest). Send it here as a PDF or a clear photo. We check it with the OCMW. If everything is in order, you only pay {reduced} yourself.",
    pick: "Choose your certificate", other: "Choose another file", send: "Send certificate", privacy: "Only you and the club's coaches can see this document.",
    badFile: "Choose a PDF, JPG or PNG of up to 10 MB.",
    sent: "We are checking your certificate", sentNote: "Sent on {date}: {file}. We will contact the OCMW. You will get an email when we know more.", replace: "Send another document",
    refused: "Your certificate was not accepted.", reason: "Reason: {note}", approved: "Your certificate has been approved. You only pay {reduced} yourself.",
    offline: "Pay the coach at the gym. After the coach confirms your payment, you join the group.", error: "That did not work. Try again or talk to the coach.",
  },
  ru: {
    trial: "Пробный период", trialLead: "Бесплатных тренировок пройдено: {used} из {visits}. Пробовать можно до {date} включительно.",
    trialNext: "Хотите остаться? Оплатите взнос, и вы на год попадёте в группу «{group}».",
    over: "Пробный период закончился", overLead: "Чтобы тренироваться дальше, оплатите взнос. Вы на год попадёте в группу «{group}».",
    active: "Вы в группе «{group}»", activeLead: "Членство действует до {date} включительно.",
    renewLead: "Продлить можно уже сейчас. Новый год начнётся только после {date}, поэтому дни не пропадут.",
    expired: "Членство закончилось", expiredLead: "Оно действовало до {date}. Чтобы снова тренироваться в группе «{group}», оплатите новый год.",
    legacy: "Членский взнос", legacyLead: "Ваша годовая оплата здесь ещё не отмечена. Если вы уже платили, тренер это отметит.",
    visit: "Тренировка {n}", done: "пройдена", open: "ещё доступна",
    choose: "Как хотите оплатить?", full: "Полный взнос", fullNote: "за 1 год", ocmw: "Со справкой (attest) OCMW", ocmwNote: "ещё {rest} клубу платит OCMW",
    scan: "Отсканируйте код в приложении вашего банка. Сумма и описание с вашим именем уже заполнены.", onPhone: "Платите с этого телефона? Скопируйте данные в приложение банка.",
    amount: "Сумма", iban: "Счёт", holder: "Получатель", note: "Описание платежа", copy: "Копировать", copied: "Скопировано",
    paidButton: "Я оплатил", paidNote: "Нажмите после оплаты. Тренер проверит платёж, и вы сразу окажетесь в группе.", busy: "Подождите…",
    checking: "Проверяем вашу оплату", checkingNote: "Вы сообщили об оплате {amount}, дата: {date}, описание: {reference}. Перевод может идти несколько дней. Как только деньги придут, вы попадёте в группу «{group}».",
    notFound: "Мы не видим вашу оплату {amount} на нашем счёте. Проверьте сумму и описание платежа. Если деньги списались, свяжитесь с тренером.",
    ocmwHow: "Сначала попросите справку (attest) в OCMW вашей коммуны. Пришлите её сюда как PDF или чёткое фото. Мы проверим её в OCMW. Если всё в порядке, вы заплатите сами только {reduced}.",
    pick: "Выбрать справку", other: "Выбрать другой файл", send: "Отправить справку", privacy: "Этот документ видите только вы и тренеры клуба.",
    badFile: "Выберите PDF, JPG или PNG размером до 10 МБ.",
    sent: "Проверяем вашу справку", sentNote: "Отправлено {date}: {file}. Мы свяжемся с OCMW. Когда будет ответ, придёт письмо.", replace: "Отправить другой документ",
    refused: "Справку не удалось принять.", reason: "Причина: {note}", approved: "Справка принята. Вам осталось заплатить {reduced}.",
    offline: "Оплатите у тренера в зале. Он подтвердит оплату, и вы попадёте в группу.", error: "Не получилось. Попробуйте ещё раз или обратитесь к тренеру.",
  },
};

function CopyRow({ x, label, value, copy = value }) {
  const [done, setDone] = useState(false);
  const run = async () => {
    try {
      await navigator.clipboard.writeText(copy);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch (_err) {
      // the text can still be selected by hand
    }
  };
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
      <button type="button" className="mem-copy" onClick={run} aria-label={`${done ? x.copied : x.copy}: ${label}`}>{done ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}</button>
    </div>
  );
}

function PayByQr({ x, lang, fill, settings, amount, text, busy, onPaid }) {
  const holder = bankText(settings.holder);
  const matrix = useMemo(() => qrMatrix(transferCode({ iban: settings.iban, holder, amount, text })), [settings.iban, holder, amount, text]);
  const size = matrix.length + 8;
  return (
    <div className="mem-qr">
      <svg viewBox={`-4 -4 ${size} ${size}`} role="img" aria-label={fill(x.scan)} shapeRendering="crispEdges"><rect x="-4" y="-4" width={size} height={size} fill="#fff" /><path d={qrPath(matrix)} fill="#000" /></svg>
      <div>
        <p className="mem-wide">{x.scan}</p>
        <p className="mem-narrow">{x.onPhone}</p>
        <dl>
          <CopyRow x={x} label={x.amount} value={euro(amount, lang)} copy={Number(amount).toFixed(2).replace(".", ",")} />
          <CopyRow x={x} label={x.iban} value={showIban(settings.iban)} copy={cleanIban(settings.iban)} />
          <CopyRow x={x} label={x.holder} value={holder} />
          <CopyRow x={x} label={x.note} value={text} />
        </dl>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={onPaid}>{busy ? x.busy : x.paidButton}</button>
        <small>{x.paidNote}</small>
      </div>
    </div>
  );
}

export default function MembershipCard({ lang, member, status, settings, groupLabel, payments, requests, onClaim, onAttest }) {
  const x = TEXT[lang] || TEXT.nl;
  const due = dueFor(member.id, requests, settings);
  const { request } = due;
  const own = (payments || []).filter((p) => p.member_id === member.id);
  const claim = own.find((p) => p.status === "open" && p.method === "bank");
  const missed = !claim && own[0]?.status === "failed" ? own[0] : null;
  const [choice, setChoice] = useState("");
  const [file, setFile] = useState(null);
  const [again, setAgain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const input = useRef(null);

  const { state } = status;
  const date = (iso) => longDate(iso, lang);
  const fill = (text, extra = {}) =>
    Object.entries({
      used: Math.min(status.used, settings.visits), visits: settings.visits, group: groupLabel, reduced: euro(settings.reduced, lang),
      rest: euro(Math.max(settings.price - settings.reduced, 0), lang), date: date(state === "trial" ? status.lastDay : member.paid_until), ...extra,
    }).reduce((result, [key, value]) => result.replaceAll(`{${key}}`, value), text);

  const run = async (action) => {
    setBusy(true);
    setProblem("");
    const ok = await action();
    setBusy(false);
    if (!ok) setProblem(x.error);
    return ok;
  };
  const pickFile = (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    const good = FILE_TYPES.includes(chosen.type) && chosen.size <= MAX_FILE;
    setFile(good ? chosen : null);
    setProblem(good ? "" : x.badFile);
  };
  const sendFile = async () => {
    if (await run(() => onAttest(file))) {
      setFile(null);
      setAgain(false);
    }
  };

  const mayRenew = state === "active" && status.daysLeft <= 45;
  const mayPay = state !== "active" || mayRenew;
  const title = { trial: x.trial, trial_over: x.over, active: x.active, expired: x.expired, legacy: x.legacy }[state];
  const lead = { trial: x.trialLead, trial_over: x.overLead, active: mayRenew ? x.renewLead : x.activeLead, expired: x.expiredLead, legacy: x.legacyLead }[state];
  const withBank = validIban(settings.iban) && bankText(settings.holder);
  const pay = (amount) =>
    withBank
      ? <PayByQr x={x} lang={lang} fill={fill} settings={settings} amount={amount} text={payNote(member)} busy={busy} onPaid={() => run(onClaim)} />
      : <p>{x.offline}</p>;
  const waiting = request?.status === "submitted";
  const refused = request?.status === "rejected";
  const selected = choice || (waiting || refused ? "ocmw" : "");

  return (
    <section className={`mem-card is-${state}`}>
      <h4>{state === "active" && <CheckCircle2 size={24} aria-hidden="true" />}{fill(title)}</h4>
      <p>{fill(lead)}</p>
      {state === "trial" && (
        <>
          <ol className="mem-visits">
            {Array.from({ length: settings.visits }, (_, i) => (
              <li key={i} className={i < status.used ? "is-done" : ""} aria-label={`${x.visit.replace("{n}", i + 1)}: ${i < status.used ? x.done : x.open}`}>{i + 1}</li>
            ))}
          </ol>
          <p>{fill(x.trialNext)}</p>
        </>
      )}

      {mayPay && claim && (
        <div className="mem-message" role="status">
          <strong><Clock size={20} aria-hidden="true" />{x.checking}</strong>
          {fill(x.checkingNote, { amount: euro(claim.amount, lang), date: date(claim.created_at), reference: payNote(member) })}
        </div>
      )}
      {mayPay && !claim && (
        <div className="mem-pay">
          {missed && <p className="mem-message is-failed">{fill(x.notFound, { amount: euro(missed.amount, lang) })}</p>}
          {due.reduced ? (
            <>
              <p className="mem-message is-paid">{fill(x.approved)}</p>
              {pay(settings.reduced)}
            </>
          ) : (
            <>
              <fieldset className="mem-choice">
                <legend>{x.choose}</legend>
                {[["full", x.full, settings.price, x.fullNote], ["ocmw", x.ocmw, settings.reduced, x.ocmwNote]].map(([key, label, amount, note]) => (
                  <label key={key} className={selected === key ? "is-on" : ""}>
                    <input type="radio" name={`mem-${member.id}`} checked={selected === key} onChange={() => { setChoice(key); setProblem(""); }} />
                    <span>{label}</span><strong>{euro(amount, lang)}</strong><small>{fill(note)}</small>
                  </label>
                ))}
              </fieldset>
              {selected === "full" && pay(settings.price)}
              {selected === "ocmw" && (
                <div className="mem-attest">
                  {waiting && (
                    <div className="mem-message" role="status">
                      <strong><Clock size={20} aria-hidden="true" />{x.sent}</strong>
                      {fill(x.sentNote, { date: date(request.created_at), file: request.file_name })}
                    </div>
                  )}
                  {refused && <p className="mem-message is-failed">{x.refused} {request.note && x.reason.replace("{note}", request.note)}</p>}
                  {waiting && !again ? (
                    <button type="button" className="btn btn-ghost" onClick={() => setAgain(true)}>{x.replace}</button>
                  ) : (
                    <>
                      <p>{fill(x.ocmwHow)}</p>
                      <input ref={input} type="file" accept={FILE_TYPES.join(",")} hidden onChange={pickFile} />
                      <div className="mem-file">
                        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => input.current?.click()}><FileUp size={19} aria-hidden="true" />{file ? x.other : x.pick}</button>
                        {file && <span>{file.name}</span>}
                      </div>
                      {file && <button type="button" className="btn btn-primary" disabled={busy} onClick={sendFile}>{busy ? x.busy : x.send}</button>}
                      <small>{x.privacy}</small>
                    </>
                  )}
                </div>
              )}
            </>
          )}
          {problem && <p className="form-error" role="alert">{problem}</p>}
        </div>
      )}
    </section>
  );
}
