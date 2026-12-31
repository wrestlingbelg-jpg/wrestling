import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, ImagePlus, Pencil, Star, Trash2 } from "lucide-react";
import { albumCover, albumFolder, albumTitle, ALBUMS_KEY, getAlbums, MAX_ALBUMS_MB, newAlbumId, photoFiles, photoUrl } from "../../lib/albums";
import { prepareAlbumPhoto } from "../../lib/images";
import { albumPath } from "../../lib/router";
import { titleInAllLanguages } from "../../lib/translate";
import { unsaved } from "../../lib/unsaved";
import { adminText, LANGS } from "./adminText";

// iPhones turn their own format into JPEG by themselves when only these are asked for.
const ACCEPT = "image/jpeg,image/png,image/webp";
const MB = 1048576;
const LOCALE = { nl: "nl-BE", en: "en-GB", ru: "ru-RU" };
const today = () => new Date().toLocaleDateString("sv-SE");
const showDate = (date, lang) => (date ? new Date(`${date}T12:00:00`).toLocaleDateString(LOCALE[lang], { day: "numeric", month: "long", year: "numeric" }) : "");

function Progress({ x, step, onStop }) {
  return (
    <div className="adm-progress" role="status">
      <strong>{x.albumUp.replace("{n}", step.done).replace("{all}", step.all)}</strong>
      <progress aria-hidden="true" value={step.done} max={step.all} />
      <p>{x.albumUpHint}</p>
      <div className="admin-actions">
        <button type="button" className="btn btn-ghost" disabled={step.stopping} onClick={onStop}>{x.albumStop}</button>
      </div>
    </div>
  );
}

