import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Globe, UserRound, X } from "lucide-react";

const NAMES = { nl: "Nederlands", en: "English", ru: "Русский" };
const SHEET_MS = 300;

// Three lines that turn into a cross.
export function MenuToggle({ open, label, onClick }) {
  return (
    <button type="button" className={`nav-toggle mobile-only ${open ? "is-open" : ""}`} aria-expanded={open} aria-controls="mobile-menu" aria-label={label} onClick={onClick}>
      <span aria-hidden="true"><i /><i /><i /></span>
    </button>
  );
}

// The languages come up from the bottom edge, close to the thumb.
export function LangSheet({ open, onClose, lang, langs, setLang, label, closeLabel }) {
  const dialog = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const box = dialog.current;
    if (open) {
      if (!box.open) box.showModal();
      box.getBoundingClientRect(); // the browser must see the start of the movement first
      setShown(true);
      return undefined;
    }
    setShown(false);
    const timer = setTimeout(() => box.open && box.close(), SHEET_MS);
    return () => clearTimeout(timer);
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className={`m-sheet ${shown ? "is-in" : ""}`}
      aria-label={label}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={(event) => event.key === "Escape" && event.stopPropagation()}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div>
        <header>
          <strong>{label}</strong>
          <button type="button" aria-label={closeLabel} onClick={onClose}><X size={24} aria-hidden="true" /></button>
        </header>
        <ul>
          {langs.map((code) => (
            <li key={code}>
              <button type="button" lang={code} aria-current={code === lang ? "true" : undefined} onClick={() => { setLang(code); onClose(); }}>
                <b aria-hidden="true">{code.toUpperCase()}</b>
                {NAMES[code]}
                {code === lang && <Check size={24} aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}

// The short button in the header of a phone: the language is one tap away without the menu.
export const LangChip = ({ lang, label, onClick }) => (
  <button type="button" className="m-lang-chip mobile-only" aria-haspopup="dialog" aria-label={`${label}: ${NAMES[lang]}`} onClick={onClick}>
    {lang.toUpperCase()}<ChevronDown size={16} aria-hidden="true" />
  </button>
);

// The menu of phones and tablets. It is always in the page, so that it can also close smoothly.
export function MobileMenu({ open, onClose, items, active, navLabel, cta, login, onLogin, lang, langLabel, onLang, children }) {
  const panel = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    panel.current.scrollTop = 0;
    const root = document.documentElement;
    root.classList.add("menu-lock");
    // turned to landscape or made wider: the ordinary menu takes over
    const wide = window.matchMedia("(min-width: 1025px)");
    const onWide = () => wide.matches && onClose();
    wide.addEventListener("change", onWide);
    return () => {
      root.classList.remove("menu-lock");
      wide.removeEventListener("change", onWide);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div id="mobile-menu" ref={panel} className={`mobile-menu mobile-only ${open ? "is-open" : ""}`} inert={open ? undefined : ""}>
      <div className="m-menu-in">
        <nav aria-label={navLabel}>
          <ul>
            {items.map((item, i) => (
              <li key={item.id} style={{ "--i": i }}>
                <a href={item.href} aria-current={item.id === active ? "page" : undefined} onClick={onClose}>{item.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="m-menu-end" style={{ "--i": items.length }}>
          <a href={cta.href} className="d-btn" onClick={onClose}>{cta.label}<ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" /></a>
          <div className="m-menu-tools">
            {login && <button type="button" onClick={onLogin}><UserRound size={20} strokeWidth={1.75} aria-hidden="true" />{login}</button>}
            <button type="button" aria-haspopup="dialog" aria-label={`${langLabel}: ${NAMES[lang]}`} onClick={onLang}>
              <Globe size={20} strokeWidth={1.75} aria-hidden="true" />{NAMES[lang]}<ChevronDown size={18} aria-hidden="true" />
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
