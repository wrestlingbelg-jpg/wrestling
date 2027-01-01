import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown, ChevronUp, Eye, EyeOff, GripVertical, Languages, Monitor, Plus, RotateCcw, Smartphone, Trash2,
} from "lucide-react";
import { PATHS } from "../lib/router";
import { mtTranslate } from "../lib/translate";
import { unsaved } from "../lib/unsaved";
import { DESIGN_IDS, designText } from "../designs/designs";
import { dayNames, formatDays } from "../designs/schedule";
import { levelNames, LEVELS } from "../lib/sponsors";
import { adminText, LANGS } from "./admin/adminText";
import { SitePhotoField } from "./admin/PhotoField";
import { HeroVideoField } from "./admin/HeroVideoField";
import { ownVideoPaths } from "../lib/siteVideos";
import { buildDraft, changedRows, GROUP_TYPES, previewOverrides, standardTexts } from "./admin/siteDraft";

// What can be changed on every page: [text key, label key, rows]
const PAGE_FIELDS = {
  home: {
    texts: [["heroTitle1", "heroTitle1"], ["heroTitle2", "heroTitle2"], ["heroSubtitle", "heroSubtitle", 3], ["ctaTitle", "ctaTitle"]],
    photos: [["hero", "hero"], ["homeClub", "homeClub"], ["homeDetail", "homeDetail"], ["cta", "cta"]],
  },
  news: { texts: [["newsTitle", "pageTitle"], ["newsDesc", "pageDesc", 2]], photos: [["headNews", "head"]] },
  video: { texts: [["videoTitle", "pageTitle"], ["videoDesc", "pageDesc", 2]], photos: [["headVideo", "head"]] },
  gallery: { texts: [["galleryTitle", "pageTitle"], ["galleryDesc", "pageDesc", 2]], photos: [["headGallery", "head"]] },
  schedule: { texts: [["scheduleTitle", "pageTitle"], ["bring", "bring", 3]], photos: [["headSchedule", "head"]] },
  club: { texts: [["clubTitle", "pageTitle"], ["clubDesc", "pageDesc", 2]], photos: [["headClub", "head"], ["clubTeam", "clubTeam"]] },
  sponsors: { texts: [["sponsorTitle", "pageTitle"], ["sponsorDesc", "pageDesc", 2]], photos: [["sponsorTeam", "head"], ["headSponsors", "samplePost"]] },
  booking: { texts: [["visitTitle", "pageTitle"], ["visitDesc", "pageDesc", 2]], photos: [["headBooking", "head"]] },
  trial: { texts: [["trialTitle", "pageTitle"], ["trialDesc", "pageDesc", 2]], photos: [["headTrial", "head"], ["login", "login"]] },
};
// Pages whose content has its own section in the admin panel.
const POINTERS = {
  news: ["cms", "newsHint", "newsLink"],
  video: ["videos", "videoHint", "videoLink"],
  gallery: ["albums", "galleryHint", "galleryLink"],
  sponsors: ["sponsors", "sponsorHint", "sponsorLink"],
};
const TABS = [...Object.keys(PAGE_FIELDS), "menu", "design"];

const move = (list, from, to) => {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
};
const without = (list, index) => list.filter((_, i) => i !== index);
const replaceAt = (list, index, value) => list.map((item, i) => (i === index ? value : item));

function OrderButtons({ x, index, length, onMove, onRemove }) {
  return (
    <div className="layout-btns">
      <button type="button" className="icon-btn" title={x.up} aria-label={x.up} disabled={index === 0} onClick={() => onMove(index, index - 1)}>
        <ChevronUp size={17} />
      </button>
      <button type="button" className="icon-btn" title={x.down} aria-label={x.down} disabled={index === length - 1} onClick={() => onMove(index, index + 1)}>
        <ChevronDown size={17} />
      </button>
      {onRemove && (
        <button type="button" className="icon-btn danger" title={x.remove} aria-label={x.remove} onClick={() => onRemove(index)}>
          <Trash2 size={16} />
        </button>
      )}
    </div>
  );
}

