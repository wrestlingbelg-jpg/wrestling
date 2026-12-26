import React, { useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Eraser, ImagePlus, Mail, Pencil, Phone, Trash2 } from "lucide-react";
import { cleanUrl, getSponsors, levelNames, LEVELS, SPONSORS_KEY } from "../../lib/sponsors";
import { adminText } from "./adminText";

const EMPTY = { id: "", name: "", url: "", level: "bronze", logo: "", plate: "" };
const DATE_LOCALE = { nl: "nl-BE", en: "en-GB", ru: "ru-RU" };

function SponsorForm({ x, lang, start, busy, upload, onSave, onCancel }) {
  const names = levelNames(lang);
  const [form, setForm] = useState(start);
  const [uploading, setUploading] = useState(false);
  const [badUrl, setBadUrl] = useState(false);
  const file = useRef(null);
  const [cutFailed, setCutFailed] = useState(false);
  const send = async (chosen) => {
    setCutFailed(false);
    setUploading(true);
    const done = await upload(chosen);
    setUploading(false);
    if (done) setForm((f) => ({ ...f, ...done }));
  };
  const pick = (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (chosen) send(chosen);
  };
  // logos added before the site could cut the white background away
  const cut = async () => {
    setUploading(true);
    try {
      const response = await fetch(form.logo);
      if (!response.ok) throw new Error("logo not loaded");
      const blob = await response.blob();
      await send(new File([blob], "logo", { type: blob.type }));
    } catch (_err) {
      setCutFailed(true);
      setUploading(false);
    }
  };
  const submit = (event) => {
    event.preventDefault();
    const url = cleanUrl(form.url);
    if (url === null) {
      setBadUrl(true);
      return;
    }
    onSave({ ...form, name: form.name.trim(), url, id: form.id || `s${Date.now()}` });
  };
  return (
    <form className="adm-sponsor-form" onSubmit={submit}>
      <div className="adm-photo">
        <span className={`adm-logo is-${form.plate}`}>{form.logo ? <img src={form.logo} alt="" /> : <strong>{form.name || x.sp.noLogo}</strong>}</span>
        <button type="button" className="btn btn-ghost" disabled={uploading} onClick={() => file.current.click()}>
          <ImagePlus size={17} aria-hidden="true" />{uploading ? x.uploading : form.logo ? x.replace : x.sp.pickLogo}
        </button>
        {form.logo && !form.plate && <button type="button" className="btn btn-primary" disabled={uploading} onClick={cut}><Eraser size={17} aria-hidden="true" />{x.sp.cut}</button>}
        {cutFailed && <p className="form-error" role="alert">{x.sp.cutFailed}</p>}
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick} />
        <small className="adm-hint">{x.sp.logoHint}</small>
      </div>
      <div className="adm-fields">
        <label>{x.sp.name}<input type="text" required pattern=".*\S.*" maxLength={150} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></label>
        <label>
          {x.sp.url} ({x.optional})
          <input type="text" inputMode="url" placeholder="www.voorbeeld.be" value={form.url} aria-invalid={badUrl} onChange={(e) => { setBadUrl(false); setForm((f) => ({ ...f, url: e.target.value })); }} />
        </label>
        {badUrl && <p className="form-error" role="alert">{x.sp.badUrl}</p>}
        <label>
          {x.sp.level}
          <select value={form.level} onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))}>
            {LEVELS.map((level) => <option key={level} value={level}>{names[level]}</option>)}
          </select>
        </label>
        {form.logo && form.plate && (
          <label>
            {x.sp.plate}
            <select value={form.plate} onChange={(e) => setForm((f) => ({ ...f, plate: e.target.value }))}>
              <option value="dark">{x.sp.plateDark}</option>
              <option value="light">{x.sp.plateLight}</option>
            </select>
          </label>
        )}
        <div className="admin-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || uploading}>{busy ? x.busy : x.save}</button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={onCancel}>{x.cancel}</button>
        </div>
      </div>
    </form>
  );
}

