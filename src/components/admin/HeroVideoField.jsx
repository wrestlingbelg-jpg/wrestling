import React, { useEffect, useRef, useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { HERO_CLIP, MAX_DIM, newHeroVideoId } from "../../lib/heroVideo";
import { makeLight, readClip } from "../../lib/ownVideo";
import { ownVideoPaths } from "../../lib/siteVideos";

const FAULTS = { format: "ownFormat", long: "heroLong", big: "heroBig", browser: "ownBrowser", convert: "ownConvert" };

// The moving background of the home page: choose a clip, look at it in the preview, switch it on or off.
// Nothing changes on the site before the admin saves the page.
export function HeroVideoField({ x, value, canChooseLook, uploadClip, onUploaded, onChange }) {
  const input = useRef(null);
  const stopper = useRef(null);
  const [step, setStep] = useState(null); // null | { name: "read" | "light" | "upload", percent }
  const [error, setError] = useState("");
  useEffect(() => () => stopper.current?.abort(), []);

  const pick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const stop = new AbortController();
    stopper.current = stop;
    setError("");
    setStep({ name: "read" });
    let clip = null;
    try {
      clip = await readClip(file, HERO_CLIP);
      if (stop.signal.aborted) return;
      let blob = file;
      if (clip.convert) {
        setStep({ name: "light", percent: 0 });
        blob = await makeLight(clip, (part) => {
          const percent = Math.round(part * 100);
          if (!stop.signal.aborted) setStep((v) => (v?.percent === percent ? v : { name: "light", percent }));
        }, stop.signal, HERO_CLIP);
      }
      if (stop.signal.aborted) return;
      setStep({ name: "upload" });
      const id = newHeroVideoId();
      const links = await uploadClip(ownVideoPaths(id), [blob, clip.poster]).catch(() => null);
      if (links) onUploaded(id);
      if (stop.signal.aborted) return;
      if (links) onChange({ look: "dark", dim: 0, ...value, id, file: links[0], cover: links[1], bytes: blob.size, on: true });
      else setError(x.ownFail);
    } catch (fault) {
      if (stop.signal.aborted) return;
      setError(x[FAULTS[fault.code]] || x.ownFail);
    } finally {
      if (clip) URL.revokeObjectURL(clip.url);
    }
    setStep(null);
  };
  const cancel = () => {
    stopper.current?.abort();
    setStep(null);
  };

  return (
    <section className="adm-block adm-hero-video">
      <h4>{x.heroVideo}</h4>
      <p className="adm-hint">{x.heroVideoHint}</p>
      {value && (
        <>
          <video src={value.file} poster={value.cover} controls muted playsInline preload="none" />
          <label className="adm-check">
            <input type="checkbox" checked={value.on} onChange={(e) => onChange({ ...value, on: e.target.checked })} />
            {x.heroVideoOn}
          </label>
          <div className="adm-dim">
            <label htmlFor="hero-dim">{x.heroDim}<output>{value.dim}%</output></label>
            <input
              id="hero-dim"
              type="range"
              min="0"
              max={MAX_DIM}
              step="5"
              value={value.dim}
              style={{ "--part": `${(value.dim / MAX_DIM) * 100}%` }}
              onChange={(e) => onChange({ ...value, dim: Number(e.target.value) })}
            />
            <div aria-hidden="true"><span>{x.heroLighter}</span><span>{x.heroDarker}</span></div>
          </div>
          {canChooseLook && (
            <label>
              {x.heroLook}
              <select value={value.look} onChange={(e) => onChange({ ...value, look: e.target.value })}>
                <option value="dark">{x.heroLookDark}</option>
                <option value="band">{x.heroLookBand}</option>
              </select>
            </label>
          )}
        </>
      )}
      {step ? (
        <div className="adm-progress" role="status">
          <strong>{step.name === "read" ? x.ownRead : step.name === "light" ? x.ownLight.replace("{n}", step.percent) : x.ownUpload}</strong>
          <progress aria-hidden="true" {...(step.name === "light" ? { value: step.percent, max: 100 } : {})} />
          <p>{step.name === "light" ? x.ownLightHint : x.ownUploadHint}</p>
          {step.name === "light" && <button type="button" className="btn btn-ghost" onClick={cancel}>{x.cancel}</button>}
        </div>
      ) : (
        <div className="adm-photo-actions">
          <button type="button" className="btn btn-ghost" onClick={() => input.current.click()}>
            <Upload size={17} aria-hidden="true" />{value ? x.replace : x.ownPick}
          </button>
          {value && (
            <button type="button" className="btn btn-ghost" onClick={() => onChange(null)}>
              <Trash2 size={16} aria-hidden="true" />{x.remove}
            </button>
          )}
        </div>
      )}
      <input ref={input} type="file" accept="video/*" hidden onChange={pick} />
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}
