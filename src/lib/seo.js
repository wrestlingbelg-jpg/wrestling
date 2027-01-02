// What Google and shared links see: a title, a description and one fixed address for every page,
// plus the details of the club in the form that search engines read (schema.org).
import { albumPath, PATHS, postPath } from "./router";

export const SITE = "https://www.wrestlinggym.be"; // the same address as in public/sitemap.xml
const NAME = "Wrestling Gym";

const PAGES = {
  nl: {
    home: ["Worstelen in Sint-Niklaas", "Worstelclub in Sint-Niklaas voor beginners, kinderen en volwassenen. Training van maandag tot vrijdag, Parklaan 90. Vraag een gratis proefles aan."],
    news: ["Nieuws van de worstelclub", "Nieuws van worstelclub Wrestling Gym in Sint-Niklaas: trainingen, toernooien en resultaten van ons team."],
    video: ["Worstelvideo's", "Video's over worstelen: trainingen, wedstrijden en toernooien, gekozen door Wrestling Gym in Sint-Niklaas."],
    gallery: ["Foto's van toernooien en trainingen", "Foto's van worstelclub Wrestling Gym in Sint-Niklaas: toernooien, trainingen en ons team."],
    schedule: ["Trainingsuren worstelen", "Wanneer kun je worstelen in Sint-Niklaas? Bekijk de trainingsdagen en uren voor beginners, kinderen en volwassenen bij Wrestling Gym."],
    club: ["Over onze worstelclub", "Maak kennis met Wrestling Gym, club voor vrij worstelen in Sint-Niklaas voor kinderen, beginners en volwassenen."],
    sponsors: ["Sponsor worden", "Steun jonge worstelaars in Sint-Niklaas en laat je bedrijf zien. Bekijk de sponsorpakketten van Wrestling Gym."],
    booking: ["Adres en contact", "Wrestling Gym vind je in de Parklaan 90 in Sint-Niklaas. Bekijk de route, het telefoonnummer en Instagram."],
    trial: ["Gratis proefles worstelen", "Probeer worstelen gratis uit in Sint-Niklaas. Vraag een proefles aan voor je kind of voor jezelf. Ervaring is niet nodig."],
    clubs: ["Worstelclubs in België", "Overzicht van worstelclubs in België per provincie: Oost-Vlaanderen, Antwerpen, West-Vlaanderen, Brussel, Limburg en Wallonië. Met tips om te kiezen."],
    kids: ["Worstelen voor kinderen vanaf 6 jaar", "Worstelen voor kinderen vanaf 6 jaar in Sint-Niklaas, met twee professionele trainers. Lees hoe de eerste training verloopt en vraag een gratis proefles aan."],
  },
  en: {
    home: ["Wrestling in Sint-Niklaas", "Wrestling club in Sint-Niklaas for beginners, kids and adults. Training from Monday to Friday, Parklaan 90. Ask for a free trial class."],
    news: ["News from the wrestling club", "News from wrestling club Wrestling Gym in Sint-Niklaas: training, tournaments and results of our team."],
    video: ["Wrestling videos", "Videos about wrestling: training, matches and tournaments, picked by Wrestling Gym in Sint-Niklaas."],
    gallery: ["Photos of tournaments and training", "Photos of wrestling club Wrestling Gym in Sint-Niklaas: tournaments, training and our team."],
    schedule: ["Wrestling training times", "Training days and hours for beginners, kids and adults at Wrestling Gym in Sint-Niklaas."],
    club: ["About our wrestling club", "Meet Wrestling Gym, a freestyle wrestling club in Sint-Niklaas for kids, beginners and adults."],
    sponsors: ["Become a sponsor", "Support young wrestlers in Sint-Niklaas and show your company. See the sponsor packages of Wrestling Gym."],
    booking: ["Address and contact", "Wrestling Gym is at Parklaan 90 in Sint-Niklaas. See the route, phone number and Instagram."],
    trial: ["Free trial wrestling class", "Try wrestling for free in Sint-Niklaas. Ask for a trial class for your child or yourself. No experience needed."],
    clubs: ["Wrestling clubs in Belgium", "Wrestling clubs in Belgium by province: East Flanders, Antwerp, West Flanders, Brussels, Limburg and Wallonia. With tips on how to choose."],
    kids: ["Wrestling for kids from age 6", "Wrestling for kids from age 6 in Sint-Niklaas, with two professional coaches. Read what the first class is like and ask for a free trial."],
  },
  ru: {
    home: ["Вольная борьба в Синт-Никласе", "Клуб борьбы в Синт-Никласе для новичков, детей и взрослых. Тренировки с понедельника по пятницу, Parklaan 90. Запишитесь на бесплатную пробную тренировку."],
    news: ["Новости клуба борьбы", "Новости клуба Wrestling Gym в Синт-Никласе: тренировки, турниры и результаты команды."],
    video: ["Видео о борьбе", "Видео о борьбе: тренировки, схватки и турниры. Подборка клуба Wrestling Gym в Синт-Никласе."],
    gallery: ["Фото с турниров и тренировок", "Фотографии клуба Wrestling Gym в Синт-Никласе: турниры, тренировки и наша команда."],
    schedule: ["Расписание тренировок по борьбе", "Дни и часы тренировок для новичков, детей и взрослых в клубе Wrestling Gym в Синт-Никласе."],
    club: ["О клубе борьбы", "Wrestling Gym: клуб вольной борьбы в Синт-Никласе для детей, новичков и взрослых."],
    sponsors: ["Стать спонсором", "Поддержите юных борцов в Синт-Никласе и покажите свою компанию. Пакеты для спонсоров Wrestling Gym."],
    booking: ["Адрес и контакты", "Wrestling Gym находится по адресу Parklaan 90, Синт-Никлас. Маршрут, телефон и Instagram."],
    trial: ["Бесплатная пробная тренировка", "Попробуйте борьбу бесплатно в Синт-Никласе. Запишите ребёнка или себя. Опыт не нужен."],
    clubs: ["Борцовские клубы Бельгии", "Клубы борьбы в Бельгии по провинциям: Восточная и Западная Фландрия, Антверпен, Брюссель, Лимбург, Валлония. И советы, как выбрать клуб."],
    kids: ["Борьба для детей с 6 лет", "Вольная борьба для детей с 6 лет в Синт-Никласе, два профессиональных тренера. Как проходит первое занятие, что взять с собой и как записаться бесплатно."],
  },
};

