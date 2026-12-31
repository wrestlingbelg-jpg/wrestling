import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ShieldCheck } from "lucide-react";

const UI = {
  nl: {
    cancel: "Annuleren",
    confirm: "Bevestigen",
    sure: "Weet je het zeker?",
    understand: "Ik begrijp dat dit niet ongedaan kan worden gemaakt",
  },
  en: {
    cancel: "Cancel",
    confirm: "Confirm",
    sure: "Are you sure?",
    understand: "I understand this cannot be undone",
  },
  ru: {
    cancel: "Отмена",
    confirm: "Подтвердить",
    sure: "Вы уверены?",
    understand: "Я понимаю, что это действие нельзя отменить",
  },
};

// action -> per language { title, message, danger?, ok? }.  {vars} are filled in at call time.
const ACTIONS = {
  confirmRequest: {
    danger: false,
    nl: ["Aanvraag goedkeuren?", "{name} start met de gratis proefperiode. Gekozen groep na de betaling: {group}."],
    en: ["Approve request?", "{name} starts the free trial. Chosen group after the payment: {group}."],
    ru: ["Одобрить заявку?", "{name} начнёт бесплатный пробный период. Выбранная группа после оплаты: {group}."],
  },
  rejectRequest: {
    danger: false,
    nl: ["Aanvraag afwijzen?", "De aanvraag van {name} wordt als afgewezen gemarkeerd."],
    en: ["Reject request?", "The request from {name} will be marked as rejected."],
    ru: ["Отклонить заявку?", "Заявка от {name} будет отмечена как отклонённая."],
  },
  deleteRequest: {
    danger: true,
    nl: ["Aanvraag verwijderen?", "De aanvraag van {name} wordt definitief verwijderd."],
    en: ["Delete request?", "The request from {name} will be permanently deleted."],
    ru: ["Удалить заявку?", "Заявка от {name} будет удалена безвозвратно."],
  },
  addMember: {
    danger: false,
    nl: ["Leerling toevoegen?", "{name} wordt toegevoegd aan groep {group}."],
    en: ["Add student?", "{name} will be added to group {group}."],
    ru: ["Добавить ученика?", "{name} будет добавлен(а) в группу {group}."],
  },
  memberGroup: {
    danger: false,
    nl: ["Groep wijzigen?", "{name} gaat naar groep {group}."],
    en: ["Change group?", "{name} will be moved to group {group}."],
    ru: ["Сменить группу?", "{name} будет переведён(а) в группу {group}."],
  },
  toggleActive: {
    danger: false,
    nl: ["Status wijzigen?", "{name}: {state}."],
    en: ["Change status?", "{name}: {state}."],
    ru: ["Изменить статус?", "{name}: {state}."],
  },
  saveNote: {
    danger: false,
    nl: ["Notitie opslaan?", "De notitie van de coach voor {name} wordt overschreven."],
    en: ["Save note?", "The coach note for {name} will be overwritten."],
    ru: ["Сохранить заметку?", "Заметка тренера для {name} будет перезаписана."],
  },
  deleteAbsence: {
    danger: true,
    nl: ["Melding verwijderen?", "De afwezigheidsmelding wordt definitief verwijderd."],
    en: ["Delete notice?", "The absence notice will be permanently deleted."],
    ru: ["Удалить уведомление?", "Уведомление о пропуске будет удалено безвозвратно."],
  },
  saveAccount: {
    danger: false,
    nl: ["Rol wijzigen?", "{name} krijgt de rol: {role}."],
    en: ["Change role?", "{name} will get the role: {role}."],
    ru: ["Изменить роль?", "{name} получит роль: {role}."],
  },
  deleteAccount: {
    danger: true,
    nl: ["Account verwijderen?", "Het account {name} wordt verwijderd en kan niet meer inloggen."],
    en: ["Delete account?", "The account {name} will be deleted and can no longer log in."],
    ru: ["Удалить аккаунт?", "Аккаунт {name} будет удалён, войти с ним больше будет нельзя."],
  },
  addAccountToStudents: {
    danger: false,
    nl: ["Account goedkeuren?", "{name} kan dan inloggen en start met de gratis proefperiode. Na de betaling komt de persoon automatisch in groep {group}."],
    en: ["Approve account?", "{name} can then log in and starts the free trial. After the payment the person joins group {group} automatically."],
    ru: ["Одобрить аккаунт?", "{name} сможет войти и начнёт бесплатный пробный период. После оплаты автоматически попадёт в группу {group}."],
  },
  createPost: {
    danger: false,
    nl: ["Bericht publiceren?", "“{title}” wordt opgeslagen en automatisch vertaald."],
    en: ["Publish post?", "“{title}” will be saved and translated automatically."],
    ru: ["Опубликовать пост?", "«{title}» будет сохранён и автоматически переведён."],
  },
  saveEditPost: {
    danger: false,
    nl: ["Wijzigingen opslaan?", "Het bericht “{title}” wordt bijgewerkt."],
    en: ["Save changes?", "The post “{title}” will be updated."],
    ru: ["Сохранить изменения?", "Пост «{title}» будет обновлён."],
  },
  deletePost: {
    danger: true,
    nl: ["Bericht verwijderen?", "“{title}” wordt definitief verwijderd van de site."],
    en: ["Delete post?", "“{title}” will be permanently removed from the site."],
    ru: ["Удалить пост?", "«{title}» будет удалён с сайта безвозвратно."],
  },
  saveContent: {
    danger: false,
    nl: ["Site-aanpassing opslaan?", "Bezoekers zien de wijziging direct op de website."],
    en: ["Save site change?", "Visitors will see the change on the website right away."],
    ru: ["Сохранить изменение сайта?", "Посетители сразу увидят изменение на сайте."],
  },
  leaveEditor: {
    danger: false,
    nl: ["Wijzigingen niet opslaan?", "Wat je hebt aangepast en nog niet hebt opgeslagen, gaat verloren."],
    en: ["Leave without saving?", "The changes you have not saved yet will be lost."],
    ru: ["Выйти без сохранения?", "Несохранённые изменения пропадут."],
  },
  deleteSponsor: {
    danger: false,
    nl: ["Sponsor van de site halen?", "{name} verdwijnt van de pagina Sponsors en van de homepage."],
    en: ["Remove this sponsor from the site?", "{name} disappears from the Sponsors page and the home page."],
    ru: ["Убрать спонсора с сайта?", "{name} исчезнет со страницы «Спонсорам» и с главной."],
  },
  deleteAlbum: {
    danger: true,
    nl: ["Album verwijderen?", "“{title}” en alle foto's ({count}) worden voorgoed gewist."],
    en: ["Delete this album?", "“{title}” and all its photos ({count}) are deleted for good."],
    ru: ["Удалить альбом?", "«{title}» и все его фото ({count}) будут удалены навсегда."],
  },
  deletePhotos: {
    danger: true,
    nl: ["Foto's verwijderen?", "Gekozen foto's: {count}. Ze worden voorgoed gewist uit “{title}”."],
    en: ["Delete photos?", "Chosen photos: {count}. They are deleted for good from “{title}”."],
    ru: ["Удалить фото?", "Выбрано фото: {count}. Они будут удалены из альбома «{title}» навсегда."],
  },
  deleteOwnVideo: {
    danger: true,
    nl: ["Video verwijderen?", "“{title}” verdwijnt van de site en het bestand wordt voorgoed gewist."],
    en: ["Delete this video?", "“{title}” disappears from the site and the file is deleted for good."],
    ru: ["Удалить видео?", "«{title}» исчезнет с сайта, а файл будет удалён навсегда."],
  },
  deleteReel: {
    danger: false,
    nl: ["Video van de site halen?", "“{title}” verdwijnt van de site. Op Instagram blijft de video staan."],
    en: ["Remove this video from the site?", "“{title}” disappears from the site. It stays on Instagram."],
    ru: ["Убрать видео с сайта?", "«{title}» исчезнет с сайта. В Instagram видео останется."],
  },
  deleteVideo: {
    danger: false,
    nl: ["Video van de site halen?", "“{title}” verdwijnt van de site. Op YouTube blijft de video staan."],
    en: ["Remove this video from the site?", "“{title}” disappears from the site. It stays on YouTube."],
    ru: ["Убрать видео с сайта?", "«{title}» исчезнет с сайта. На YouTube видео останется."],
  },
  deleteMember: {
    danger: true,
    nl: ["Leerling verwijderen?", "{name} wordt met alle gegevens definitief verwijderd."],
    en: ["Delete student?", "{name} will be permanently deleted with all their data."],
    ru: ["Удалить ученика?", "{name} будет удалён(а) вместе со всеми данными безвозвратно."],
  },
  logout: {
    danger: false,
    nl: ["Uitloggen?", "Je wordt uitgelogd uit het beheerpaneel."],
    en: ["Log out?", "You will be signed out of the admin panel."],
    ru: ["Выйти?", "Вы выйдете из панели управления."],
  },
};