const TIME = /^(\d{1,2})[:.](\d{2})\s*[–—-]\s*(\d{1,2})[:.](\d{2})$/;
function TimeFields({ x, value, onChange }) {
  const match = value.trim().match(TIME);
  if (!match && value.trim()) {
    return (
      <label>
        {x.time}
        <input type="text" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    );
  }
  const from = match ? `${match[1].padStart(2, "0")}:${match[2]}` : "18:30";
  const to = match ? `${match[3].padStart(2, "0")}:${match[4]}` : "20:00";
  const set = (a, b) => a && b && onChange(`${a} – ${b}`);
  return (
    <div className="adm-two">
      <label>
        {x.from}
        <input type="time" value={from} onChange={(e) => set(e.target.value, to)} />
      </label>
      <label>
        {x.to}
        <input type="time" value={to} onChange={(e) => set(from, e.target.value)} />
      </label>
    </div>
  );
}

function GroupsEditor({ x, lang, textLang, groups, onChange }) {
  const names = dayNames(lang, "short");
  const setGroup = (index, patch) => onChange(replaceAt(groups, index, { ...groups[index], ...patch }));
  const setText = (index, field, value) =>
    setGroup(index, { [field]: { ...groups[index][field], [textLang]: value } });
  const toggleDay = (index, day) => {
    const days = replaceAt(groups[index].days || Array(7).fill(false), day, !groups[index].days?.[day]);
    setGroup(index, { days, daysText: Object.fromEntries(LANGS.map((l) => [l, formatDays(l, days)])) });
  };
  const empty = () => Object.fromEntries(LANGS.map((l) => [l, ""]));
  const add = () =>
    onChange([
      ...groups,
      { id: `group-${Date.now()}`, groupKey: "Beginners", category: "beginners", time: "18:30 – 20:00", days: null, daysText: empty(), label: empty(), level: empty(), desc: empty() },
    ]);
  return (
    <section className="adm-block">
      <h4>{x.groups}</h4>
      <p className="adm-hint">{x.groupsHint}</p>
      {groups.map((group, index) => (
        <details key={group.id} className="adm-item" open={groups.length === 1 || !group.label.nl || undefined}>
          <summary>
            <span>
              <strong>{group.label[textLang] || group.label.nl || x.addGroup}</strong>
              <small>{[group.daysText[lang], group.time].filter(Boolean).join(", ")}</small>
            </span>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <div className="adm-fields">
            <div role="group" aria-label={x.days} className="adm-field">
              <span className="adm-label">{x.days}</span>
              <div className="adm-days">
                {names.map((name, day) => (
                  <button key={name} type="button" aria-pressed={Boolean(group.days?.[day])} onClick={() => toggleDay(index, day)}>{name}</button>
                ))}
              </div>
            </div>
            <TimeFields x={x} value={group.time} onChange={(time) => setGroup(index, { time })} />
            <label>
              {x.groupName} ({textLang.toUpperCase()})
              <input type="text" value={group.label[textLang]} onChange={(e) => setText(index, "label", e.target.value)} />
            </label>
            <label>
              {x.level} ({textLang.toUpperCase()})
              <input type="text" value={group.level[textLang]} onChange={(e) => setText(index, "level", e.target.value)} />
            </label>
            <label>
              {x.groupDesc} ({textLang.toUpperCase()})
              <textarea rows={3} value={group.desc[textLang]} onChange={(e) => setText(index, "desc", e.target.value)} />
            </label>
            <label>
              {x.groupType}
              <select
                value={group.groupKey}
                onChange={(e) => setGroup(index, { groupKey: e.target.value, category: GROUP_TYPES.find((g) => g.key === e.target.value).category })}
              >
                {GROUP_TYPES.map((type) => <option key={type.key} value={type.key}>{type.key}</option>)}
              </select>
            </label>
            <OrderButtons x={x} index={index} length={groups.length} onMove={(a, b) => onChange(move(groups, a, b))} onRemove={groups.length > 1 ? (i) => onChange(without(groups, i)) : null} />
          </div>
        </details>
      ))}
      <button type="button" className="btn btn-ghost" onClick={add}><Plus size={17} aria-hidden="true" />{x.addGroup}</button>
    </section>
  );
}