const shorten = (text, max = 155) => {
  const line = String(text || "").replace(/\s+/g, " ").trim();
  return line.length <= max ? line : `${line.slice(0, max).replace(/\s+\S*$/, "")}…`;
};
const absolute = (url) => (/^https?:\/\//i.test(url || "") ? url : `${SITE}/og-image.jpg`);

function tag(selector, create, attribute, value) {
  let element = document.head.querySelector(selector);
  if (value === null) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement(create[0]);
    element.setAttribute(create[1], create[2]);
    document.head.append(element);
  }
  element.setAttribute(attribute, value);
}

// post: the open news item with its texts in the chosen language; missing: this news item does not exist
export function describePage({ lang, type, postId, post, album, missing, phone, instagram }) {
  const pages = PAGES[lang] || PAGES.nl;
  const [name, text] = pages[type === "album" ? "gallery" : type] || pages.news;
  const title = album ? `${album.title} | ${NAME} Sint-Niklaas` : post ? `${post.title} | ${NAME}` : `${name} | ${NAME}${type === "home" || type === "clubs" ? "" : " Sint-Niklaas"}`;
  const description = post ? shorten(post.description) || text : text;
  const address = SITE + (type === "post" ? postPath(postId) : type === "album" ? albumPath(postId) : PATHS[type]);
  const image = absolute(album?.image || post?.image_url);

  document.title = title;
  tag('meta[name="description"]', ["meta", "name", "description"], "content", description);
  tag('meta[name="robots"]', ["meta", "name", "robots"], "content", missing ? "noindex" : null);
  tag('link[rel="canonical"]', ["link", "rel", "canonical"], "href", missing ? null : address);
  tag('meta[property="og:title"]', ["meta", "property", "og:title"], "content", title);
  tag('meta[property="og:description"]', ["meta", "property", "og:description"], "content", description);
  tag('meta[property="og:url"]', ["meta", "property", "og:url"], "content", address);
  tag('meta[property="og:image"]', ["meta", "property", "og:image"], "content", image);

  const club = {
    "@type": "SportsClub",
    "@id": `${SITE}/#club`,
    name: NAME,
    description: PAGES.nl.home[1],
    legalName: "Wrestling Gym vzw",
    identifier: { "@type": "PropertyValue", propertyID: "KBO", value: "1015.748.267" },
    url: `${SITE}/`,
    logo: `${SITE}/og-image.jpg`,
    image: `${SITE}/og-image.jpg`,
    sport: "Wrestling",
    address: { "@type": "PostalAddress", streetAddress: "Parklaan 90", addressLocality: "Sint-Niklaas", postalCode: "9100", addressCountry: "BE" },
    hasMap: "https://www.google.com/maps/search/?api=1&query=Wrestling+Gym+Sint-Niklaas%2C+Parklaan+90%2C+9100+Sint-Niklaas",
    ...(phone ? { telephone: phone } : {}),
    ...(instagram ? { sameAs: [instagram] } : {}),
  };
  const graph = [club, { "@type": "WebSite", "@id": `${SITE}/#site`, name: NAME, url: `${SITE}/`, publisher: { "@id": club["@id"] } }];
  if (post) {
    graph.push({
      "@type": "NewsArticle",
      headline: shorten(post.title, 110),
      datePublished: post.created_at,
      image: [image],
      mainEntityOfPage: address,
      author: { "@id": club["@id"] },
      publisher: { "@id": club["@id"] },
    });
  }
  let data = document.getElementById("seo-data");
  if (!data) {
    data = document.createElement("script");
    data.id = "seo-data";
    data.type = "application/ld+json";
    document.head.append(data);
  }
  data.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
}
