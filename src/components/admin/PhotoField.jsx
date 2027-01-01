import React, { useEffect, useRef, useState } from "react";
import { ImagePlus, RotateCcw, Trash2 } from "lucide-react";
import { PHOTO_SLOTS } from "../../lib/sitePhotos";
import { MAX_POST_PHOTOS } from "../../lib/postPhotos";

export function PickButton({ x, label, upload, onUrl, primary }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    const url = await upload(file);
    setBusy(false);
    if (url) onUrl(url);
  };
  return (
    <>
      <button type="button" className={`btn ${primary ? "btn-primary" : "btn-ghost"}`} disabled={busy} onClick={() => input.current.click()}>
        <ImagePlus size={17} aria-hidden="true" />
        {busy ? x.uploading : label}
      </button>
      <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
    </>
  );
}

// A photo of the site: replace it, choose the point that stays in view, or go back to the standard one.
export function SitePhotoField({ x, label, slot, value, upload, onChange }) {
  const src = value?.url || PHOTO_SLOTS[slot].src;
  const point = value?.x !== undefined ? value : null;
  const clamp = (n) => Math.min(100, Math.max(0, Math.round(n)));
  const setPoint = (px, py) => onChange({ ...value, x: clamp(px), y: clamp(py) });
  const onKey = (event) => {
    const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[event.key];
    if (!step) return;
    event.preventDefault();
    setPoint((point?.x ?? 50) + step[0], (point?.y ?? 50) + step[1]);
  };
  return (
    <div className="adm-photo">
      <strong>{label}</strong>
      <button
        type="button"
        className="adm-photo-view"
        title={x.focus}
        aria-label={`${label}. ${x.focus}`}
        onKeyDown={onKey}
        onClick={(event) => {
          if (event.detail === 0) return; // keyboard: the arrows move the point
          const box = event.currentTarget.getBoundingClientRect();
          setPoint(((event.clientX - box.left) / box.width) * 100, ((event.clientY - box.top) / box.height) * 100);
        }}
      >
        <img src={src} alt="" />
        {point && <span className="adm-photo-point" style={{ left: `${point.x}%`, top: `${point.y}%` }} />}
      </button>
      <div className="adm-photo-actions">
        <PickButton x={x} label={x.replace} upload={upload} onUrl={(url) => onChange({ url })} />
        {value && (
          <button type="button" className="btn btn-ghost" onClick={() => onChange(null)}>
            <RotateCcw size={16} aria-hidden="true" />
            {x.standard}
          </button>
        )}
      </div>
    </div>
  );
}

// The photos of a news post. The first one is the cover; with more of them they take turns on the site.
export function PostPhotosField({ x, photos, upload, onChange, onBusy }) {
  const input = useRef(null);
  const here = useRef(true);
  const [left, setLeft] = useState(0);
  const [skipped, setSkipped] = useState(0);
  useEffect(() => {
    here.current = true;
    return () => { here.current = false; }; // the form was closed: later photos must not land in another post
  }, []);
  const pick = async (event) => {
    const files = [...event.target.files];
    event.target.value = "";
    const chosen = files.slice(0, MAX_POST_PHOTOS - photos.length);
    setSkipped(files.length - chosen.length);
    if (!chosen.length) return;
    onBusy(true);
    for (const [i, file] of chosen.entries()) {
      setLeft(chosen.length - i);
      const url = await upload(file).catch(() => null);
      if (!here.current) return;
      if (url) onChange((list) => [...list, url]);
    }
    setLeft(0);
    onBusy(false);
  };
  const full = photos.length >= MAX_POST_PHOTOS;
  return (
    <div className="adm-photo">
      <strong>{x.postPhotos}</strong>
      <p className="adm-hint">{x.postPhotosHint}</p>
      {photos.length > 0 && (
        <ul className="adm-post-photos">
          {photos.map((url, i) => (
            <li key={url}>
              <img src={url} alt="" />
              {i === 0 ? (
                <span>{x.cover}</span>
              ) : (
                <button type="button" onClick={() => onChange((list) => [url, ...list.filter((u) => u !== url)])}>{x.makeCover}</button>
              )}
              <button type="button" className="adm-post-photo-x" title={x.removePhoto} aria-label={`${x.removePhoto} ${i + 1}`} onClick={() => onChange((list) => list.filter((u) => u !== url))}>
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="adm-photo-actions">
        <button type="button" className="btn btn-ghost" disabled={left > 0 || full} onClick={() => input.current.click()}>
          <ImagePlus size={17} aria-hidden="true" />
          {left > 0 ? `${x.uploading} ${left}` : x.addPhotos}
        </button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={pick} />
      </div>
      {(full || skipped > 0) && <p className="adm-hint" role="status">{x.postPhotosMax}</p>}
    </div>
  );
}
