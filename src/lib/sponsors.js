// Sponsors of the club: the packages (editable) and the companies with their logos.
// Both are stored in site_content_overrides, lang "all".
export const PACKS_KEY = "sponsor_packs";
export const SPONSORS_KEY = "sponsors";
export const LEVELS = ["gold", "silver", "bronze"];

export const LEVEL_NAMES = {
  nl: { gold: "Goud", silver: "Zilver", bronze: "Brons" },
  en: { gold: "Gold", silver: "Silver", bronze: "Bronze" },
  ru: { gold: "Золото", silver: "Серебро", bronze: "Бронза" },
};
export const levelNames = (lang) => LEVEL_NAMES[lang] || LEVEL_NAMES.nl;

export const STANDARD_PACKS = {
  gold: {
    from: 5000,
    to: null,
    items: {
      nl: [
        "Een groot logo op de beste plaats van de wedstrijdkledij: worstelpak en opwarmingskledij",
        "Je bent hoofdsponsor: “Wrestling Gym, met steun van jouw bedrijf”",
        "Je merk reist mee naar internationale kampioenschappen, op banners en op de clubvlag",
      ],
      en: [
        "A large logo in the best spot on the competition kit: singlet and warm-up clothes",
        "You are the main sponsor: “Wrestling Gym, supported by your company”",
        "Your brand travels along to international championships, on banners and on the club flag",
      ],
      ru: [
        "Крупный логотип на самом видном месте соревновательной формы: на трико и разминочных костюмах",
        "Статус генерального партнёра: «Wrestling Gym при поддержке вашей компании»",
        "Ваш бренд едет с нами на международные чемпионаты: на баннерах и на флаге клуба",
      ],
    },
  },
  silver: {
    from: 1500,
    to: 3500,
    items: {
      nl: [
        "Een middelgroot logo op de uitrusting, bijvoorbeeld op trainingsshirts of tassen",
        "Je banner op een goed zichtbare plaats in de worstelzaal",
        "Actieve aandacht voor je bedrijf op onze sociale media",
        "Vermelding op lokale toernooien",
      ],
      en: [
        "A medium-sized logo on our gear, for example on training shirts or bags",
        "Your banner in a clearly visible spot in the wrestling hall",
        "Active attention for your company on our social media",
        "A mention at local tournaments",
      ],
      ru: [
        "Логотип среднего размера на экипировке, например на тренировочных футболках или сумках",
        "Ваш баннер на видном месте в борцовском зале",
        "Активная поддержка вашей компании в наших соцсетях",
        "Упоминание на местных турнирах",
      ],
    },
  },
  bronze: {
    from: 500,
    to: 1000,
    items: {
      nl: [
        "Je logo op de website van de club",
        "Vermelding op Instagram en Facebook bij onze wedstrijdverslagen",
        "Een klein logo op de clubbanners in de zaal",
      ],
      en: [
        "Your logo on the club website",
        "A mention on Instagram and Facebook with our competition reports",
        "A small logo on the club banners in the hall",
      ],
      ru: [
        "Ваш логотип на сайте клуба",
        "Упоминание в Instagram и Facebook в отчётах с соревнований",
        "Небольшой логотип на клубных баннерах в зале",
      ],
    },
  },
};

const findRow = (overrides, key) =>
  Array.isArray(overrides) ? overrides.find((r) => r.content_key === key && r.lang === "all")?.value_json : null;
const amount = (value) => (Number.isFinite(value) && value > 0 ? value : null);

export function getSponsorPacks(overrides = []) {
  const saved = findRow(overrides, PACKS_KEY) || {};
  return Object.fromEntries(
    LEVELS.map((level) => {
      const base = STANDARD_PACKS[level];
      const own = saved[level];
      if (!own) return [level, base];
      const items = Object.fromEntries(
        Object.keys(base.items).map((lang) => {
          const list = Array.isArray(own.items?.[lang]) ? own.items[lang].filter((line) => typeof line === "string" && line.trim()) : [];
          return [lang, list.length ? list : base.items[lang]];
        })
      );
      return [level, { from: amount(own.from) ?? base.from, to: amount(own.to), items }];
    })
  );
}

const PRICE = {
  nl: { locale: "nl-BE", from: "Vanaf", year: "per jaar" },
  en: { locale: "en-IE", from: "From", year: "per year" },
  ru: { locale: "ru-RU", from: "От", year: "в год" },
};
export function packPrice(pack, lang) {
  const x = PRICE[lang] || PRICE.nl;
  const euro = (n) => new Intl.NumberFormat(x.locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  return {
    amount: pack.to ? `${euro(pack.from)} – ${euro(pack.to)}` : `${x.from} ${euro(pack.from)}`,
    year: x.year,
  };
}

// Only ordinary web addresses may become a link.
export function cleanUrl(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".") ? url.href : null;
  } catch (_err) {
    return null;
  }
}

export function getSponsors(overrides = []) {
  const items = findRow(overrides, SPONSORS_KEY)?.items;
  if (!Array.isArray(items)) return [];
  return items
    .filter((s) => s && s.name && LEVELS.includes(s.level))
    .map((s) => ({ ...s, url: cleanUrl(s.url) || "", logo: /^https?:\/\//.test(s.logo || "") ? s.logo : "", plate: ["dark", "light"].includes(s.plate) ? s.plate : "" }));
}
