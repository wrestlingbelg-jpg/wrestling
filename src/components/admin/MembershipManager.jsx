import React, { useEffect, useState } from "react";
import { Banknote, CircleCheck, CircleX, FileText, Landmark, Plus, QrCode, Settings2, Trash2, Undo2 } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { bankText, validIban } from "../../lib/qr";
import PayCodeDialog from "./PayCodeDialog";
import { callClub, dueFor, euro, getMembershipSettings, longDate, mailMember, memberState, MEMBERSHIP_KEY, payNote, today } from "../../lib/membership";

const TEXT = {
  nl: {
    claims: "Betalingen nakijken", claimsHint: "Deze leerlingen melden dat ze betaald hebben. Kijk op de rekening van de club en bevestig.", claimInfo: "Mededeling {reference}, gemeld op {date}", arrived: "Geld is er", missing: "Niet gevonden", missingAsk: "Is de betaling van {name} niet aangekomen? De leerling krijgt een e-mail.", missingDone: "{name} krijgt een e-mail dat de betaling niet gevonden is.",
    attests: "Attesten van het OCMW", attestsHint: "Bekijk het document, vraag het na bij het OCMW en beslis. Na je goedkeuring betaalt de leerling {reduced}.", toCheck: "Na te kijken, verstuurd op {date}", isOk: "Goedgekeurd op {date}", isNo: "Afgekeurd op {date}", view: "Document openen", accept: "Goedkeuren", refuse: "Afkeuren", reason: "Reden, de leerling ziet dit", refuseDone: "Attest van {name} afgekeurd.", acceptDone: "Attest van {name} goedgekeurd. De leerling betaalt nu {reduced}.",
    owes: "OCMW moet nog {rest} betalen", got: "{rest} van het OCMW ontvangen", gotButton: "OCMW heeft betaald", gotUndo: "Toch niet ontvangen", forget: "Document wissen", forgetAsk: "Document van {name} definitief wissen?", forgotten: "Document gewist.", noOpen: "Het document kan niet geopend worden.",
    extend: "Proefperiode opnieuw", noIban: "Vul bij Instellingen de rekening van de club in. Zonder rekening ziet de leerling geen QR-code.", badIban: "Dit rekeningnummer klopt niet. Kijk het na.", reducedLabel: "Eigen deel met attest (€)", withAttest: "met attest",
    noTable: "Betalingen staan nog niet aan", noTableHint: "Voer script 9 één keer uit in Supabase, in de SQL Editor.",
    waiting: "Wacht op betaling", trial: "Proefperiode", legacy: "Eerder toegevoegd, nog zonder betaling",
    legacyHint: "Deze leerlingen trainen gewoon verder en krijgen geen mails. Zet hier hun betaling, of start een proefperiode.",
    teams: "Groepen", empty: "Nog niemand", visits: "{used} van {visits} trainingen, tot en met {date}", ended: "Proefperiode voorbij", expired: "Verlopen op {date}", until: "Lid tot en met {date}",
    visit: "Was vandaag aanwezig", visited: "Vandaag genoteerd", undoVisit: "Aanwezigheid van vandaag wissen", visitGone: "Aanwezigheid van vandaag gewist.", start: "Start proefperiode",
    code: "QR-code", paid: "Heeft betaald", bank: "Overschrijving", cash: "Contant", confirm: "{name}: {price} ontvangen?", cancel: "Annuleren",
    saved: "Betaling opgeslagen. {name} zit in de groep {group}.", visitSaved: "{name}: training genoteerd.", undone: "Betaling ongedaan gemaakt.", started: "{name}: proefperiode gestart.", failed: "Niet gelukt. Probeer het opnieuw.",
    last: "Laatste betalingen", noPayments: "Nog geen betalingen.", undo: "Ongedaan maken", undoAsk: "Betaling van {name} ongedaan maken?", refunded: "terugbetaald", cancelled: "ongedaan gemaakt",
    settings: "Instellingen", price: "Lidgeld per jaar (€)", number: "Gratis trainingen", days: "Proefperiode in dagen", iban: "Rekeningnummer voor overschrijving", holder: "Naam van de rekening", save: "Opslaan",
    mailOn: "Automatische e-mails staan aan", mailOff: "Automatische e-mails staan nog uit",
  },
  en: {
    claims: "Payments to check", claimsHint: "These students say they have paid. Check the club's bank account and confirm.", claimInfo: "Reference {reference}, reported on {date}", arrived: "Money received", missing: "Not found", missingAsk: "Did the payment of {name} not arrive? The student gets an email.", missingDone: "{name} gets an email that the payment was not found.",
    attests: "OCMW certificates", attestsHint: "Look at the document, check it with the OCMW and decide. After your approval the student pays {reduced}.", toCheck: "To check, sent on {date}", isOk: "Approved on {date}", isNo: "Refused on {date}", view: "Open document", accept: "Approve", refuse: "Refuse", reason: "Reason, the student sees this", refuseDone: "Certificate of {name} refused.", acceptDone: "Certificate of {name} approved. The student now pays {reduced}.",
    owes: "OCMW still has to pay {rest}", got: "{rest} received from the OCMW", gotButton: "OCMW has paid", gotUndo: "Not received after all", forget: "Delete document", forgetAsk: "Delete the document of {name} for good?", forgotten: "Document deleted.", noOpen: "The document cannot be opened.",
    extend: "Restart trial", noIban: "Add the club's account in Settings. Without it the student does not see a QR code.", badIban: "This account number is not correct. Please check it.", reducedLabel: "Own part with certificate (€)", withAttest: "with certificate",
    noTable: "Payments are not switched on yet", noTableHint: "Run script 9 once in Supabase, in the SQL Editor.",
    waiting: "Waiting for payment", trial: "Trial period", legacy: "Added earlier, no payment yet",
    legacyHint: "These students keep training as before and get no emails. Register their payment here, or start a trial.",
    teams: "Groups", empty: "Nobody yet", visits: "{used} of {visits} sessions, until {date}", ended: "Trial ended", expired: "Expired on {date}", until: "Member until {date}",
    visit: "Was here today", visited: "Noted today", undoVisit: "Remove today's attendance", visitGone: "Today's attendance removed.", start: "Start trial",
    code: "QR code", paid: "Has paid", bank: "Bank transfer", cash: "Cash", confirm: "{name}: {price} received?", cancel: "Cancel",
    saved: "Payment saved. {name} is in the group {group}.", visitSaved: "{name}: session noted.", undone: "Payment undone.", started: "{name}: trial started.", failed: "That did not work. Please try again.",
    last: "Latest payments", noPayments: "No payments yet.", undo: "Undo", undoAsk: "Undo the payment of {name}?", refunded: "refunded", cancelled: "undone",
    settings: "Settings", price: "Fee per year (€)", number: "Free sessions", days: "Trial period in days", iban: "Account number for bank transfers", holder: "Account name", save: "Save",
    mailOn: "Automatic emails are on", mailOff: "Automatic emails are still off",
  },
  ru: {
    claims: "Проверить оплату", claimsHint: "Эти ученики сообщили, что оплатили. Посмотрите счёт клуба и подтвердите.", claimInfo: "Описание платежа: {reference}, отправлено {date}", arrived: "Деньги пришли", missing: "Не нашёл", missingAsk: "Оплата не пришла: {name}? Ученик получит письмо.", missingDone: "{name} получит письмо, что оплата не найдена.",
    attests: "Справки OCMW", attestsHint: "Откройте документ, уточните в OCMW и решите. После вашего согласия ученик платит {reduced}.", toCheck: "На проверке, отправлено {date}", isOk: "Принята {date}", isNo: "Отклонена {date}", view: "Открыть документ", accept: "Принять", refuse: "Отклонить", reason: "Причина, её увидит ученик", refuseDone: "Справка отклонена: {name}.", acceptDone: "Справка принята: {name}. Теперь ученик платит {reduced}.",
    owes: "OCMW должен клубу {rest}", got: "{rest} от OCMW получены", gotButton: "OCMW заплатил", gotUndo: "Всё-таки не получены", forget: "Удалить документ", forgetAsk: "Удалить документ навсегда: {name}?", forgotten: "Документ удалён.", noOpen: "Не удалось открыть документ.",
    extend: "Начать пробный заново", noIban: "Укажите счёт клуба в настройках. Без него ученик не увидит QR-код.", badIban: "Номер счёта с ошибкой. Проверьте его.", reducedLabel: "Со справкой OCMW ученик платит (€)", withAttest: "со справкой",
    noTable: "Оплаты ещё не включены", noTableHint: "Один раз выполните скрипт 9 в Supabase, в SQL Editor.",
    waiting: "Ждут оплаты", trial: "Пробный период", legacy: "Добавлены раньше, оплата не отмечена",
    legacyHint: "Эти ученики тренируются как раньше и писем не получают. Отметьте здесь их оплату или начните пробный период.",
    teams: "Команды", empty: "Пока никого", visits: "Тренировок: {used} из {visits}, до {date}", ended: "Пробный период закончился", expired: "Закончилось {date}", until: "Участник до {date}",
    visit: "Был сегодня", visited: "Сегодня отмечен", undoVisit: "Убрать сегодняшнюю отметку", visitGone: "Сегодняшняя отметка убрана.", start: "Начать пробный",
    code: "QR-код", paid: "Оплатил", bank: "Перевод", cash: "Наличные", confirm: "{name}: {price} получены?", cancel: "Отмена",
    saved: "Оплата сохранена. {name} теперь в группе «{group}».", visitSaved: "{name}: тренировка отмечена.", undone: "Оплата отменена.", started: "{name}: пробный период начался.", failed: "Не получилось. Попробуйте ещё раз.",
    last: "Последние оплаты", noPayments: "Оплат пока нет.", undo: "Отменить", undoAsk: "Отменить оплату: {name}?", refunded: "возвращено", cancelled: "отменено",
    settings: "Настройки", price: "Взнос за год (€)", number: "Бесплатных тренировок", days: "Пробный период, дней", iban: "Счёт для переводов", holder: "Имя получателя", save: "Сохранить",
    mailOn: "Автоматические письма включены", mailOff: "Автоматические письма ещё не включены",
  },
};

