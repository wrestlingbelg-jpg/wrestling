import React, { useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { fetchVideoTitle, getVideos, isShort, parseYouTubeId, videoThumb, videoTitle, videoWatchUrl, VIDEOS_KEY } from "../../lib/siteVideos";
import { hasCyrillic, mtTranslate } from "../../lib/translate";
import { adminText, LANGS } from "./adminText";

async function titleInAllLanguages(text) {
  const source = hasCyrillic(text) ? "ru" : "Autodetect";
  const title = {};
  for (const lang of LANGS) {
    if (lang === source) {
      title[lang] = text;
      continue;
    }
    try {
      title[lang] = (await mtTranslate(text, lang, source)) || text;
    } catch (_err) {
      title[lang] = text; // can be corrected by hand in the list
    }
  }
  return title;
}

function VideoRow({ x, lang, video, index, length, busy, onMove, onRemove, onTitle, onShort }) {
  const [title, setTitle] = useState(video.title || {});
  const changed = LANGS.some((l) => (title[l] || "").trim() !== (video.title?.[l] || ""));
  return (
    <li className="adm-video">
      <img src={videoThumb(video.id)} alt="" loading="lazy" />
      <div className="adm-fields">
        {LANGS.map((l) => (
          <label key={l} className="adm-inline">
            <span>{l.toUpperCase()}</span>
            <input type="text" aria-label={`${x.videoTitle}, ${l.toUpperCase()}`} value={title[l] || ""} onChange={(e) => setTitle((v) => ({ ...v, [l]: e.target.value }))} />
          </label>
        ))}
        <label className="adm-check">
          <input type="checkbox" checked={Boolean(video.short)} disabled={busy} onChange={(e) => onShort(e.target.checked)} />
          {x.videoShort}
        </label>
        <div className="admin-actions">
          {changed && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onTitle(title)}>{x.save}</button>}
          <a className="btn btn-ghost" href={videoWatchUrl(video.id)} target="_blank" rel="noreferrer">{x.videoOpen}<ArrowUpRight size={16} aria-hidden="true" /></a>
          <button type="button" className="icon-btn" title={x.up} aria-label={`${x.up}: ${videoTitle(video, lang)}`} disabled={busy || index === 0} onClick={() => onMove(-1)}><ChevronUp size={17} /></button>
          <button type="button" className="icon-btn" title={x.down} aria-label={`${x.down}: ${videoTitle(video, lang)}`} disabled={busy || index === length - 1} onClick={() => onMove(1)}><ChevronDown size={17} /></button>
          <button type="button" className="icon-btn danger" title={x.remove} aria-label={`${x.remove}: ${videoTitle(video, lang)}`} disabled={busy} onClick={onRemove}><Trash2 size={16} /></button>
        </div>
      </div>
    </li>
  );
}

export default function VideoManager({ lang, overrides, onSave, confirmRemove }) {
  const x = adminText(lang);
  const videos = getVideos(overrides);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [found, setFound] = useState(null); // { id, title }
  const [busy, setBusy] = useState(false);

  const store = async (items) => {
    setBusy(true);
    const ok = await onSave([{ lang: "all", content_key: VIDEOS_KEY, value_json: { items } }]);
    setBusy(false);
    return ok;
  };

  const find = async (event) => {
    event.preventDefault();
    const id = parseYouTubeId(url);
    if (!id) return setError(x.videoBad);
    if (videos.some((video) => video.id === id)) return setError(x.videoTwice);
    setError("");
    setBusy(true);
    const [title, short] = await Promise.all([fetchVideoTitle(id), isShort(url, id)]);
    setBusy(false);
    return setFound({ id, title, short });
  };

  const publish = async (event) => {
    event.preventDefault();
    setBusy(true);
    const title = await titleInAllLanguages(found.title.trim());
    if (await store([{ id: found.id, title, short: found.short, added: new Date().toISOString() }, ...videos])) {
      setFound(null);
      setUrl("");
    }
  };

  const moveVideo = (index, step) => {
    const items = [...videos];
    items.splice(index + step, 0, items.splice(index, 1)[0]);
    store(items);
  };

  return (
    <div className="adm-stack">
      <section className="adm-panel">
        <h4>{x.videoAdd}</h4>
        {!found ? (
          <form className="adm-row-form" onSubmit={find}>
            <label>
              {x.videoUrl}
              <input type="text" inputMode="url" required placeholder="https://youtu.be/…" value={url} aria-invalid={Boolean(error)} onChange={(e) => { setUrl(e.target.value); setError(""); }} />
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? x.busy : x.videoFind}</button>
            {error && <p className="form-error" role="alert">{error}</p>}
          </form>
        ) : (
          <form className="adm-video" onSubmit={publish}>
            <img src={videoThumb(found.id)} alt="" />
            <div className="adm-fields">
              <label>
                {x.videoTitle}
                <input type="text" required autoFocus value={found.title} onChange={(e) => setFound((v) => ({ ...v, title: e.target.value }))} />
              </label>
              <label className="adm-check">
                <input type="checkbox" checked={found.short} onChange={(e) => setFound((v) => ({ ...v, short: e.target.checked }))} />
                {x.videoShort}
              </label>
              <div className="admin-actions">
                <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? x.busy : x.videoPublish}</button>
                <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setFound(null)}>{x.cancel}</button>
              </div>
            </div>
          </form>
        )}
      </section>

      {videos.length === 0 ? (
        <div className="adm-empty">
          <strong>{x.videoNone}</strong>
          <p>{x.videoNoneHint}</p>
        </div>
      ) : (
        <ul className="adm-videos">
          {videos.map((video, index) => (
            <VideoRow
              key={`${video.id}-${JSON.stringify(video.title)}`}
              x={x}
              lang={lang}
              video={video}
              index={index}
              length={videos.length}
              busy={busy}
              onMove={(step) => moveVideo(index, step)}
              onRemove={async () => (await confirmRemove(videoTitle(video, lang))) && store(videos.filter((v) => v.id !== video.id))}
              onShort={(short) => store(videos.map((v) => (v.id === video.id ? { ...v, short } : v)))}
              onTitle={(title) => store(videos.map((v) => (v.id === video.id ? { ...v, title: Object.fromEntries(LANGS.map((l) => [l, (title[l] || "").trim()])) } : v)))}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
