import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowLeft, ArrowRight, BellOff, Calendar, Clock3, Eye, EyeOff, MailCheck, Wallet, X } from "lucide-react";
import logoUrl from "../assets/logo-small.webp";
import wordmarkUrl from "../assets/wordmark.svg";

// Texts of this screen only; labels of the fields come from translations.js.
const TEXT = {
  nl: {
    loginHead: "WELKOM TERUG",
    registerHead: "TRAIN MET ONS MEE",
    inside: [[Calendar, "Je rooster"], [Wallet, "Je betalingen"], [BellOff, "Afwezigheid melden"]],
    steps: ["Vul het formulier in", "De coach bekijkt je aanvraag", "Na goedkeuring kom je gratis proberen"],
    show: "Wachtwoord tonen",
    hide: "Wachtwoord verbergen",
    password: "Minstens 6 tekens",
    busy: "Even geduld…",
    close: "Sluiten",
    forgot: "Wachtwoord vergeten?",
    resetHead: "TERUG OP DE MAT",
    resetSteps: ["Vul je e-mailadres in", "Open de link in onze e-mail", "Kies een nieuw wachtwoord"],
    forgotTitle: "WACHTWOORD VERGETEN",
    forgotLead: "Vul het e-mailadres van je account in. Je krijgt een link om een nieuw wachtwoord te kiezen.",
    sendLink: "Link versturen",
    back: "Terug naar inloggen",
    mailTitle: "CONTROLEER JE E-MAIL",
    mailText: "Bestaat er een account met {email}, dan is de link onderweg. Niets ontvangen na een paar minuten? Kijk ook bij ongewenste e-mail.",
    newTitle: "NIEUW WACHTWOORD",
    newLead: "Kies een nieuw wachtwoord voor je account. Daarna log je ermee in.",
    newLabel: "Nieuw wachtwoord",
    save: "Wachtwoord opslaan",
    changed: "Je wachtwoord is gewijzigd. Log nu in met je nieuwe wachtwoord.",
    expired: "Deze link is verlopen of al gebruikt. Vraag hieronder een nieuwe aan.",
    tooMany: "Er zijn net al e-mails verstuurd. Wacht een paar minuten en probeer opnieuw.",
    mailError: "De e-mail kon niet worden verstuurd. Probeer het later opnieuw of vraag hulp aan de coach.",
    samePassword: "Dit is je oude wachtwoord. Kies een ander wachtwoord.",
    weakPassword: "Dit wachtwoord is te makkelijk te raden. Kies een langer wachtwoord.",
    passwordError: "Het wachtwoord is niet opgeslagen. Controleer de internetverbinding en probeer opnieuw.",
    queuedError: "Je bent ingelogd, maar je bewaarde aanvraag kon niet worden verzonden. Vul het formulier opnieuw in.",
    must: {all: "Velden met * zijn verplicht.", check: "Vul de rood gemarkeerde velden in.", firstName: "Vul je voornaam in.", lastName: "Vul je achternaam in.", email: "Vul een geldig e-mailadres in, bijvoorbeeld naam@gmail.com.", phone: "Vul een geldig telefoonnummer in, bijvoorbeeld +32 470 12 34 56.", group: "Kies een groep.", password: "Kies een wachtwoord van minstens 6 tekens."},
  },
  en: {
    loginHead: "WELCOME BACK",
    registerHead: "TRAIN WITH US",
    inside: [[Calendar, "Your schedule"], [Wallet, "Your payments"], [BellOff, "Report an absence"]],
    steps: ["Fill in the form", "The coach reviews your request", "Once approved, you can try for free"],
    show: "Show password",
    hide: "Hide password",
    password: "At least 6 characters",
    busy: "One moment…",
    close: "Close",
    forgot: "Forgot your password?",
    resetHead: "BACK ON THE MAT",
    resetSteps: ["Enter your email", "Open the link in our email", "Choose a new password"],
    forgotTitle: "FORGOT PASSWORD",
    forgotLead: "Enter the email address of your account. You will get a link to choose a new password.",
    sendLink: "Send link",
    back: "Back to sign in",
    mailTitle: "CHECK YOUR EMAIL",
    mailText: "If there is an account with {email}, the link is on its way. Nothing after a few minutes? Check your spam folder too.",
    newTitle: "NEW PASSWORD",
    newLead: "Choose a new password for your account. Then sign in with it.",
    newLabel: "New password",
    save: "Save password",
    changed: "Your password has been changed. Sign in with your new password.",
    expired: "This link has expired or was already used. Request a new one below.",
    tooMany: "Emails were sent just now. Wait a few minutes and try again.",
    mailError: "The email could not be sent. Try again later or ask the coach for help.",
    samePassword: "This is your old password. Choose a different one.",
    weakPassword: "This password is too easy to guess. Choose a longer one.",
    passwordError: "The password was not saved. Check your internet connection and try again.",
    queuedError: "You are signed in, but your saved request could not be sent. Please fill in the form again.",
    must: {all: "Fields with * are required.", check: "Fill in the fields marked in red.", firstName: "Enter your first name.", lastName: "Enter your last name.", email: "Enter a valid email address, for example name@gmail.com.", phone: "Enter a valid phone number, for example +32 470 12 34 56.", group: "Choose a group.", password: "Choose a password of at least 6 characters."},
  },
  ru: {
    loginHead: "С ВОЗВРАЩЕНИЕМ",
    registerHead: "ТРЕНИРУЙТЕСЬ С НАМИ",
    inside: [[Calendar, "Ваше расписание"], [Wallet, "Ваши оплаты"], [BellOff, "Сообщить о пропуске"]],
    steps: ["Заполните форму", "Тренер рассмотрит заявку", "После одобрения приходите на бесплатную пробную"],
    show: "Показать пароль",
    hide: "Скрыть пароль",
    password: "Минимум 6 символов",
    busy: "Подождите…",
    close: "Закрыть",
    forgot: "Забыли пароль?",
    resetHead: "СНОВА НА КОВЁР",
    resetSteps: ["Введите свой email", "Откройте ссылку в письме", "Придумайте новый пароль"],
    forgotTitle: "ЗАБЫЛИ ПАРОЛЬ",
    forgotLead: "Введите email своего аккаунта. Мы пришлём ссылку, по которой можно задать новый пароль.",
    sendLink: "Отправить ссылку",
    back: "Вернуться ко входу",
    mailTitle: "ПРОВЕРЬТЕ ПОЧТУ",
    mailText: "Если аккаунт с адресом {email} существует, ссылка уже в пути. Письма нет несколько минут? Проверьте папку «Спам».",
    newTitle: "НОВЫЙ ПАРОЛЬ",
    newLead: "Придумайте новый пароль для аккаунта. Потом войдите с ним.",
    newLabel: "Новый пароль",
    save: "Сохранить пароль",
    changed: "Пароль изменён. Войдите с новым паролем.",
    expired: "Ссылка устарела или уже использована. Запросите новую ниже.",
    tooMany: "Письма только что отправлялись. Подождите несколько минут и попробуйте снова.",
    mailError: "Письмо отправить не удалось. Попробуйте позже или обратитесь к тренеру.",
    samePassword: "Это ваш старый пароль. Придумайте другой.",
    weakPassword: "Этот пароль легко угадать. Придумайте пароль длиннее.",
    passwordError: "Пароль не сохранён. Проверьте интернет и попробуйте ещё раз.",
    queuedError: "Вы вошли, но сохранённую заявку отправить не удалось. Заполните форму ещё раз.",
    must: {all: "Поля со звёздочкой * обязательны.", check: "Заполните поля, отмеченные красным.", firstName: "Введите имя.", lastName: "Введите фамилию.", email: "Введите правильный email, например name@gmail.com.", phone: "Введите правильный номер телефона, например +32 470 12 34 56.", group: "Выберите группу.", password: "Придумайте пароль не короче 6 символов."},
  },
};
export const authText = (lang) => TEXT[lang] || TEXT.nl;

