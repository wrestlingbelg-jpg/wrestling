import { ArrowRight, ArrowUpRight } from "lucide-react";
import { PATHS } from "../lib/router";

// Belgian clubs in the Chechen Wrestling League (chwl.org/clubs, checked on 2 January 2027).
// "ChWL Independent Team" is left out: that is a league team, not a club.
const CHECKED = { nl: "januari 2027", en: "January 2027", ru: "январь 2027" };
const LEAGUE = "https://chwl.org/clubs/";
const CLUBS = [
  [["Oost-Vlaanderen", "East Flanders", "Восточная Фландрия"], [["Wrestling Gym", "Sint-Niklaas", null], ["Worstelclub Kampion Gent", "Gent", "worstelclub-kampion-gent"]]],
  [["Antwerpen", "Antwerp", "Антверпен"], [["Borz Antwerpen", "Antwerpen", "borz-antwerpen"], ["Highlander Wrestling Antwerpen", "Antwerpen", "highlander-wrestling-antwerpen"]]],
  [["West-Vlaanderen", "West Flanders", "Западная Фландрия"], [["Worstelclub Roeselare", "Roeselare", "worstelclub-roeselare"], ["Wrestling Lions Kortrijk", "Kortrijk", "wrestling-lions-kortrijk"], ["Wrestling Oostende", "Oostende", "wrestling-oostende"]]],
  [["Brussel en Vlaams-Brabant", "Brussels and Flemish Brabant", "Брюссель и Фламандский Брабант"], [["Beltoy-Lutte", "Brussel", "beltoy-lutte"], ["Brussels Eagles", "Brussel", "brussels-eagles"], ["Brooklyn Gym", "Machelen", "brooklyn-gym"], ["Dimi Wrestling Club", "Halle", "dimi-wrestling-club"]]],
  [["Limburg", "Limburg", "Лимбург"], [["Wrestling Club Niyso", "Hasselt", "wrestling-club-niyso"], ["Worstelclub Sint-Truiden", "Sint-Truiden", "worstelclub-sint-truiden"]]],
  [["Wallonië", "Wallonia", "Валлония"], [["Lutte Arlon", "Arlon", "lutte-arlon"], ["R.V. 1997 Kelmis", "Kelmis", "r-v-1997-kelmis"], ["Vainakh-Essalem", "Verviers", "vainakh-essalem"], ["Wolves Namur", "Namur", "wolves-namur"]]],
];

