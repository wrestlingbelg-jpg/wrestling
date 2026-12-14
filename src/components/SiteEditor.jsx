import React, { useState } from "react";
import { ChevronUp, ChevronDown, Eye, EyeOff, GripVertical, Plus, Trash2 } from "lucide-react";

const L = {
  nl: {
    layoutTitle: "Volgorde van de secties",
    layoutHint: "Sleep de secties of gebruik de pijlen. Met het oog verberg je een sectie op de website. De hero bovenaan blijft altijd staan.",
    save: "Volgorde opslaan",
    reset: "Standaardvolgorde herstellen",
    hidden: "Verborgen",
    sections: { schedule: "Rooster", news: "Nieuws & toernooien", club: "Club", booking: "Proefles & locatie" },
    groups: "Groepen",
    addGroup: "Groep toevoegen",
    groupName: "Naam van de groep",
    days: "Dagen",
    time: "Tijd",
    level: "Label (niveau)",
    desc: "Beschrijving",
    category: "Filter-categorie",
    features: "Voordelen van de club",
    addFeature: "Voordeel toevoegen",
    featTitle: "Titel",
    featText: "Tekst",
    remove: "Verwijderen uit lijst",
    up: "Omhoog",
    down: "Omlaag",
    draftNote: "Wijzigingen worden pas zichtbaar na ‘Opslaan’.",
  },
  en: {
    layoutTitle: "Section order",
    layoutHint: "Drag the sections or use the arrows. The eye hides a section on the website. The hero at the top always stays.",
    save: "Save order",
    reset: "Restore default order",
    hidden: "Hidden",
    sections: { schedule: "Schedule", news: "News & tournaments", club: "Club", booking: "Trial & location" },
    groups: "Groups",
    addGroup: "Add group",
    groupName: "Group name",
    days: "Days",
    time: "Time",
    level: "Label (level)",
    desc: "Description",
    category: "Filter category",
    features: "Club highlights",
    addFeature: "Add highlight",
    featTitle: "Title",
    featText: "Text",
    remove: "Remove from list",
    up: "Move up",
    down: "Move down",
    draftNote: "Changes become visible only after “Save”.",
  },
  ru: {
    layoutTitle: "Порядок секций сайта",
    layoutHint: "Перетаскивайте секции или используйте стрелки. Глаз скрывает секцию на сайте. Верхний блок (hero) всегда остаётся на месте.",
    save: "Сохранить порядок",
    reset: "Вернуть порядок по умолчанию",
    hidden: "Скрыта",
    sections: { schedule: "Расписание", news: "Новости и турниры", club: "О клубе", booking: "Пробная и адрес" },
    groups: "Группы",
    addGroup: "Добавить группу",
    groupName: "Название группы",
    days: "Дни",
    time: "Время",
    level: "Метка (уровень)",
    desc: "Описание",
    category: "Категория фильтра",
    features: "Преимущества клуба",
    addFeature: "Добавить преимущество",
    featTitle: "Заголовок",
    featText: "Текст",
    remove: "Убрать из списка",
    up: "Выше",
    down: "Ниже",
    draftNote: "Изменения появятся на сайте только после «Сохранить».",
  },
};

export const siteEditorText = (lang) => L[lang] || L.nl;

