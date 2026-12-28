import React, { useRef, useState } from "react";
import { ImagePlus, RotateCcw, Trash2 } from "lucide-react";
import { PHOTO_SLOTS } from "../../lib/sitePhotos";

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

export function PostPhotoField({ x, value, upload, onChange }) {
  return (
    <div className="adm-photo">
      <strong>{x.photo}</strong>
      {value && <span className="adm-photo-view is-static"><img src={value} alt="" /></span>}
      <div className="adm-photo-actions">
        <PickButton x={x} label={value ? x.replace : x.upload} upload={upload} onUrl={onChange} />
        {value && (
          <button type="button" className="btn btn-ghost" onClick={() => onChange("")}>
            <Trash2 size={16} aria-hidden="true" />
            {x.removePhoto}
          </button>
        )}
      </div>
    </div>
  );
}