const TEXT = {
  nl: {
    title: "Worstelclubs in België",
    lead: "Waar kun je worstelen in jouw buurt? Hier vind je Belgische clubs per provincie.",
    oursTitle: "Worstelen tussen Antwerpen en Gent",
    ours: "Wrestling Gym traint in Sint-Niklaas, in het hart van het Waasland. Ook vanuit Beveren, Temse, Lokeren of Hamme ben je er snel. Er zijn groepen voor beginners, kinderen en volwassenen, en je kunt eerst gratis meetrainen.",
    schedule: "Bekijk het rooster",
    listTitle: "Clubs per provincie",
    here: "Dit zijn wij",
    source: (date) => ["Clubs die zijn aangesloten bij de ", ` (${date}). Er zijn nog andere worstelclubs in België. Dagen en uren vraag je best bij de club zelf na.`],
    tipsTitle: "Hoe kies je een worstelclub?",
    tips: [
      ["Train eerst mee", "Na één of twee trainingen weet je of de sfeer en de trainer bij jou of je kind passen."],
      ["Let op de afstand", "Wie twee of drie keer per week komt, houdt het langer vol als de club dichtbij is."],
      ["Vraag naar de groepen", "Traint je kind met leeftijdsgenoten? Is er een groep voor beginners zonder ervaring?"],
      ["Vraag naar wedstrijden", "Niet iedereen hoeft te kampen. Vraag of de club naar toernooien gaat en of dat vrij te kiezen is."],
    ],
    open: "Opent op de site van de ChWL",
  },
  en: {
    title: "Wrestling clubs in Belgium",
    lead: "Where can you wrestle near you? Here are Belgian clubs by province.",
    oursTitle: "Wrestling between Antwerp and Ghent",
    ours: "Wrestling Gym trains in Sint-Niklaas, in the heart of the Waasland. It is also close to Beveren, Temse, Lokeren and Hamme. There are groups for beginners, kids and adults, and you can join for free first.",
    schedule: "See the schedule",
    listTitle: "Clubs by province",
    here: "This is us",
    source: (date) => ["Clubs that belong to the ", ` (${date}). There are other wrestling clubs in Belgium too. Please check days and hours with the club itself.`],
    tipsTitle: "How do you choose a wrestling club?",
    tips: [
      ["Join a class first", "After one or two classes you know whether the atmosphere and the coach suit you or your child."],
      ["Think about the distance", "If you train two or three times a week, a club nearby is easier to keep up."],
      ["Ask about the groups", "Will your child train with others of the same age? Is there a group for beginners?"],
      ["Ask about competitions", "Not everyone has to compete. Ask if the club goes to tournaments and if that is optional."],
    ],
    open: "Opens on the ChWL website",
  },
  ru: {
    title: "Борцовские клубы Бельгии",
    lead: "Где заниматься борьбой рядом с домом? Здесь бельгийские клубы по провинциям.",
    oursTitle: "Борьба между Антверпеном и Гентом",
    ours: "Wrestling Gym тренируется в Синт-Никласе, в центре региона Ваасланд. Сюда удобно приезжать и из Беверена, Темсе, Локерена и Хамме. Есть группы для новичков, детей и взрослых, а сначала можно позаниматься бесплатно.",
    schedule: "Смотреть расписание",
    listTitle: "Клубы по провинциям",
    here: "Это мы",
    source: (date) => ["Клубы, которые входят в ", ` (${date}). В Бельгии есть и другие борцовские клубы. Дни и часы лучше уточнять в самом клубе.`],
    tipsTitle: "Как выбрать борцовский клуб",
    tips: [
      ["Сначала придите на тренировку", "После одного-двух занятий понятно, подходят ли вам или ребёнку тренер и атмосфера."],
      ["Подумайте о дороге", "Если заниматься два-три раза в неделю, клуб рядом с домом бросают реже."],
      ["Спросите о группах", "Будет ли ребёнок заниматься с ровесниками? Есть ли группа для новичков?"],
      ["Спросите о турнирах", "Выступать нужно не всем. Узнайте, ездит ли клуб на соревнования и обязательно ли это."],
    ],
    open: "Откроется на сайте ChWL",
  },
};
const textOf = (lang) => TEXT[lang] || TEXT.nl;
export const clubsTitle = (lang) => textOf(lang).title;

export function ClubsPage({ lang, t, head }) {
  const x = textOf(lang);
  const at = { nl: 0, en: 1, ru: 2 }[lang] ?? 0;
  const [before, after] = x.source(CHECKED[lang] || CHECKED.nl);
  return (
    <>
      {head(x.title, x.lead)}
      <section className="d-page-body d-clubs">
        <div className="d-wrap">
          <div className="d-clubs-ours">
            <h2>{x.oursTitle}</h2>
            <div>
              <p>{x.ours}</p>
              <p className="d-clubs-go">
                <a href={PATHS.trial} className="d-btn">{t.hero.primaryCta}<ArrowRight size={20} strokeWidth={2} aria-hidden="true" /></a>
                <a href={PATHS.schedule} className="d-link">{x.schedule}<ArrowRight size={18} strokeWidth={2} aria-hidden="true" /></a>
              </p>
            </div>
          </div>
          <h2>{x.listTitle}</h2>
          <div className="d-clubs-list">
            {CLUBS.map(([region, clubs]) => (
              <section key={region[0]}>
                <h3>{region[at]}</h3>
                <ul>
                  {clubs.map(([name, city, page]) => (
                    <li key={name} className={page ? "" : "is-ours"}>
                      {page ? (
                        <a href={`${LEAGUE}${page}/`} target="_blank" rel="noreferrer" title={x.open}><strong>{name}</strong><span>{city}</span><ArrowUpRight size={18} strokeWidth={2} aria-hidden="true" /></a>
                      ) : (
                        <a href={PATHS.club}><strong>{name}</strong><span>{city}</span><em>{x.here}</em></a>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <p className="d-clubs-source">{before}<a href={LEAGUE} target="_blank" rel="noreferrer">Chechen Wrestling League (ChWL)</a>{after}</p>
          <h2>{x.tipsTitle}</h2>
          <ul className="d-clubs-tips">
            {x.tips.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
          </ul>
        </div>
      </section>
    </>
  );
}