function FeaturesEditor({ x, textLang, features, onChange }) {
  const set = (index, field, value) =>
    onChange(replaceAt(features, index, { ...features[index], [field]: { ...features[index][field], [textLang]: value } }));
  const empty = () => Object.fromEntries(LANGS.map((l) => [l, ""]));
  return (
    <section className="adm-block">
      <h4>{x.features}</h4>
      {features.map((feature, index) => (
        <details key={index} className="adm-item" open={!feature.title.nl || undefined}>
          <summary>
            <span><strong>{feature.title[textLang] || feature.title.nl || x.addFeature}</strong></span>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <div className="adm-fields">
            <label>
              {x.title}
              <input type="text" value={feature.title[textLang]} onChange={(e) => set(index, "title", e.target.value)} />
            </label>
            <label>
              {x.text}
              <textarea rows={3} value={feature.text[textLang]} onChange={(e) => set(index, "text", e.target.value)} />
            </label>
            <OrderButtons x={x} index={index} length={features.length} onMove={(a, b) => onChange(move(features, a, b))} onRemove={features.length > 1 ? (i) => onChange(without(features, i)) : null} />
          </div>
        </details>
      ))}
      <button type="button" className="btn btn-ghost" onClick={() => onChange([...features, { title: empty(), text: empty() }])}>
        <Plus size={17} aria-hidden="true" />{x.addFeature}
      </button>
    </section>
  );
}

function PacksEditor({ x, lang, textLang, packs, onChange }) {
  const names = levelNames(lang);
  const set = (level, patch) => onChange({ ...packs, [level]: { ...packs[level], ...patch } });
  return (
    <section className="adm-block">
      <h4>{x.packs}</h4>
      <p className="adm-hint">{x.packsHint}</p>
      {LEVELS.map((level) => {
        const pack = packs[level];
        return (
          <details key={level} className="adm-item">
            <summary>
              <span><strong>{names[level]}</strong><small>€ {[pack.from, pack.to].filter(Boolean).join(" – ")}</small></span>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <div className="adm-fields">
              <div className="adm-two">
                <label>{x.packFrom}<input type="number" min="1" step="50" value={pack.from} onChange={(e) => set(level, { from: e.target.value })} /></label>
                <label>{x.packTo}<input type="number" min="0" step="50" value={pack.to} onChange={(e) => set(level, { to: e.target.value })} /></label>
              </div>
              <label>
                {x.packItems} ({textLang.toUpperCase()})
                <textarea rows={8} value={pack.items[textLang]} onChange={(e) => set(level, { items: { ...pack.items, [textLang]: e.target.value } })} />
              </label>
            </div>
          </details>
        );
      })}
    </section>
  );
}

