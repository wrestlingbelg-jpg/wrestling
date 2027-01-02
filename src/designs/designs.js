// The site has two looks. The admin picks one in "Site editor";
// the choice is stored in site_content_overrides (content_key = "design").
export const DESIGN_IDS = ["poster", "cinema"];
export const DESIGN_KEY = "design";

export function getSavedDesign(overrides = []) {
  const row = Array.isArray(overrides)
    ? overrides.find((r) => r.content_key === DESIGN_KEY && r.lang === "all")
    : null;
  const id = row?.value_json?.id;
  return DESIGN_IDS.includes(id) ? id : DESIGN_IDS[0];
}

// /?design=cinema shows a look only to the person who opened the link.
export function readPreviewDesign() {
  try {
    const id = new URLSearchParams(window.location.search).get("design");
    return DESIGN_IDS.includes(id) ? id : null;
  } catch (_err) {
    return null;
  }
}

const FONTS = {
  cinema: "family=Sofia+Sans+Extra+Condensed:wght@800;900&family=Sofia+Sans:wght@400;600;700",
  poster: "family=Fira+Sans+Extra+Condensed:ital,wght@1,900&family=Fira+Sans:wght@400;600;700",
};

// Loads only the fonts of the look that is in use.
export function loadDesignFonts(design) {
  const id = `design-fonts-${design}`;
  if (!FONTS[design] || document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${FONTS[design]}&display=swap`;
  document.head.appendChild(link);
}

export const DESIGN_TEXT = {
  nl: {
    home: "Home",
    groupsLabel: "Groepen",
    allNews: "Al het nieuws",
    allVideos: "Alle video's",
    playVideo: "Video afspelen",
    shortVideos: "Korte video's",
    closeVideo: "Sluiten",
    latest: "Laatste nieuws",
    fullSchedule: "Bekijk het rooster",
    aboutClub: "Over de club",
    ctaTitle: "Kom een keer meetrainen",
    hours: "Trainingstijden",
    showMap: "Toon de kaart",
    mapNote: "De kaart wordt geladen van Google Maps.",
    route: "Route plannen",
    gps: "Vind je het niet meteen? Geef in je gps ook eens August de Boeckstraat 2 in.",
    steps: ["Maak een account aan", "De coach keurt je account goed", "Vraag je proefles aan"],
    bring: "Wat neem je mee?",
    bringItems: ["Sportkleding", "Schone worstelschoenen of sokken", "Water"],
    stepsTitle: "Zo werkt het",
    pages: "Pagina's",
    phone: "Telefoon",
    contact: "Contact",
    photoTeam: "Het team van Wrestling Gym met kampioensgordels, medailles en de coach",
    photoChampions: "Jonge kampioenen van de club met een gordel en een diploma",
    preview: "Voorbeeld. Alleen jij ziet dit ontwerp.",
    previewClose: "Sluiten",
    names: { cinema: "Cinema", poster: "Affiche" },
    notes: {
      cinema: "Het hele team in kleur, met een grote titel.",
      poster: "Zwart-witfoto en rood, als een wedstrijdaffiche.",
    },
    title: "Ontwerp van de website",
    hint: "Bekijk eerst het voorbeeld. Bezoekers zien pas iets anders als je op ‘Inschakelen’ klikt. Teksten, nieuws en rooster blijven gelijk.",
    active: "Nu op de site",
    see: "Voorbeeld",
    use: "Inschakelen",
    saved: "Ontwerp ingeschakeld: {name}.",
  },
  en: {
    home: "Home",
    groupsLabel: "Groups",
    allNews: "All news",
    allVideos: "All videos",
    playVideo: "Play video",
    shortVideos: "Short videos",
    closeVideo: "Close",
    latest: "Latest news",
    fullSchedule: "View the schedule",
    aboutClub: "About the club",
    ctaTitle: "Come and train with us",
    hours: "Training times",
    showMap: "Show the map",
    mapNote: "The map is loaded from Google Maps.",
    route: "Plan your route",
    gps: "Can’t find it? Try August de Boeckstraat 2 in your sat nav as well.",
    steps: ["Create an account", "The coach approves your account", "Request your trial class"],
    bring: "What to bring",
    bringItems: ["Sports clothes", "Clean wrestling shoes or socks", "Water"],
    stepsTitle: "How it works",
    pages: "Pages",
    phone: "Phone",
    contact: "Contact",
    photoTeam: "The Wrestling Gym team with champion belts, medals and the coach",
    photoChampions: "Young champions of the club with a belt and a diploma",
    preview: "Preview. Only you see this design.",
    previewClose: "Close",
    names: { cinema: "Cinema", poster: "Poster" },
    notes: {
      cinema: "The whole team in colour, with a large headline.",
      poster: "Black and white photo with red, like a tournament poster.",
    },
    title: "Website design",
    hint: "Open the preview first. Visitors see a change only after you click “Turn on”. Texts, news and schedule stay the same.",
    active: "On the site now",
    see: "Preview",
    use: "Turn on",
    saved: "Design turned on: {name}.",
  },
  ru: {
    home: "Главная",
    groupsLabel: "Группы",
    allNews: "Все новости",
    allVideos: "Все видео",
    playVideo: "Смотреть видео",
    shortVideos: "Короткие видео",
    closeVideo: "Закрыть",
    latest: "Последние новости",
    fullSchedule: "Смотреть расписание",
    aboutClub: "О клубе",
    ctaTitle: "Приходите на тренировку",
    hours: "Время тренировок",
    showMap: "Показать карту",
    mapNote: "Карта загружается из Google Maps.",
    route: "Построить маршрут",
    gps: "Не нашли сразу? Введите в навигаторе второй адрес: August de Boeckstraat 2.",
    steps: ["Создайте аккаунт", "Тренер подтвердит его", "Отправьте заявку на пробную"],
    bring: "Что взять с собой",
    bringItems: ["Спортивную форму", "Чистые борцовки или носки", "Воду"],
    stepsTitle: "Как это работает",
    pages: "Страницы",
    phone: "Телефон",
    contact: "Контакты",
    photoTeam: "Команда Wrestling Gym с чемпионскими поясами, медалями и тренером",
    photoChampions: "Юные чемпионы клуба с поясом и дипломом",
    preview: "Предпросмотр. Этот дизайн видите только вы.",
    previewClose: "Закрыть",
    names: { cinema: "Кино", poster: "Афиша" },
    notes: {
      cinema: "Вся команда в цвете и крупный заголовок.",
      poster: "Чёрно-белое фото и красный цвет, как афиша турнира.",
    },
    title: "Дизайн сайта",
    hint: "Сначала откройте предпросмотр. Посетители увидят новый вид только после кнопки «Включить». Тексты, новости и расписание не меняются.",
    active: "Сейчас на сайте",
    see: "Предпросмотр",
    use: "Включить",
    saved: "Дизайн включён: {name}.",
  },
};
export const designText = (lang) => DESIGN_TEXT[lang] || DESIGN_TEXT.nl;
