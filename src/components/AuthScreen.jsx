import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, BellOff, Calendar, Clock3, Eye, EyeOff, Wallet, X } from "lucide-react";
import logoUrl from "../assets/logo.svg";
import wordmarkUrl from "../assets/wordmark.svg";

// Texts of this screen only; labels of the fields come from translations.js.
const TEXT = {
  nl: {
    loginHead: "WELKOM TERUG",
    registerHead: "TRAIN MET ONS MEE",
    inside: [[Calendar, "Je rooster"], [Wallet, "Je betalingen"], [BellOff, "Afwezigheid melden"]],
    steps: ["Vul het formulier in", "De coach bekijkt je aanvraag", "Na goedkeuring kun je inloggen"],
    show: "Wachtwoord tonen",
    hide: "Wachtwoord verbergen",
    password: "Minstens 6 tekens",
    busy: "Even geduld…",
    close: "Sluiten",
    queuedError: "Je bent ingelogd, maar je bewaarde aanvraag kon niet worden verzonden. Vul het formulier opnieuw in.",
  },
  en: {
    loginHead: "WELCOME BACK",
    registerHead: "TRAIN WITH US",
    inside: [[Calendar, "Your schedule"], [Wallet, "Your payments"], [BellOff, "Report an absence"]],
    steps: ["Fill in the form", "The coach reviews your request", "Once approved, you can sign in"],
    show: "Show password",
    hide: "Hide password",
    password: "At least 6 characters",
    busy: "One moment…",
    close: "Close",
    queuedError: "You are signed in, but your saved request could not be sent. Please fill in the form again.",
  },
  ru: {
    loginHead: "С ВОЗВРАЩЕНИЕМ",
    registerHead: "ТРЕНИРУЙТЕСЬ С НАМИ",
    inside: [[Calendar, "Ваше расписание"], [Wallet, "Ваши оплаты"], [BellOff, "Сообщить о пропуске"]],
    steps: ["Заполните форму", "Тренер рассмотрит заявку", "После одобрения можно войти"],
    show: "Показать пароль",
    hide: "Скрыть пароль",
    password: "Минимум 6 символов",
    busy: "Подождите…",
    close: "Закрыть",
    queuedError: "Вы вошли, но сохранённую заявку отправить не удалось. Заполните форму ещё раз.",
  },
};
export const authText = (lang) => TEXT[lang] || TEXT.nl;

export default function AuthScreen({
  t, lang, mode, onMode, values, setters, onSubmit, busy, error, sent, notice, photo, onOpen, onClose,
}) {
  const x = authText(lang);
  const isLogin = mode === "login";
  const [showPassword, setShowPassword] = useState(false);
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

  const field = (name) => ({ value: values[name], onChange: (e) => setters[name](e.target.value) });

  return (
    <div className="auth">
      <aside className="auth-side">
        <img className="auth-photo" {...photo} alt="" />
        <span className="auth-brand">
          <img src={logoUrl} alt="" width="72" height="42" />
          <img src={wordmarkUrl} alt="Wrestling Gym" width="164" height="15" />
        </span>
        <div className="auth-panel">
          <p className="auth-head font-display">{isLogin ? x.loginHead : x.registerHead}</p>
          {isLogin ? (
            <ul className="auth-inside">
              {x.inside.map(([Icon, label]) => (
                <li key={label}><Icon size={24} strokeWidth={1.75} aria-hidden="true" />{label}</li>
              ))}
            </ul>
          ) : (
            <ol className="auth-steps">
              {x.steps.map((step) => <li key={step}>{step}</li>)}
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
              <Clock3 size={48} strokeWidth={1.5} aria-hidden="true" />
              <h2 ref={doneTitle} tabIndex={-1}>{t.pendingModalTitle}</h2>
              <p>{t.pendingModalText}</p>
              <button type="button" className="d-btn" onClick={() => onMode("login")}>{t.pendingModalBtn}</button>
            </div>
          ) : (
            <>
              <div className="auth-tabs" role="group" aria-label={t.loginTab}>
                <button type="button" aria-pressed={isLogin} onClick={() => onMode("login")}>{t.loginTab}</button>
                <button type="button" aria-pressed={!isLogin} onClick={() => onMode("register")}>{t.registerTab}</button>
              </div>

              <h2>{isLogin ? t.loginTitle : t.registerTitle}</h2>
              <p className="auth-lead">{isLogin ? t.loginDesc : t.registerDesc}</p>
              {notice && <p className="auth-notice">{notice}</p>}

              <form className="auth-form" onSubmit={onSubmit}>
                {!isLogin && (
                  <div className="auth-two">
                    <label>
                      {t.firstNameLabel}
                      <input type="text" required autoComplete="given-name" {...field("firstName")} />
                    </label>
                    <label>
                      {t.lastNameLabel}
                      <input type="text" required autoComplete="family-name" {...field("lastName")} />
                    </label>
                  </div>
                )}
                <div className={isLogin ? "auth-one" : "auth-two"}>
                  <label>
                    {t.emailLabel}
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
                  </label>
                  {!isLogin && (
                    <label>
                      {t.phoneLabel}
                      <input type="tel" required autoComplete="tel" placeholder="+32" {...field("phone")} />
                    </label>
                  )}
                </div>
                {!isLogin && (
                  <fieldset className="auth-groups">
                    <legend>{t.groupSelectLabel}</legend>
                    {Object.entries(t.groups).map(([key, label]) => (
                      <label key={key}>
                        <input
                          type="radio"
                          name="auth-group"
                          value={key}
                          checked={values.group === key}
                          onChange={() => setters.group(key)}
                        />
                        <span>{label.match(/\((.+)\)/)?.[1] || label}</span>
                      </label>
                    ))}
                  </fieldset>
                )}
                <div className={isLogin ? "auth-one" : "auth-two"}>
                  <div className="auth-field">
                    <label htmlFor="auth-password">{t.passwordLabel}</label>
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
                    {!isLogin && <small id="auth-password-hint">{x.password}</small>}
                  </div>
                  {!isLogin && (
                    <label className="auth-top">
                      {t.requestNotesLabel}
                      <input type="text" placeholder={t.requestNotesPlaceholder} {...field("note")} />
                    </label>
                  )}
                </div>
                {error && <p ref={errorBox} className="auth-error" role="alert">{error}</p>}
                <button type="submit" className="d-btn" disabled={busy}>
                  {busy ? x.busy : isLogin ? t.loginBtn : t.registerBtn}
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