const move = (arr, from, to) => {
  if (to < 0 || to >= arr.length || from === to) return arr;
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

export function LayoutEditor({ lang, value, onChange, onSave, onReset, dirty }) {
  const tx = siteEditorText(lang);
  const [dragFrom, setDragFrom] = useState(null);
  const [dragOver, setDragOver] = useState(null);
  const { order, hidden } = value;

  const toggleHidden = (id) =>
    onChange({ order, hidden: hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id] });

  return (
    <div className="form-panel">
      <h4 className="font-display" style={{ fontSize: 20, margin: "0 0 6px" }}>{tx.layoutTitle}</h4>
      <p style={{ color: "var(--muted)", fontSize: 13, margin: "0 0 14px" }}>{tx.layoutHint}</p>

      <div className="layout-list">
        <div className="layout-fixed">Hero</div>
        {order.map((id, index) => {
          const isHidden = hidden.includes(id);
          return (
            <div
              key={id}
              className={`layout-item${isHidden ? " is-hidden" : ""}${dragOver === index && dragFrom !== null ? " is-over" : ""}`}
              draggable
              onDragStart={() => setDragFrom(index)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(index);
              }}
              onDragEnd={() => {
                setDragFrom(null);
                setDragOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom !== null) onChange({ order: move(order, dragFrom, index), hidden });
                setDragFrom(null);
                setDragOver(null);
              }}
            >
              <GripVertical size={18} className="layout-grip" aria-hidden="true" />
              <span className="layout-name">{tx.sections[id] || id}</span>
              {isHidden && <span className="layout-badge">{tx.hidden}</span>}
              <div className="layout-btns">
                <button type="button" className="icon-btn" title={tx.up} aria-label={tx.up} disabled={index === 0} onClick={() => onChange({ order: move(order, index, index - 1), hidden })}>
                  <ChevronUp size={16} />
                </button>
                <button type="button" className="icon-btn" title={tx.down} aria-label={tx.down} disabled={index === order.length - 1} onClick={() => onChange({ order: move(order, index, index + 1), hidden })}>
                  <ChevronDown size={16} />
                </button>
                <button type="button" className="icon-btn" aria-pressed={isHidden} onClick={() => toggleHidden(id)}>
                  {isHidden ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
        <button type="button" className="btn btn-primary" onClick={onSave} disabled={!dirty}>
          {tx.save}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onReset}>
          {tx.reset}
        </button>
      </div>
    </div>
  );
}

const CATEGORIES = [
  { key: "Beginners", category: "beginners", id: "beginners" },
  { key: "Kinderen", category: "kinderen", id: "kinderen" },
  { key: "Volwassenen", category: "volwassenen", id: "volwassenen" },
];

function ListButtons({ tx, index, length, onMove, onRemove }) {
  return (
    <div className="layout-btns">
      <button type="button" className="icon-btn" title={tx.up} aria-label={tx.up} disabled={index === 0} onClick={() => onMove(index, index - 1)}>
        <ChevronUp size={16} />
      </button>
      <button type="button" className="icon-btn" title={tx.down} aria-label={tx.down} disabled={index === length - 1} onClick={() => onMove(index, index + 1)}>
        <ChevronDown size={16} />
      </button>
      <button type="button" className="icon-btn danger" title={tx.remove} aria-label={tx.remove} onClick={() => onRemove(index)}>
        <Trash2 size={16} />
      </button>
    </div>
  );
}

export function ScheduleItemsEditor({ lang, items, onChange }) {
  const tx = siteEditorText(lang);
  const setField = (i, field, v) => onChange(items.map((it, idx) => (idx === i ? { ...it, [field]: v } : it)));
  const setCategory = (i, key) => {
    const c = CATEGORIES.find((x) => x.key === key) || CATEGORIES[0];
    onChange(items.map((it, idx) => (idx === i ? { ...it, groupKey: c.key, category: c.category } : it)));
  };
  const add = () =>
    onChange([
      ...items,
      { id: `group-${Date.now()}`, groupKey: "Beginners", groupLabel: "", category: "beginners", days: "", time: "", level: "", desc: "" },
    ]);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <strong style={{ fontSize: 14 }}>{tx.groups}</strong>
      {items.map((it, i) => (
        <div key={it.id || i} className="editor-card">
          <div className="editor-card-head">
            <span className="editor-card-title">{it.groupLabel || `${tx.groups} ${i + 1}`}</span>
            <ListButtons
              tx={tx}
              index={i}
              length={items.length}
              onMove={(a, b) => onChange(move(items, a, b))}
              onRemove={(idx) => onChange(items.filter((_, n) => n !== idx))}
            />
          </div>
          <div className="editor-grid">
            <label>
              {tx.groupName}
              <input type="text" value={it.groupLabel || ""} onChange={(e) => setField(i, "groupLabel", e.target.value)} />
            </label>
            <label>
              {tx.category}
              <select value={it.groupKey || "Beginners"} onChange={(e) => setCategory(i, e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>{c.key}</option>
                ))}
              </select>
            </label>
            <label>
              {tx.days}
              <input type="text" value={it.days || ""} onChange={(e) => setField(i, "days", e.target.value)} />
            </label>
            <label>
              {tx.time}
              <input type="text" value={it.time || ""} onChange={(e) => setField(i, "time", e.target.value)} />
            </label>
          </div>
          <label>
            {tx.level}
            <input type="text" value={it.level || ""} onChange={(e) => setField(i, "level", e.target.value)} />
          </label>
          <label>
            {tx.desc}
            <textarea rows={3} value={it.desc || ""} onChange={(e) => setField(i, "desc", e.target.value)} />
          </label>
        </div>
      ))}
      <button type="button" className="btn btn-ghost" onClick={add} style={{ justifySelf: "start" }}>
        <Plus size={16} /> {tx.addGroup}
      </button>
    </div>
  );
}

export function FeaturesEditor({ lang, items, onChange }) {
  const tx = siteEditorText(lang);
  const setField = (i, field, v) => onChange(items.map((it, idx) => (idx === i ? { ...it, [field]: v } : it)));
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <strong style={{ fontSize: 14 }}>{tx.features}</strong>
      {items.map((it, i) => (
        <div key={i} className="editor-card">
          <div className="editor-card-head">
            <span className="editor-card-title">{it.title || `#${i + 1}`}</span>
            <ListButtons
              tx={tx}
              index={i}
              length={items.length}
              onMove={(a, b) => onChange(move(items, a, b))}
              onRemove={(idx) => onChange(items.filter((_, n) => n !== idx))}
            />
          </div>
          <label>
            {tx.featTitle}
            <input type="text" value={it.title || ""} onChange={(e) => setField(i, "title", e.target.value)} />
          </label>
          <label>
            {tx.featText}
            <textarea rows={2} value={it.text ?? it.desc ?? ""} onChange={(e) => setField(i, "text", e.target.value)} />
          </label>
        </div>
      ))}
      <button type="button" className="btn btn-ghost" onClick={() => onChange([...items, { title: "", text: "" }])} style={{ justifySelf: "start" }}>
        <Plus size={16} /> {tx.addFeature}
      </button>
    </div>
  );
}