// Registration: which required fields are still empty or wrong. Only the note may stay empty.
function wrongFields(values) {
  const digits = values.phone.replace(/\D/g, "").length;
  return {
    firstName: !/\p{L}/u.test(values.firstName),
    lastName: !/\p{L}/u.test(values.lastName),
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim()),
    phone: digits < 8 || digits > 15 || !/^[+\d\s()./-]+$/.test(values.phone.trim()),
    group: !values.group,
    password: values.password.length < 6,
  };
}

const Star = () => <i className="auth-star" aria-hidden="true">{"\u00a0"}*</i>;

export default function AuthScreen({
  t, lang, mode, onMode, values, setters, onSubmit, busy, error, sent, notice, photo, onOpen, onClose,
}) {
  const x = authText(lang);
  const isLogin = mode === "login";
  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const isNew = mode === "newPassword";
  const isReset = isForgot || isNew;
  const title = isForgot ? x.forgotTitle : isNew ? x.newTitle : isLogin ? t.loginTitle : t.registerTitle;
  const lead = isForgot ? x.forgotLead : isNew ? x.newLead : isLogin ? t.loginDesc : t.registerDesc;
  const submitLabel = isForgot ? x.sendLink : isNew ? x.save : isLogin ? t.loginBtn : t.registerBtn;
  const [showPassword, setShowPassword] = useState(false);
  const [tried, setTried] = useState(false); // after the first attempt the messages follow the typing
  const form = useRef(null);
  const errorBox = useRef(null);
  const doneTitle = useRef(null);

  useLayoutEffect(() => {
    onOpen?.(true);
    return () => onOpen?.(false);
  }, [onOpen]);
  // The message can be outside the visible part of a phone screen.
  useEffect(() => {
    if (error) errorBox.current?.scrollIntoView({ block: "nearest" });
  }, [error]);
  useEffect(() => {
    if (sent) doneTitle.current?.focus();
  }, [sent]);

  useEffect(() => setTried(false), [mode, sent]);

  const wrong = isRegister && tried ? wrongFields(values) : {};
  const field = (name) => ({
    value: values[name],
    onChange: (e) => setters[name](e.target.value),
    ...(wrong[name] ? { "aria-invalid": true, "aria-describedby": `auth-wrong-${name}` } : {}),
  });
  const problem = (name) => wrong[name] && <small id={`auth-wrong-${name}`} className="auth-wrong">{x.must[name]}</small>;
  const submit = (event) => {
    if (isRegister && Object.values(wrongFields(values)).some(Boolean)) {
      event.preventDefault();
      flushSync(() => setTried(true));
      form.current.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    onSubmit(event);
  };

  return (
    <div className="auth">
      <aside className="auth-side">
        <img className="auth-photo" {...photo} alt="" />
        <span className="auth-brand">
          <img src={logoUrl} alt="" width="82" height="76" />
          <img src={wordmarkUrl} alt="Wrestling Gym" width="164" height="15" />
        </span>
        <div className="auth-panel">
          <p className="auth-head font-display">{isReset ? x.resetHead : isLogin ? x.loginHead : x.registerHead}</p>
          {isLogin ? (
            <ul className="auth-inside">
              {x.inside.map(([Icon, label]) => (
                <li key={label}><Icon size={24} strokeWidth={1.75} aria-hidden="true" />{label}</li>
              ))}
            </ul>
          ) : (
            <ol className="auth-steps">
              {(isReset ? x.resetSteps : x.steps).map((step) => <li key={step}>{step}</li>)}
            </ol>
          )}
        </div>
      </aside>

      <div className="auth-main">
        <button type="button" className="auth-close" onClick={onClose}>
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>{x.close}</span>
        </button>

        <div className="auth-box">
          {sent ? (
            <div className="auth-done">
              {isForgot ? <MailCheck size={48} strokeWidth={1.5} aria-hidden="true" /> : <Clock3 size={48} strokeWidth={1.5} aria-hidden="true" />}
              <h2 ref={doneTitle} tabIndex={-1}>{isForgot ? x.mailTitle : t.pendingModalTitle}</h2>
              <p>{isForgot ? x.mailText.replace("{email}", values.email.trim()) : t.pendingModalText}</p>
              <button type="button" className="d-btn" onClick={() => onMode("login")}>{isForgot ? x.back : t.pendingModalBtn}</button>
            </div>
          ) : (
            <>
              {!isReset && <div className="auth-tabs" role="group" aria-label={t.loginTab}>
                <button type="button" aria-pressed={isLogin} onClick={() => onMode("login")}>{t.loginTab}</button>
                <button type="button" aria-pressed={!isLogin} onClick={() => onMode("register")}>{t.registerTab}</button>
              </div>}
              {isForgot && (
                <button type="button" className="auth-back" onClick={() => onMode("login")}>
                  <ArrowLeft size={20} strokeWidth={1.75} aria-hidden="true" />{x.back}
                </button>
              )}

              <h2>{title}</h2>
              <p className="auth-lead">{lead}</p>
              {notice && <p className="auth-notice">{notice}</p>}

              <form ref={form} className="auth-form" noValidate={isRegister} onSubmit={submit}>
                {isRegister && <p className="auth-must">{x.must.all}</p>}
                {isRegister && (
                  <div className="auth-two">
                    <label>
                      <span>{t.firstNameLabel}<Star /></span>
                      <input type="text" required maxLength={60} autoComplete="given-name" {...field("firstName")} />
                      {problem("firstName")}
                    </label>
                    <label>
                      <span>{t.lastNameLabel}<Star /></span>
                      <input type="text" required maxLength={60} autoComplete="family-name" {...field("lastName")} />
                      {problem("lastName")}
                    </label>
                  </div>
                )}
                {!isNew && <div className={isRegister ? "auth-two" : "auth-one"}>
                  <label>
                    <span>{t.emailLabel}{isRegister && <Star />}</span>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder={t.emailPlaceholder}
                      {...field("email")}
                    />
                    {problem("email")}
                  </label>
                  {isRegister && (
                    <label>
                      <span>{t.phoneLabel}<Star /></span>
                      <input type="tel" required maxLength={30} autoComplete="tel" placeholder="+32" {...field("phone")} />
                      {problem("phone")}
                    </label>
                  )}
                </div>}
                {isRegister && (
                  <fieldset className="auth-groups">
                    <legend>{t.groupSelectLabel}<Star /></legend>
                    {Object.entries(t.groups).map(([key, label]) => (
                      <label key={key}>
                        <input
                          type="radio"
                          name="auth-group"
                          value={key}
                          required
                          aria-invalid={wrong.group || undefined}
                          aria-describedby={wrong.group ? "auth-wrong-group" : undefined}
                          checked={values.group === key}
                          onChange={() => setters.group(key)}
                        />
                        <span>{label.match(/\((.+)\)/)?.[1] || label}</span>
                      </label>
                    ))}
                    {problem("group")}
                  </fieldset>
                )}
                {!isForgot && <div className={isRegister ? "auth-two" : "auth-one"}>
                  <div className="auth-field">
                    <span className="auth-label">
                      <label htmlFor="auth-password"><span>{isNew ? x.newLabel : t.passwordLabel}{isRegister && <Star />}</span></label>
                      {isLogin && <button type="button" onClick={() => onMode("forgot")}>{x.forgot}</button>}
                    </span>
                    <span className="auth-password">
                      <input
                        id="auth-password"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        autoComplete={isLogin ? "current-password" : "new-password"}
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        aria-describedby={isLogin ? undefined : "auth-password-hint"}
                        {...field("password")}
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? x.hide : x.show}
                        title={showPassword ? x.hide : x.show}
                        onClick={() => setShowPassword((v) => !v)}
                      >
                        {showPassword ? <EyeOff size={20} strokeWidth={1.75} /> : <Eye size={20} strokeWidth={1.75} />}
                      </button>
                    </span>
                    {wrong.password ? problem("password") : !isLogin && <small id="auth-password-hint">{x.password}</small>}
                  </div>
                  {isRegister && (
                    <label className="auth-top">
                      {t.requestNotesLabel}
                      <input type="text" placeholder={t.requestNotesPlaceholder} {...field("note")} />
                    </label>
                  )}
                </div>}
                {Object.values(wrong).some(Boolean) && <p className="auth-error" role="alert">{x.must.check}</p>}
                {error && <p ref={errorBox} className="auth-error" role="alert">{error}</p>}
                <button type="submit" className="d-btn" disabled={busy}>
                  {busy ? x.busy : submitLabel}
                  {!busy && <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