function fill(text, vars = {}) {
  return String(text).replace(/\{(\w+)\}/g, (_m, k) => (vars[k] ?? ""));
}

export function describeAction(lang, key, vars) {
  const def = ACTIONS[key];
  const L = def?.[lang] ? lang : "nl";
  const [title, message] = def?.[L] || ["", ""];
  return { title: fill(title, vars), message: fill(message, vars), danger: Boolean(def?.danger) };
}

export function useConfirm(lang = "nl") {
  const [state, setState] = useState(null);
  const resolverRef = useRef(null);

  const ask = useCallback(
    (key, vars) =>
      new Promise((resolve) => {
        resolverRef.current = resolve;
        setState({ ...describeAction(lang, key, vars) });
      }),
    [lang]
  );

  const close = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setState(null);
    if (resolve) resolve(result);
  }, []);

  const dialog = state ? (
    <ConfirmDialog lang={lang} {...state} onCancel={() => close(false)} onConfirm={() => close(true)} />
  ) : null;

  return { ask, dialog };
}

function ConfirmDialog({ lang, title, message, danger, onCancel, onConfirm }) {
  const ui = UI[lang] || UI.nl;
  const [understood, setUnderstood] = useState(false);
  const cancelRef = useRef(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="confirm-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className={`confirm-window${danger ? " is-danger" : ""}`}>
        <div className="confirm-icon">{danger ? <AlertTriangle size={26} /> : <ShieldCheck size={26} />}</div>
        <h3 id="confirm-title">{title}</h3>
        <p>{message}</p>
        {danger && (
          <label className="confirm-check">
            <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
            <span>{ui.understand}</span>
          </label>
        )}
        <div className="confirm-actions">
          <button type="button" className="btn btn-ghost" ref={cancelRef} onClick={onCancel}>
            {ui.cancel}
          </button>
          <button type="button" className={`btn ${danger ? "btn-danger" : "btn-primary"}`} disabled={danger && !understood} onClick={onConfirm}>
            {ui.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
