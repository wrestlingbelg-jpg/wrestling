import React from "react";
import { DESIGN_IDS, designText } from "./designs";

export default function DesignPicker({ lang, active, onUse }) {
  const x = designText(lang);
  return (
    <div className="form-panel">
      <h4 className="font-display" style={{ fontSize: 20, margin: "0 0 6px" }}>{x.title}</h4>
      <p style={{ color: "var(--muted)", fontSize: 14, margin: "0 0 14px" }}>{x.hint}</p>
      <div className="design-grid">
        {DESIGN_IDS.map((id) => (
          <div key={id} className={`design-card ${id === active ? "is-active" : ""}`}>
            <img src={`/designs/thumb-${id}.webp`} alt="" loading="lazy" width="480" height="270" />
            <div>
              <strong>{x.names[id]}</strong>
              <p>{x.notes[id]}</p>
            </div>
            <div className="design-card-actions">
              {id === active && <span className="design-card-now">{x.active}</span>}
              <a className="btn btn-ghost" href={`/?design=${id}`} target="_blank" rel="noreferrer">{x.see}</a>
              {id !== active && (
                <button type="button" className="btn btn-primary" onClick={() => onUse(id)}>{x.use}</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
