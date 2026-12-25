import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";

const NAMES = { nl: "Nederlands", en: "English", ru: "Русский" };

// The language menu in the header on computers. Phones keep the three buttons in the menu.
export default function LangMenu({ lang, langs, setLang, label }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="lang-menu desktop-only" ref={root}>
      <button type="button" ref={trigger} className="lang-trigger" aria-expanded={open} aria-label={`${label}: ${NAMES[lang]}`} onClick={() => setOpen((v) => !v)}>
        <Globe size={18} strokeWidth={1.75} aria-hidden="true" />
        {lang.toUpperCase()}
        <ChevronDown size={16} aria-hidden="true" className={open ? "is-open" : ""} />
      </button>
      {open && (
        <ul className="lang-list" aria-label={label}>
          {langs.map((code) => (
            <li key={code}>
              <button type="button" lang={code} aria-current={code === lang ? "true" : undefined} onClick={() => { setLang(code); setOpen(false); trigger.current?.focus(); }}>
                {NAMES[code]}
                {code === lang && <Check size={18} aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