function FilesButton({ x, label, disabled, primary, onFiles }) {
  const input = useRef(null);
  return (
    <>
      <button type="button" className={`btn ${primary ? "btn-primary" : "btn-ghost"}`} disabled={disabled} onClick={() => input.current.click()}>
        <ImagePlus size={17} aria-hidden="true" />{label || x.albumPick}
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(event) => {
          const files = [...event.target.files];
          event.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}

function NewAlbum({ x, full, step, onStop, onCreate }) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(today);
  const [files, setFiles] = useState([]);
  const submit = async (event) => {
    event.preventDefault();
    if (await onCreate({ title: title.trim(), date, files })) {
      setTitle("");
      setDate(today());
      setFiles([]);
    }
  };
  return (
    <form className="adm-fields" onSubmit={submit}>
      <div className="adm-album-new">
        <label>
          {x.albumTitle}
          <input type="text" required maxLength={120} placeholder={x.albumTitleHint} disabled={Boolean(step)} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          {x.albumDate}
          <input type="date" required disabled={Boolean(step)} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      {step ? <Progress x={x} step={step} onStop={onStop} /> : (
        <>
          <div className="admin-actions adm-album-pick">
            <FilesButton x={x} primary={files.length === 0} label={files.length ? x.albumPickOther : x.albumPick} disabled={full} onFiles={setFiles} />
            {files.length > 0 && <span>{x.albumPicked.replace("{n}", files.length)}</span>}
          </div>
          <p className="adm-weight">{full ? x.albumFull : x.albumHint}</p>
          {files.length > 0 && <div className="admin-actions"><button type="submit" className="btn btn-primary">{x.albumCreate}</button></div>}
        </>
      )}
    </form>
  );
}

function EditAlbum({ x, lang, album, full, busy, step, onStop, onSave, onAdd, onRemovePhotos, onClose }) {
  const [title, setTitle] = useState(() => Object.fromEntries(LANGS.map((l) => [l, album.title?.[l] || ""])));
  const [date, setDate] = useState(album.date || "");
  const [picked, setPicked] = useState([]);
  const changed = date !== (album.date || "") || LANGS.some((l) => title[l].trim() !== (album.title?.[l] || ""));
  const cover = albumCover(album);
  const locked = busy || Boolean(step);
  const toggle = (key) => setPicked((v) => (v.includes(key) ? v.filter((k) => k !== key) : [...v, key]));
  return (
    <section className="adm-panel adm-fields">
      <div className="adm-album-head">
        <h4>{albumTitle(album, lang)}</h4>
        <button type="button" className="btn btn-ghost" disabled={locked} onClick={onClose}>{x.albumBack}</button>
      </div>
      <form
        className="adm-fields"
        onSubmit={(event) => {
          event.preventDefault();
          onSave({ title: Object.fromEntries(LANGS.map((l) => [l, title[l].trim()])), date });
        }}
      >
        {LANGS.map((l) => (
          <label key={l} className="adm-inline">
            <span>{l.toUpperCase()}</span>
            <input type="text" maxLength={120} aria-label={`${x.albumTitle} ${l.toUpperCase()}`} value={title[l]} onChange={(e) => setTitle((v) => ({ ...v, [l]: e.target.value }))} />
          </label>
        ))}
        <label className="adm-album-date">
          {x.albumDate}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {changed && <div className="admin-actions"><button type="submit" className="btn btn-primary" disabled={locked}>{x.save}</button></div>}
      </form>

      {step ? <Progress x={x} step={step} onStop={onStop} /> : (
        <div className="adm-album-tools">
          <FilesButton x={x} label={x.albumAdd} disabled={locked || full} onFiles={onAdd} />
          {picked.length === 1 && picked[0] !== cover && (
            <button type="button" className="btn btn-ghost" disabled={locked} onClick={async () => { await onSave({ cover: picked[0] }); setPicked([]); }}>
              <Star size={16} aria-hidden="true" />{x.albumCover}
            </button>
          )}
          {picked.length > 0 && (
            <button type="button" className="btn btn-danger" disabled={locked} onClick={async () => (await onRemovePhotos(picked)) && setPicked([])}>
              <Trash2 size={16} aria-hidden="true" />{x.albumDrop.replace("{n}", picked.length)}
            </button>
          )}
        </div>
      )}
      <p className="adm-weight">{full ? x.albumFull : x.albumSelect}</p>
      <ul className="adm-album-photos">
        {album.photos.map(([key], i) => (
          <li key={key}>
            <button type="button" aria-pressed={picked.includes(key)} aria-label={`${x.photo} ${i + 1}${key === cover ? `, ${x.albumIsCover}` : ""}`} disabled={locked} onClick={() => toggle(key)}>
              <img src={photoUrl(album, key, true)} alt="" loading="lazy" />
              {key === cover && <em>{x.albumIsCover}</em>}
              {picked.includes(key) && <span><Check size={20} aria-hidden="true" /></span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AlbumManager({ lang, overrides, onSave, storage, confirmRemove }) {
  const x = adminText(lang);
  const albums = getAlbums(overrides);
  const current = useRef(albums); // the list can change while photos are being uploaded
  current.current = albums;
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(null); // null | { target, done, all, stopping }
  const [error, setError] = useState("");
  const stop = useRef(false);
  const open = albums.find((album) => album.id === openId);
  const bytes = albums.reduce((sum, album) => sum + (album.bytes || 0), 0);
  const full = bytes >= MAX_ALBUMS_MB * MB;

  useEffect(() => {
    unsaved.current = Boolean(step);
    if (!step) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [step]);
  useEffect(() => () => {
    stop.current = true;
    unsaved.current = false;
  }, []);

  const store = async (items) => {
    setBusy(true);
    const ok = await onSave([{ lang: "all", content_key: ALBUMS_KEY, value_json: { items } }]);
    setBusy(false);
    return ok;
  };
  const change = (id, fields) => store(current.current.map((album) => (album.id === id ? { ...album, ...fields } : album)));

  // Two photos at a time, in the chosen order. What is uploaded before "Stop" stays.
  const uploadAll = async (id, files, target) => {
    stop.current = false;
    const stamp = Date.now().toString(36);
    const ready = new Array(files.length).fill(null);
    const fault = { unreadable: 0, failed: 0, full: false };
    let next = 0;
    let done = 0;
    let added = 0;
    setStep({ target, done: 0, all: files.length });
    const worker = async () => {
      while (next < files.length && !stop.current) {
        if (bytes + added >= MAX_ALBUMS_MB * MB) {
          fault.full = true;
          return;
        }
        const i = next;
        next += 1;
        let photo = null;
        try {
          photo = await prepareAlbumPhoto(files[i]);
        } catch (_err) {
          fault.unreadable += 1;
        }
        if (photo) {
          const key = `${stamp}${i.toString(36).padStart(3, "0")}.${photo.ext}`;
          const paths = photoFiles(id, key);
          if (await storage.put(paths, [photo.big, photo.thumb])) {
            const size = photo.big.size + photo.thumb.size;
            added += size;
            ready[i] = { photo: [key, photo.width, photo.height], size };
          } else fault.failed += 1;
        }
        done += 1;
        setStep((v) => v && { ...v, done });
      }
    };
    await Promise.all([worker(), worker()]);
    const list = ready.filter(Boolean);
    return { photos: list.map((item) => item.photo), bytes: list.reduce((sum, item) => sum + item.size, 0), fault };
  };
  const report = ({ unreadable, failed, full: noRoom }) => setError([
    unreadable && x.albumBad.replace("{n}", unreadable),
    failed && x.albumFailed.replace("{n}", failed),
    noRoom && x.albumFull,
  ].filter(Boolean).join(" "));
  const dropFiles = (id, photos) => storage.remove(photos.flatMap(([key]) => photoFiles(id, key)));

  const create = async ({ title, date, files }) => {
    setError("");
    const id = newAlbumId(title);
    const result = await uploadAll(id, files, "new");
    report(result.fault);
    let ok = false;
    if (result.photos.length) {
      const names = await titleInAllLanguages(title);
      ok = await store([{ id, title: names, date, base: storage.address(albumFolder(id)), cover: result.photos[0][0], bytes: result.bytes, photos: result.photos }, ...current.current]);
      if (!ok) await dropFiles(id, result.photos);
    }
    setStep(null);
    return ok;
  };

  const add = async (files) => {
    setError("");
    const result = await uploadAll(open.id, files, open.id);
    report(result.fault);
    const album = current.current.find((item) => item.id === open.id);
    if (result.photos.length && !(album && (await change(album.id, { photos: [...album.photos, ...result.photos], bytes: (album.bytes || 0) + result.bytes })))) {
      await dropFiles(open.id, result.photos);
    }
    setStep(null);
  };

  const removePhotos = async (album, keys) => {
    const all = keys.length === album.photos.length;
    if (!(await confirmRemove(all ? "deleteAlbum" : "deletePhotos", { title: albumTitle(album, lang), count: keys.length }))) return false;
    const gone = album.photos.filter(([key]) => keys.includes(key));
    const items = all
      ? current.current.filter((item) => item.id !== album.id)
      : current.current.map((item) => (item.id === album.id
        ? { ...item, photos: item.photos.filter(([key]) => !keys.includes(key)), bytes: Math.round(((item.bytes || 0) * (item.photos.length - gone.length)) / item.photos.length) }
        : item));
    if (!(await store(items))) return false;
    await dropFiles(album.id, gone);
    if (all) setOpenId(null);
    return true;
  };

  const message = error && <p className="form-error" role="alert">{error}</p>;
  if (open) {
    return (
      <div className="adm-stack">
        {message}
        <EditAlbum
          key={`${open.id}-${JSON.stringify(open.title)}-${open.date}`}
          x={x}
          lang={lang}
          album={open}
          full={full}
          busy={busy}
          step={step}
          onStop={() => { stop.current = true; setStep((v) => ({ ...v, stopping: true })); }}
          onSave={(fields) => change(open.id, fields)}
          onAdd={add}
          onRemovePhotos={(keys) => removePhotos(open, keys)}
          onClose={() => { setOpenId(null); setError(""); }}
        />
      </div>
    );
  }
  return (
    <div className="adm-stack">
      <section className="adm-panel">
        <h4>{x.albumNew}</h4>
        <NewAlbum x={x} full={full} step={step} onStop={() => { stop.current = true; setStep((v) => ({ ...v, stopping: true })); }} onCreate={create} />
        {message}
        {bytes > 0 && !step && <p className="adm-weight">{x.albumWeight.replace("{n}", Math.ceil(bytes / MB)).replace("{max}", MAX_ALBUMS_MB)}</p>}
      </section>
      {albums.length === 0 ? (
        <div className="adm-empty"><strong>{x.albumNone}</strong><p>{x.albumNoneHint}</p></div>
      ) : (
        <ul className="adm-posts">
          {albums.map((album) => (
            <li key={album.id}>
              <span className="adm-thumb">{album.photos.length > 0 && <img src={photoUrl(album, albumCover(album), true)} alt="" loading="lazy" />}</span>
              <div>
                <strong>{albumTitle(album, lang)}</strong>
                <small>{[showDate(album.date, lang), x.albumCount.replace("{n}", album.photos.length)].filter(Boolean).join(", ")}</small>
              </div>
              <div className="admin-actions">
                <a className="btn btn-ghost" href={albumPath(album.id)} target="_blank" rel="noreferrer">{x.albumOpen}<ArrowUpRight size={16} aria-hidden="true" /></a>
                <button type="button" className="btn btn-ghost" disabled={busy || Boolean(step)} onClick={() => { setOpenId(album.id); setError(""); }}><Pencil size={16} aria-hidden="true" />{x.edit}</button>
                <button type="button" className="icon-btn danger" title={x.remove} aria-label={`${x.remove}: ${albumTitle(album, lang)}`} disabled={busy || Boolean(step)} onClick={() => removePhotos(album, album.photos.map(([key]) => key))}><Trash2 size={17} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
