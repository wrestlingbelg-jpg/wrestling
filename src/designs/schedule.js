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