function MenuEditor({ x, layout, onChange }) {
  const { order, hidden } = layout;
  const [from, setFrom] = useState(null);
  const [over, setOver] = useState(null);
  const stop = () => {
    setFrom(null);
    setOver(null);
  };
  return (
    <section className="adm-block">
      <h4>{x.pages.menu}</h4>
      <p className="adm-hint">{x.menuHint}</p>
      <div className="layout-list">
        {order.map((id, index) => {
          const isHidden = hidden.includes(id);
          return (
            <div
              key={id}
              className={`layout-item ${isHidden ? "is-hidden" : ""} ${over === index && from !== null ? "is-over" : ""}`}
              draggable
              onDragStart={() => setFrom(index)}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(index);
              }}
              onDragEnd={stop}
              onDrop={(e) => {
                e.preventDefault();
                if (from !== null) onChange({ order: move(order, from, index), hidden });
                stop();
              }}
            >
              <GripVertical size={18} className="layout-grip" aria-hidden="true" />
              <span className="layout-name">{x.pages[id]}</span>
              <button
                type="button"
                className="btn btn-ghost adm-eye"
                aria-label={`${isHidden ? x.show : x.hide}: ${x.pages[id]}`}
                onClick={() => onChange({ order, hidden: isHidden ? hidden.filter((h) => h !== id) : [...hidden, id] })}
              >
                {isHidden ? <EyeOff size={17} /> : <Eye size={17} />}
                {isHidden ? x.show : x.hide}
              </button>
              <OrderButtons x={x} index={index} length={order.length} onMove={(a, b) => onChange({ order: move(order, a, b), hidden })} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DesignEditor({ x, lang, value, saved, onChange }) {
  const d = designText(lang);
  return (
    <section className="adm-block">
      <h4>{x.pages.design}</h4>
      <p className="adm-hint">{x.designHint}</p>
      <div className="adm-designs">
        {DESIGN_IDS.map((id) => (
          <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>
            <img src={`/designs/thumb-${id}.webp`} alt="" width="640" height="360" loading="lazy" />
            <strong>{d.names[id]}</strong>
            <span>{d.notes[id]}</span>
            {id === saved && <em>{x.designNow}</em>}
          </button>
        ))}
      </div>
    </section>
  );
}

// The real site in a frame, scaled to the free space.
const SCREENS = { desktop: 1440, phone: 390 };
function Preview({ x, overrides, lang, path, onPage }) {
  const frame = useRef(null);
  const box = useRef(null);
  const [screen, setScreen] = useState("desktop");
  const [size, setSize] = useState({ width: 0, height: 0 });
  const message = useRef(null);
  const [round, setRound] = useState(0); // a new number loads the frame again
  const [ready, setReady] = useState(false);
  const restart = () => { setReady(false); setRound((n) => n + 1); };
  // The site in the frame did not answer: try once more by itself.
  useEffect(() => {
    if (ready || round > 0) return undefined;
    const timer = window.setTimeout(restart, 8000);
    return () => window.clearTimeout(timer);
  }, [ready, round]);
  message.current = { type: "wg-draft", overrides, lang, path };

  const send = useCallback(() => {
    frame.current?.contentWindow?.postMessage(message.current, window.location.origin);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(send, 120);
    return () => window.clearTimeout(timer);
  }, [overrides, lang, path, send]);
  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "wg-ready") {
        setReady(true);
        send();
      }
      if (event.data?.type === "wg-page") onPage(event.data.page);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [send, onPage]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const width = SCREENS[screen];
  const scale = Math.min(1, size.width / width) || 1;
  return (
    <div className="adm-preview">
      <div className="adm-preview-bar">
        <strong>{x.preview}</strong>
        <button type="button" className="icon-btn" title={x.previewReload} aria-label={x.previewReload} onClick={restart}><RotateCcw size={17} /></button>
        <div className="adm-switch" role="group" aria-label={x.preview}>
          {[["desktop", Monitor], ["phone", Smartphone]].map(([id, Icon]) => (
            <button key={id} type="button" aria-pressed={screen === id} onClick={() => setScreen(id)}>
              <Icon size={17} aria-hidden="true" />{x[id]}
            </button>
          ))}
        </div>
      </div>
      <div className="adm-frame" ref={box}>
        {!ready && <p className="adm-frame-wait" role="status">{x.previewWait}</p>}
        <iframe
          key={round}
          ref={frame}
          title={x.preview}
          src="/?editor=1"
          style={{ opacity: ready ? 1 : 0, width, height: size.height / scale, transform: `scale(${scale})`, left: Math.max(0, (size.width - width * scale) / 2) }}
        />
      </div>
    </div>
  );
}

export default function SiteEditor({ lang, overrides, upload, uploadClip, removeClip, onSave, onNotice, goTo }) {
  const x = adminText(lang);
  const base = useMemo(() => buildDraft(overrides), [overrides]);
  const [draft, setDraft] = useState(base);
  const [tab, setTab] = useState("home");
  const [textLang, setTextLang] = useState(lang);
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const changes = useMemo(() => changedRows(base, draft), [base, draft]);
  const dirty = changes.length > 0;

  // New data from the server replaces the draft only when there is nothing to lose.
  const previousBase = useRef(base);
  useEffect(() => {
    if (previousBase.current === base) return;
    const hadChanges = changedRows(previousBase.current, draft).length > 0;
    previousBase.current = base;
    if (!hadChanges) setDraft(base);
  }, [base, draft]);

  useEffect(() => {
    unsaved.current = dirty;
    if (!dirty) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      unsaved.current = false;
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty]);

  const patch = (part) => setDraft((d) => ({ ...d, ...part }));
  const setText = (key, value) =>
    setDraft((d) => ({ ...d, texts: { ...d.texts, [textLang]: { ...d.texts[textLang], [key]: value } } }));
  const setPhoto = (slot, value) =>
    setDraft((d) => {
      const photos = { ...d.photos };
      if (value) photos[slot] = value;
      else delete photos[slot];
      return { ...d, photos };
    });

  const save = async () => {
    setSaving(true);
    const next = draft.heroVideo?.id;
    const before = base.heroVideo?.id;
    if (await onSave(changes)) dropClips(next, before);
    setSaving(false);
  };

  // Background clips that were uploaded here, or were on the site before, and are no longer used.
  const clips = useRef([]);
  const dropClips = (keep, before) => {
    const old = [...new Set([...clips.current, before])].filter((id) => id && id !== keep);
    clips.current = [];
    if (old.length) removeClip(old.flatMap(ownVideoPaths));
  };

  const fields = PAGE_FIELDS[tab];
  const others = LANGS.filter((l) => l !== textLang);

  const translatePage = async () => {
    setTranslating(true);
    const next = structuredClone(draft);
    const jobs = fields.texts.map(([key]) => [next.texts[textLang][key], (l, value) => (next.texts[l][key] = value)]);
    const rows = [];
    if (tab === "schedule") next.groups.forEach((g) => rows.push(g.label, g.level, g.desc));
    if (tab === "sponsors") LEVELS.forEach((level) => rows.push(next.packs[level].items));
    if (tab === "club") next.features.forEach((f) => rows.push(f.title, f.text));
    rows.forEach((row) => jobs.push([row[textLang], (l, value) => (row[l] = value)]));
    let failed = false;
    for (const [text, put] of jobs) {
      if (!String(text || "").trim()) continue;
      const isCaps = text === text.toUpperCase();
      for (const target of others) {
        try {
          // line by line, so that lists stay lists
          const lines = [];
          for (const line of text.split("\n")) lines.push(line.trim() ? await mtTranslate(line, target, textLang) : "");
          const value = lines.join("\n");
          put(target, isCaps ? value.toUpperCase() : value);
        } catch (_err) {
          failed = true;
        }
      }
    }
    // only the translated languages of this page are replaced: typing may have continued
    setDraft((d) => {
      const texts = { ...d.texts };
      others.forEach((l) => {
        texts[l] = { ...texts[l], ...Object.fromEntries(fields.texts.map(([key]) => [key, next.texts[l][key]])) };
      });
      const merge = (now, then) => (then ? { ...then, [textLang]: now[textLang] } : now);
      return {
        ...d,
        texts,
        packs: tab !== "sponsors" ? d.packs : Object.fromEntries(LEVELS.map((level) => [level, { ...d.packs[level], items: merge(d.packs[level].items, next.packs[level].items) }])),
        groups: tab !== "schedule" ? d.groups : d.groups.map((g) => {
          const done = next.groups.find((n) => n.id === g.id);
          return { ...g, label: merge(g.label, done?.label), level: merge(g.level, done?.level), desc: merge(g.desc, done?.desc) };
        }),
        features: tab !== "club" ? d.features : d.features.map((f, i) => ({ title: merge(f.title, next.features[i]?.title), text: merge(f.text, next.features[i]?.text) })),
      };
    });
    setTranslating(false);
    onNotice(failed ? x.translateError : x.translated, failed);
  };

  const resetTexts = () =>
    setDraft((d) => {
      const texts = { ...d.texts };
      LANGS.forEach((l) => {
        texts[l] = { ...texts[l], ...Object.fromEntries(fields.texts.map(([key]) => [key, standardTexts[l][key]])) };
      });
      return { ...d, texts };
    });

  const preview = useMemo(() => previewOverrides(overrides, draft), [overrides, draft]);
  // A link clicked inside the preview opens the fields of that page.
  const onPage = useCallback((page) => {
    setTab((current) => (PAGE_FIELDS[page] && PAGE_FIELDS[current] ? page : current));
  }, []);

  return (
    <div className={`adm-editor ${showPreview ? "is-preview" : ""}`}>
      <div className="adm-editor-side">
        <div className="adm-tabs" role="tablist" aria-label={x.nav.site}>
          {TABS.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{x.pages[id]}</button>
          ))}
        </div>

        <div className="adm-editor-body" key={tab}>
          {fields && (
            <>
              <section className="adm-block">
                <div className="adm-block-head">
                  <h4>{x.texts}</h4>
                  <div className="adm-switch" role="group" aria-label={x.textLang}>
                    {LANGS.map((l) => (
                      <button key={l} type="button" aria-pressed={textLang === l} onClick={() => setTextLang(l)}>{l.toUpperCase()}</button>
                    ))}
                  </div>
                </div>
                <div className="adm-fields">
                  {fields.texts.map(([key, label, rows]) => (
                    <label key={key}>
                      {x.f[label]}
                      {rows ? (
                        <textarea rows={rows} value={draft.texts[textLang][key]} onChange={(e) => setText(key, e.target.value)} />
                      ) : (
                        <input
                          type="text"
                          value={draft.texts[textLang][key]}
                          onChange={(e) => setText(key, e.target.value)}
                          onBlur={(e) => !e.target.value.trim() && setText(key, standardTexts[textLang][key])}
                        />
                      )}
                    </label>
                  ))}
                  {tab === "booking" && (
                    <label>
                      {x.phoneField}
                      <input type="tel" maxLength={40} value={draft.phone} onChange={(e) => patch({ phone: e.target.value })} />
                    </label>
                  )}
                </div>
              </section>
              {tab === "schedule" && <GroupsEditor x={x} lang={lang} textLang={textLang} groups={draft.groups} onChange={(groups) => patch({ groups })} />}
              {tab === "club" && <FeaturesEditor x={x} textLang={textLang} features={draft.features} onChange={(features) => patch({ features })} />}
              {tab === "sponsors" && <PacksEditor x={x} lang={lang} textLang={textLang} packs={draft.packs} onChange={(packs) => patch({ packs })} />}
              <div className="adm-text-tools">
                <button type="button" className="btn btn-ghost" disabled={translating} onClick={translatePage}>
                  <Languages size={17} aria-hidden="true" />
                  {translating ? x.translating : x.translate.replace("{langs}", others.map((l) => l.toUpperCase()).join(", "))}
                </button>
                <button type="button" className="btn btn-ghost" disabled={translating} onClick={resetTexts}>
                  <RotateCcw size={16} aria-hidden="true" />{x.resetTexts}
                </button>
              </div>
              {POINTERS[tab] && (
                <div className="adm-pointer">
                  <p>{x[POINTERS[tab][1]]}</p>
                  <button type="button" className="btn btn-ghost" onClick={() => goTo(POINTERS[tab][0])}>{x[POINTERS[tab][2]]}</button>
                </div>
              )}
              {tab === "home" && (
                <HeroVideoField
                  x={x}
                  value={draft.heroVideo}
                  canChooseLook={draft.design === "poster"}
                  uploadClip={uploadClip}
                  onUploaded={(id) => clips.current.push(id)}
                  onChange={(heroVideo) => patch({ heroVideo })}
                />
              )}
              <section className="adm-block">
                <h4>{x.photos}</h4>
                <p className="adm-hint">{x.focus}</p>
                {fields.photos.map(([slot, label]) => (
                  <SitePhotoField key={slot} x={x} label={x.ph[label]} slot={slot} value={draft.photos[slot]} upload={upload} onChange={(value) => setPhoto(slot, value)} />
                ))}
              </section>
            </>
          )}
          {tab === "menu" && <MenuEditor x={x} layout={draft.layout} onChange={(layout) => patch({ layout })} />}
          {tab === "design" && <DesignEditor x={x} lang={lang} value={draft.design} saved={base.design} onChange={(design) => patch({ design })} />}
        </div>

        <div className={`adm-save ${dirty ? "is-dirty" : ""}`}>
          <span role="status">{dirty ? x.dirty : x.clean}</span>
          {dirty && <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => { setDraft(base); dropClips(base.heroVideo?.id); }}>{x.undo}</button>}
          <button type="button" className="btn btn-primary" disabled={!dirty || saving || translating} onClick={save}>{saving ? x.busy : x.save}</button>
          <button type="button" className="btn btn-ghost adm-preview-toggle" onClick={() => setShowPreview((v) => !v)}>
            <Eye size={17} aria-hidden="true" />{showPreview ? x.hidePreview : x.showPreview}
          </button>
        </div>
      </div>
      <Preview x={x} overrides={preview} lang={fields ? textLang : lang} path={PATHS[tab] || PATHS.home} onPage={onPage} />
    </div>
  );
}
