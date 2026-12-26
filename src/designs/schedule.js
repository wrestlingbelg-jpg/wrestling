// Turns the free text of the site editor ("Maandag, woensdag en vrijdag",
// "Monday through Friday", "С понедельника по пятницу") into days of the week.
const DAYS = [
  /maandag|monday|понедельник|(^|[^\p{L}])(ma|mon|пн)(?!\p{L})/iu,
  /dinsdag|tuesday|вторник|(^|[^\p{L}])(di|tue|вт)(?!\p{L})/iu,
  /woensdag|wednesday|сред[аыуе]|(^|[^\p{L}])(wo|wed|ср)(?!\p{L})/iu,
  /donderdag|thursday|четверг|(^|[^\p{L}])(do|thu|чт)(?!\p{L})/iu,
  /vrijdag|friday|пятниц|(^|[^\p{L}])(vr|fri|пт)(?!\p{L})/iu,
  /zaterdag|saturday|суббот|(^|[^\p{L}])(za|sat|сб)(?!\p{L})/iu,
  /zondag|sunday|воскресень|(^|[^\p{L}])(zo|sun|вс)(?!\p{L})/iu,
];
const RANGE = /t\/m|tot en met|through|\sto\s|\sпо\s|\s?[–—-]\s?/iu;

// Returns [true, false, ...] for Monday..Sunday, or null when the text is not understood.
export function parseDays(text) {
  const value = String(text || "");
  const found = DAYS.map((day, index) => (day.test(value) ? index : -1)).filter((index) => index >= 0);
  if (found.length === 0) return null;
  if (found.length === 2 && RANGE.test(value)) {
    return DAYS.map((_, index) => index >= found[0] && index <= found[1]);
  }
  return DAYS.map((_, index) => found.includes(index));
}

const LOCALE = { nl: "nl-BE", en: "en-GB", ru: "ru-RU" };
export function dayNames(lang, width) {
  const format = new Intl.DateTimeFormat(LOCALE[lang] || "nl-BE", { weekday: width, timeZone: "UTC" });
  // 5 January 2026 is a Monday
  return DAYS.map((_, index) => {
    const name = format.format(new Date(Date.UTC(2026, 0, 5 + index)));
    return name.charAt(0).toUpperCase() + name.slice(1);
  });
}

const RU_FROM = ["понедельника", "вторника", "среды", "четверга", "пятницы", "субботы", "воскресенья"];
const RU_TO = ["понедельник", "вторник", "среду", "четверг", "пятницу", "субботу", "воскресенье"];
const AND = { nl: "en", en: "and", ru: "и" };

// The other way round: [true, false, true, ...] -> "Maandag en woensdag".
export function formatDays(lang, days) {
  const on = days.map((value, index) => (value ? index : -1)).filter((index) => index >= 0);
  if (on.length === 0) return "";
  const names = dayNames(lang, "long");
  const small = (index) => (lang === "en" ? names[index] : names[index].toLowerCase());
  const first = on[0];
  const last = on[on.length - 1];
  if (on.length > 2 && last - first === on.length - 1) {
    if (lang === "ru") return `С ${RU_FROM[first]} по ${RU_TO[last]}`;
    return `${names[first]} ${lang === "en" ? "to" : "t/m"} ${small(last)}`;
  }
  const rest = on.slice(1).map(small);
  if (rest.length === 0) return names[first];
  const tail = rest.pop();
  return `${[names[first], ...rest].join(", ")} ${AND[lang] || AND.nl} ${tail}`;
}

// Short form for small places: "Ma, wo, vr" or "Ma – vr". Text that is not understood stays as it is.
export function shortDays(lang, text) {
  const days = parseDays(text);
  if (!days) return String(text || "");
  const names = dayNames(lang, "short").map((name) => name.replace(/\.$/, ""));
  const on = names.filter((_, index) => days[index]);
  const first = days.indexOf(true);
  const last = days.lastIndexOf(true);
  return on.length > 2 && last - first === on.length - 1 ? `${names[first]} – ${names[last]}` : on.join(", ");
}

// Groups that train on the same days at the same time share one line.
export function shortSchedule(lang, items) {
  const rows = [];
  for (const item of items) {
    const label = String(item.groupLabel || "").replace(/\s*\(.+\)$/, "");
    const days = shortDays(lang, item.days);
    const same = rows.find((row) => row.days === days && row.time === item.time);
    if (same) same.labels.push(label.toLowerCase());
    else rows.push({ labels: [label], days, time: item.time });
  }
  return rows;
}