export default function SponsorManager({ lang, overrides, requests, ready, upload, onSave, confirmRemove, onHandled, onDelete }) {
  const x = adminText(lang);
  const names = levelNames(lang);
  const sponsors = getSponsors(overrides);
  const [editing, setEditing] = useState(null); // null | "new" | id
  const [busy, setBusy] = useState(false);

  const store = async (items) => {
    setBusy(true);
    const ok = await onSave([{ lang: "all", content_key: SPONSORS_KEY, value_json: { items } }]);
    setBusy(false);
    if (ok) setEditing(null);
  };
  // the order counts within a level: swap with the neighbour of the same level
  const swap = (sponsor, step) => {
    const same = sponsors.filter((s) => s.level === sponsor.level);
    const other = same[same.indexOf(sponsor) + step];
    if (!other) return;
    store(sponsors.map((s) => (s.id === sponsor.id ? other : s.id === other.id ? sponsor : s)));
  };

  return (
    <div className="adm-stack">
      <section>
        <h4 className="adm-title">{x.sp.requests}</h4>
        {!ready ? (
          <div className="adm-empty"><strong>{x.sp.noTable}</strong><p>{x.sp.noTableHint}</p></div>
        ) : requests.length === 0 ? (
          <div className="adm-empty"><strong>{x.sp.noRequests}</strong></div>
        ) : (
          <div className="admin-list">
            {requests.map((r) => (
              <div key={r.id} className="admin-row">
                <div className="adm-request">
                  <span>
                    <strong>{r.company}</strong>
                    <span className="time-badge">{names[r.package] || x.sp.other}</span>
                    <span className={`status-pill status-${r.status === "new" ? "pending" : "confirmed"}`}>{r.status === "new" ? x.sp.fresh : x.sp.handled}</span>
                  </span>
                  <small>{[r.contact_name, r.email, r.phone, new Date(r.created_at).toLocaleDateString(DATE_LOCALE[lang])].filter(Boolean).join(", ")}</small>
                  {r.message && <p>{r.message}</p>}
                </div>
                <div className="admin-actions">
                  <a className="btn btn-ghost" href={`mailto:${encodeURIComponent(r.email).replace("%40", "@")}?subject=${encodeURIComponent("Sponsoring Wrestling Gym")}`}><Mail size={16} aria-hidden="true" />{x.sp.mail}</a>
                  {r.phone && <a className="btn btn-ghost" href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}><Phone size={16} aria-hidden="true" />{x.sp.call}</a>}
                  {r.status === "new" && <button type="button" className="btn btn-primary" onClick={() => onHandled(r)}><Check size={16} aria-hidden="true" />{x.sp.markHandled}</button>}
                  <button type="button" className="icon-btn danger" title={x.remove} aria-label={`${x.remove}: ${r.company}`} onClick={() => onDelete(r)}><Trash2 size={17} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="adm-title-row">
          <h4 className="adm-title">{x.sp.list}</h4>
          {editing === null && <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>{x.sp.add}</button>}
        </div>
        {editing !== null && (
          <div className="adm-panel">
            <SponsorForm
              key={editing}
              x={x}
              lang={lang}
              start={sponsors.find((s) => s.id === editing) || EMPTY}
              busy={busy}
              upload={upload}
              onCancel={() => setEditing(null)}
              onSave={(next) => store(editing === "new" ? [...sponsors, next] : sponsors.map((s) => (s.id === next.id ? next : s)))}
            />
          </div>
        )}
        {sponsors.length === 0 && editing === null && (
          <div className="adm-empty"><strong>{x.sp.none}</strong><p>{x.sp.noneHint}</p></div>
        )}
        {sponsors.length > 0 && editing === null && (
          <ul className="adm-posts">
            {LEVELS.flatMap((level) => {
              const same = sponsors.filter((s) => s.level === level);
              return same.map((s, index) => (
                <li key={s.id}>
                  <span className={`adm-logo is-${s.plate}`}>{s.logo ? <img src={s.logo} alt="" /> : <strong>{s.name}</strong>}</span>
                  <div><strong>{s.name}</strong><small>{[names[s.level], s.url.replace(/^https?:\/\/|\/$/g, "")].filter(Boolean).join(", ")}</small></div>
                  <div className="admin-actions">
                    <button type="button" className="icon-btn" title={x.up} aria-label={`${x.up}: ${s.name}`} disabled={busy || index === 0} onClick={() => swap(s, -1)}><ChevronUp size={17} /></button>
                    <button type="button" className="icon-btn" title={x.down} aria-label={`${x.down}: ${s.name}`} disabled={busy || index === same.length - 1} onClick={() => swap(s, 1)}><ChevronDown size={17} /></button>
                    <button type="button" className="btn btn-ghost" onClick={() => setEditing(s.id)}><Pencil size={16} aria-hidden="true" />{x.edit}</button>
                    <button type="button" className="icon-btn danger" title={x.remove} aria-label={`${x.remove}: ${s.name}`} disabled={busy} onClick={async () => (await confirmRemove(s.name)) && store(sponsors.filter((o) => o.id !== s.id))}><Trash2 size={17} /></button>
                  </div>
                </li>
              ));
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
