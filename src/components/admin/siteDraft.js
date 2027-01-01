// The site editor works on one draft of the whole site. This file turns the rows of
// site_content_overrides into that draft and back.
import { TRANSLATIONS } from "../../translations";
import { applyContentOverrides, getLayout, PAGE_TEXTS } from "../../lib/siteCms";
import { getPhotoSettings, PHOTOS_KEY } from "../../lib/sitePhotos";
import { DESIGN_KEY, designText, getSavedDesign } from "../../designs/designs";
import { getHeroVideo, HERO_VIDEO_KEY } from "../../lib/heroVideo";
import { CONTACT_KEY, getPhone } from "../../lib/contact";
import { getSponsorPacks, LEVELS, PACKS_KEY } from "../../lib/sponsors";
import { parseDays } from "../../designs/schedule";
import { LANGS } from "./adminText";

export const GROUP_TYPES = [
  { key: "Beginners", category: "beginners" },
  { key: "Kinderen", category: "kinderen" },
  { key: "Volwassenen", category: "volwassenen" },
];

const perLang = (fn) => Object.fromEntries(LANGS.map((lang) => [lang, fn(lang)]));

function textsOf(pack, lang) {
  const texts = {
    heroTitle1: pack.hero.titleLine1,
    heroTitle2: pack.hero.titleLine2,
    heroSubtitle: pack.hero.subtitle,
    scheduleTitle: pack.scheduleSection.title,
    bring: pack.panel.subtitle,
    clubTitle: pack.clubSection.title,
    clubDesc: pack.clubSection.desc,
  };
  Object.entries(PAGE_TEXTS).forEach(([key, [section, field]]) => {
    texts[key] = section ? pack[section][field] : pack[field] || designText(lang)[field];
  });
  return texts;
}

export const standardTexts = perLang((lang) => textsOf(TRANSLATIONS[lang], lang));

export function buildDraft(overrides) {
  const packs = perLang((lang) => applyContentOverrides(TRANSLATIONS[lang], overrides, lang));
  const lists = perLang((lang) => packs[lang].scheduleSection.items);
  const count = Math.max(...LANGS.map((lang) => lists[lang].length));
  const groups = Array.from({ length: count }, (_, index) => {
    const main = lists.nl[index] || lists.en[index] || lists.ru[index];
    const text = (field) => perLang((lang) => (lists[lang][index] || main)[field] || "");
    return {
      id: main.id || `group-${index}`,
      groupKey: main.groupKey,
      category: main.category,
      time: main.time || "",
      days: parseDays(main.days),
      daysText: text("days"),
      label: text("groupLabel"),
      level: text("level"),
      desc: text("desc"),
    };
  });
  const featureLists = perLang((lang) => packs[lang].clubSection.features);
  const features = Array.from({ length: Math.max(...LANGS.map((lang) => featureLists[lang].length)) }, (_, index) => ({
    title: perLang((lang) => featureLists[lang][index]?.title || ""),
    text: perLang((lang) => featureLists[lang][index]?.text ?? featureLists[lang][index]?.desc ?? ""),
  }));
  return {
    texts: perLang((lang) => textsOf(packs[lang], lang)),
    groups,
    features,
    packs: Object.fromEntries(
      Object.entries(getSponsorPacks(overrides)).map(([level, pack]) => [
        level,
        { from: String(pack.from), to: String(pack.to ?? ""), items: perLang((lang) => pack.items[lang].join("\n")) },
      ])
    ),
    photos: getPhotoSettings(overrides),
    heroVideo: getHeroVideo(overrides),
    layout: getLayout(overrides),
    design: getSavedDesign(overrides),
    phone: getPhone(overrides),
  };
}

const euros = (value) => Math.max(0, Math.round(Number(value) || 0)) || null;
const packRow = (pack) => ({
  from: euros(pack.from),
  to: euros(pack.to),
  items: perLang((lang) => pack.items[lang].split("\n").map(trim).filter(Boolean)),
});

const trim = (value) => String(value ?? "").trim();

// The draft as rows: [{ lang, content_key, value_json }]
export function draftRows(draft) {
  const rows = [
    { lang: "all", content_key: PHOTOS_KEY, value_json: draft.photos },
    { lang: "all", content_key: HERO_VIDEO_KEY, value_json: draft.heroVideo || {} },
    { lang: "all", content_key: "layout", value_json: draft.layout },
    { lang: "all", content_key: DESIGN_KEY, value_json: { id: draft.design } },
    { lang: "all", content_key: CONTACT_KEY, value_json: { phone: trim(draft.phone) } },
    { lang: "all", content_key: PACKS_KEY, value_json: Object.fromEntries(LEVELS.map((level) => [level, packRow(draft.packs[level])])) },
  ];
  LANGS.forEach((lang) => {
    // a title that was cleared becomes the standard one again
    const t = Object.fromEntries(
      Object.entries(draft.texts[lang]).map(([key, text]) => [key, /title/i.test(key) && !trim(text) ? standardTexts[lang][key] : text])
    );
    const add = (content_key, value_json) => rows.push({ lang, content_key, value_json });
    add("hero", { titleLine1: trim(t.heroTitle1), titleLine2: trim(t.heroTitle2), subtitle: trim(t.heroSubtitle) });
    add("group_enrollment", { subtitle: trim(t.bring) });
    add("schedule", {
      title: trim(t.scheduleTitle),
      items: draft.groups.map((group) => ({
        id: group.id,
        groupKey: group.groupKey,
        category: group.category,
        groupLabel: trim(group.label[lang]) || trim(group.label.nl) || group.groupKey,
        days: trim(group.daysText[lang]),
        time: trim(group.time),
        level: trim(group.level[lang]),
        desc: trim(group.desc[lang]),
      })),
    });
    add("club", {
      title: trim(t.clubTitle),
      desc: trim(t.clubDesc),
      features: draft.features
        .map((feature) => ({ title: trim(feature.title[lang]), text: trim(feature.text[lang]) }))
        .filter((feature) => feature.title || feature.text),
    });
    add("pages", Object.fromEntries(Object.keys(PAGE_TEXTS).map((key) => [key, trim(t[key])])));
  });
  return rows;
}

const nameOf = (row) => `${row.content_key}|${row.lang}`;

export function changedRows(base, draft) {
  const before = new Map(draftRows(base).map((row) => [nameOf(row), JSON.stringify(row.value_json)]));
  return draftRows(draft).filter((row) => before.get(nameOf(row)) !== JSON.stringify(row.value_json));
}

// What the preview shows: the saved rows (videos, for example) with the draft on top.
export function previewOverrides(overrides, draft) {
  const rows = draftRows(draft);
  const names = new Set(rows.map(nameOf));
  return [...overrides.filter((row) => !names.has(nameOf(row))), ...rows];
}