export default function MembershipManager({ lang, groups, members, visits, payments, requests, overrides, ready, onSaveSettings, onNotice, reload }) {
  const x = TEXT[lang] || TEXT.nl;
  const settings = getMembershipSettings(overrides);
  const [server, setServer] = useState(null); // { mail }
  const [asking, setAsking] = useState(""); // member id, or payment id for "undo"
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(null);
  const [reason, setReason] = useState("");
  const [codeFor, setCodeFor] = useState(null); // member whose QR code is shown

  useEffect(() => {
    callClub({ action: "status" }).then((status) => setServer(status || {}));
  }, []);

  if (!ready) return <div className="adm-empty"><strong>{x.noTable}</strong><p>{x.noTableHint}</p></div>;

  const fill = (text, values) => Object.entries(values).reduce((s, [key, value]) => s.replace(`{${key}}`, value), text);
  const act = async (query, member, message) => {
    setBusy(true);
    const { error } = await query;
    setBusy(false);
    setAsking("");
    onNotice(error ? x.failed : message, Boolean(error));
    if (!error && member) mailMember(member);
    await reload();
  };
  const list = members
    .filter((m) => m.active !== false)
    .map((m) => ({ ...m, ...memberState(m, visits, settings), groupLabel: groups[m.group_key] || m.group_key }));
  const by = (...states) => list.filter((m) => states.includes(m.state)).sort((a, b) => a.full_name.localeCompare(b.full_name));
  const reduced = euro(settings.reduced, lang);
  const rest = euro(Math.max(settings.price - settings.reduced, 0), lang);

  const register = (m, method) =>
    act(supabase.rpc("register_club_payment", { p_member: m.id, p_method: method }), m.id, fill(x.saved, { name: m.full_name, group: m.groupLabel }));

  // The document is private: the link works for one minute, only for coaches.
  const openFile = async (request) => {
    const tab = window.open("", "_blank");
    const { data, error } = await supabase.storage.from("attesten").createSignedUrl(request.file_path, 60);
    if (error || !data?.signedUrl) {
      tab?.close();
      onNotice(x.noOpen, true);
    } else if (tab) {
      tab.opener = null;
      tab.location.href = data.signedUrl;
    } else window.location.assign(data.signedUrl);
  };
  const forgetFile = async (request) => {
    const { error } = await supabase.storage.from("attesten").remove([request.file_path]);
    return error ? { error } : supabase.rpc("forget_ocmw_file", { p_request: request.id });
  };

  const claimRow = (p) => {
    const m = list.find((one) => one.id === p.member_id);
    if (!m) return null;
    const name = m.full_name;
    return (
      <div key={p.id} className="admin-row">
        <div className="adm-mem">
          <strong>{name}</strong>
          <span className="time-badge">{m.groupLabel}</span>
          <span className="adm-sum">{euro(p.amount, lang)}{p.reduced && ` ${x.withAttest}`}</span>
          <small>{fill(x.claimInfo, { reference: payNote(m), date: longDate(p.created_at, lang) })}</small>
        </div>
        <div className="admin-actions">
          {asking === p.id ? (
            <>
              <span className="adm-ask">{fill(x.missingAsk, { name })}</span>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(supabase.rpc("reject_club_payment", { p_payment: p.id }), m.id, fill(x.missingDone, { name }))}>{x.missing}</button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAsking("")}>{x.cancel}</button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => register(m, "bank")}><CircleCheck size={17} aria-hidden="true" />{x.arrived}</button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAsking(p.id)}>{x.missing}</button>
            </>
          )}
        </div>
      </div>
    );
  };

  const attestRow = (q) => {
    const m = members.find((one) => one.id === q.member_id);
    if (!m) return null;
    const name = m.full_name;
    const isNew = q.status === "submitted";
    const isOk = ["approved", "used"].includes(q.status);
    const line = isNew ? fill(x.toCheck, { date: longDate(q.created_at, lang) }) : fill(isOk ? x.isOk : x.isNo, { date: longDate(q.decided_at, lang) });
    return (
      <div key={q.id} className="admin-row">
        <div className="adm-mem">
          <strong>{name}</strong>
          <span className="time-badge">{groups[m.group_key] || m.group_key}</span>
          <small>{line}</small>
          {isOk && <small className={q.club_paid_at ? "" : "adm-owes"}>{fill(q.club_paid_at ? x.got : x.owes, { rest })}</small>}
        </div>
        <div className="admin-actions">
          {asking === `no-${q.id}` ? (
            <form
              className="adm-reason"
              onSubmit={(event) => {
                event.preventDefault();
                act(supabase.rpc("decide_ocmw", { p_request: q.id, p_ok: false, p_note: reason.trim() }), m.id, fill(x.refuseDone, { name }));
              }}
            >
              <label>{x.reason}<input type="text" autoFocus maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
              <button type="submit" className="btn btn-primary" disabled={busy}>{x.refuse}</button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAsking("")}>{x.cancel}</button>
            </form>
          ) : asking === `del-${q.id}` ? (
            <>
              <span className="adm-ask">{fill(x.forgetAsk, { name })}</span>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(forgetFile(q), null, x.forgotten)}>{x.forget}</button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAsking("")}>{x.cancel}</button>
            </>
          ) : (
            <>
              {q.file_path && <button type="button" className="btn btn-ghost" onClick={() => openFile(q)}><FileText size={17} aria-hidden="true" />{x.view}</button>}
              {isNew && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(supabase.rpc("decide_ocmw", { p_request: q.id, p_ok: true, p_note: "" }), m.id, fill(x.acceptDone, { name, reduced }))}>{x.accept}</button>}
              {(isNew || q.status === "approved") && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setReason(""); setAsking(`no-${q.id}`); }}>{x.refuse}</button>}
              {isOk && <button type="button" className={`btn ${q.club_paid_at ? "btn-ghost" : "btn-primary"}`} disabled={busy} onClick={() => act(supabase.rpc("mark_ocmw_paid", { p_request: q.id, p_paid: !q.club_paid_at }), null, fill(q.club_paid_at ? x.owes : x.got, { rest }))}>{q.club_paid_at ? x.gotUndo : x.gotButton}</button>}
              {!isNew && q.file_path && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAsking(`del-${q.id}`)}><Trash2 size={17} aria-hidden="true" />{x.forget}</button>}
            </>
          )}
        </div>
      </div>
    );
  };

  const row = (m) => {
    const due = dueFor(m.id, requests, settings);
    const claimed = claims.some((p) => p.member_id === m.id);
    const visit = visits.find((v) => v.member_id === m.id && v.visit_date === today());
    const info = {
      trial: fill(x.visits, { used: m.used, visits: settings.visits, date: longDate(m.lastDay, lang) }),
      trial_over: x.ended,
      expired: fill(x.expired, { date: longDate(m.paid_until, lang) }),
      active: fill(x.until, { date: longDate(m.paid_until, lang) }),
      legacy: "",
    }[m.state];
    return (
      <div key={m.id} className="admin-row">
        <div className="adm-mem">
          <strong>{m.full_name}</strong>
          {m.state !== "active" && <span className="time-badge">{m.groupLabel}</span>}
          {due.reduced && <span className="adm-sum">{reduced} {x.withAttest}</span>}
          {info && <small>{info}</small>}
        </div>
        <div className="admin-actions">
          {asking === m.id ? (
            <>
              <span className="adm-ask">{fill(x.confirm, { name: m.full_name, price: euro(due.amount, lang) })}</span>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => register(m, "bank")}><Landmark size={17} aria-hidden="true" />{x.bank}</button>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => register(m, "cash")}><Banknote size={17} aria-hidden="true" />{x.cash}</button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAsking("")}>{x.cancel}</button>
            </>
          ) : (
            <>
              {visit && ["trial", "trial_over"].includes(m.state) && (
                <button type="button" className="btn btn-ghost" disabled={busy} title={x.undoVisit} onClick={() => act(supabase.from("trial_visits").delete().eq("id", visit.id), null, x.visitGone)}><CircleCheck size={17} aria-hidden="true" />{x.visited}</button>
              )}
              {!visit && m.state === "trial" && (
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(supabase.from("trial_visits").insert([{ member_id: m.id, visit_date: today() }]), m.id, fill(x.visitSaved, { name: m.full_name }))}><Plus size={17} aria-hidden="true" />{x.visit}</button>
              )}
              {m.state === "legacy" && (
                <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(supabase.from("members").update({ trial_started_at: new Date().toISOString() }).eq("id", m.id), m.id, fill(x.started, { name: m.full_name }))}>{x.start}</button>
              )}
              {m.state === "trial_over" && (
                <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(supabase.from("members").update({ trial_started_at: new Date().toISOString() }).eq("id", m.id), m.id, fill(x.started, { name: m.full_name }))}>{x.extend}</button>
              )}
              {(m.state !== "active" || m.daysLeft <= 45) && !claimed && validIban(settings.iban) && bankText(settings.holder) && (
                <button type="button" className="btn btn-ghost" onClick={() => setCodeFor(m)}><QrCode size={17} aria-hidden="true" />{x.code}</button>
              )}
              {(m.state !== "active" || m.daysLeft <= 45) && !claimed && (
                <button type="button" className={`btn ${["trial_over", "expired", "legacy"].includes(m.state) ? "btn-primary" : "btn-ghost"}`} disabled={busy} onClick={() => setAsking(m.id)}>{x.paid}</button>
              )}
            </>
          )}
        </div>
      </div>
    );
  };
  const claims = payments.filter((p) => p.status === "open" && p.method === "bank" && list.some((m) => m.id === p.member_id));
  // finished certificates disappear once the OCMW has paid and the document is deleted
  const attests = requests
    .filter((q) => q.status === "submitted" || q.file_path || (["approved", "used"].includes(q.status) && !q.club_paid_at))
    .sort((a, b) => (b.status === "submitted") - (a.status === "submitted") || String(b.created_at).localeCompare(String(a.created_at)));
  const section = (title, rows, hint, render = row) => rows.length > 0 && (
    <section>
      <h4 className="adm-title">{title} <em>{rows.length}</em></h4>
      {hint && <p className="adm-hint">{hint}</p>}
      <div className="admin-list">{rows.map(render)}</div>
    </section>
  );
  const active = by("active");
  const shown = payments.filter((p) => ["paid", "refunded"].includes(p.status) || (p.status === "cancelled" && p.paid_at)).slice(0, 15);
  const latest = (p) => !payments.some((o) => o.member_id === p.member_id && o.status === "paid" && o.paid_at > p.paid_at);

  return (
    <div className="adm-stack">
      {codeFor && <PayCodeDialog lang={lang} member={codeFor} requests={requests} settings={settings} onClose={() => setCodeFor(null)} />}
      <section className="adm-panel adm-mem-set">
        <ul>
          {server && <li className={server.mail ? "is-on" : ""}>{server.mail ? <CircleCheck size={18} aria-hidden="true" /> : <CircleX size={18} aria-hidden="true" />}{server.mail ? x.mailOn : x.mailOff}</li>}
          {!validIban(settings.iban) && <li><CircleX size={18} aria-hidden="true" />{x.noIban}</li>}
        </ul>
        {form ? (
          <form
            className="adm-fields"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!validIban(form.iban)) {
                onNotice(x.badIban, true);
                return;
              }
              setBusy(true);
              const value = { lang, reduced: Number(form.reduced), price: Number(form.price), visits: Number(form.visits), days: Number(form.days), iban: form.iban.trim(), holder: form.holder.trim() };
              const ok = await onSaveSettings([{ lang: "all", content_key: MEMBERSHIP_KEY, value_json: value }]);
              setBusy(false);
              if (ok) setForm(null);
            }}
          >
            <div className="adm-mem-fields">
              <label>{x.price}<input type="number" required min="1" max="99999" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
              <label>{x.reducedLabel}<input type="number" required min="1" max={form.price} step="0.01" value={form.reduced} onChange={(e) => setForm({ ...form, reduced: e.target.value })} /></label>
              <label>{x.number}<input type="number" required min="1" max="99" value={form.visits} onChange={(e) => setForm({ ...form, visits: e.target.value })} /></label>
              <label>{x.days}<input type="number" required min="1" max="999" value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} /></label>
              <label>{x.iban}<input type="text" required maxLength={42} placeholder="BE00 0000 0000 0000" value={form.iban} onChange={(e) => setForm({ ...form, iban: e.target.value })} /></label>
              <label>{x.holder}<input type="text" required maxLength={70} value={form.holder} onChange={(e) => setForm({ ...form, holder: e.target.value })} /></label>
            </div>
            <div className="admin-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>{x.save}</button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setForm(null)}>{x.cancel}</button>
            </div>
          </form>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setForm({ ...settings })}><Settings2 size={17} aria-hidden="true" />{x.settings}</button>
        )}
      </section>

      {section(x.claims, claims, x.claimsHint, claimRow)}
      {section(x.attests, attests, fill(x.attestsHint, { reduced }), attestRow)}
      {section(x.waiting, by("trial_over", "expired"))}
      {section(x.trial, by("trial"))}
      {section(x.legacy, by("legacy"), x.legacyHint)}

      <section>
        <h4 className="adm-title">{x.teams} <em>{active.length}</em></h4>
        {Object.entries(groups).map(([key, label]) => {
          const team = active.filter((m) => m.group_key === key);
          return (
            <div key={key} className="adm-team">
              <h5>{label} <em>{team.length}</em></h5>
              {team.length ? <div className="admin-list">{team.map(row)}</div> : <p className="adm-hint">{x.empty}</p>}
            </div>
          );
        })}
      </section>

      <section>
        <h4 className="adm-title">{x.last}</h4>
        {shown.length === 0 ? <p className="adm-hint">{x.noPayments}</p> : (
          <div className="admin-list">
            {shown.map((p) => (
              <div key={p.id} className="admin-row">
                <div className="adm-mem">
                  <strong>{p.member_name}</strong>
                  <span className={`status-pill ${p.status === "paid" ? "status-confirmed" : "status-rejected"}`}>{euro(p.amount, lang)}{p.status !== "paid" && `, ${x[p.status]}`}</span>
                  <small>{[x[p.method], p.reduced && x.withAttest, longDate(p.paid_at || p.created_at, lang)].filter(Boolean).join(", ")}</small>
                </div>
                {p.status === "paid" && p.member_id && latest(p) && (
                  <div className="admin-actions">
                    {asking === p.id ? (
                      <>
                        <span className="adm-ask">{fill(x.undoAsk, { name: p.member_name })}</span>
                        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(supabase.rpc("cancel_club_payment", { p_payment: p.id }), null, x.undone)}>{x.undo}</button>
                        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAsking("")}>{x.cancel}</button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-ghost" onClick={() => setAsking(p.id)}><Undo2 size={17} aria-hidden="true" />{x.undo}</button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
