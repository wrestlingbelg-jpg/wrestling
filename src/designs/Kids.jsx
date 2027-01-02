import { ArrowRight, CalendarDays, Footprints, Gift, GlassWater, MapPin, Shirt, UserRound } from "lucide-react";
import { PATHS } from "../lib/router";
import { photoProps } from "../lib/sitePhotos";

// Russian counting words: 1 тренировка, 3 тренировки, 7 тренировок
const count = (n, one, few, many) => (n % 100 > 10 && n % 100 < 15 ? many : n % 10 === 1 ? one : n % 10 > 1 && n % 10 < 5 ? few : many);

const TEXT = {
  nl: {
    title: "Worstelen voor kinderen",
    lead: "Vanaf 6 jaar, in Sint-Niklaas. Ervaring is niet nodig.",
    link: "Alles over worstelen voor kinderen",
    age: ["Leeftijd", "Vanaf 6 jaar"],
    when: "Training",
    free: ["Gratis proberen", (m) => `${m.visits} trainingen in ${m.days} dagen`],
    where: "Waar",
    firstTitle: "Zo verloopt de eerste training",
    firstLead: "Je kind begint met een lichte testtraining. Zo ontdekt het rustig of worstelen iets voor hem of haar is.",
    steps: [
      ["Vraag een proefles aan", "Dat doe je online, als ouder."],
      ["Kom naar de zaal", "Je kind maakt kennis met de trainers en de groep."],
      ["Lichte testtraining", "Je kind doet mee op een rustig niveau."],
      ["Beslis daarna", "Bevalt het? Dan schrijf je je kind in. Zo niet, dan stopt het daar."],
    ],
    bringTitle: "Wat neemt je kind mee?",
    bring: ["Worstelshort en T-shirt", "Worstelpak (tricot)", "Schone worstelschoenen of sokken", "Water"],
    coachTitle: "De trainers van je kind",
    coachLead: "De kinderen trainen bij twee professionele trainers.",
    coaches: ["Rashid Madiev", "Artur Bibulatov"],
    askTitle: "Nog een vraag?",
    ask: "Bel ons gerust, dan helpen we je verder.",
  },
  en: {
    title: "Wrestling for kids",
    lead: "From age 6, in Sint-Niklaas. No experience needed.",
    link: "All about wrestling for kids",
    age: ["Age", "From 6 years"],
    when: "Training",
    free: ["Try for free", (m) => `${m.visits} classes in ${m.days} days`],
    where: "Where",
    firstTitle: "What the first class is like",
    firstLead: "Your child starts with a light test class. That is a calm way to find out if wrestling is right for them.",
    steps: [
      ["Ask for a trial class", "You do this online, as a parent."],
      ["Come to the gym", "Your child meets the coaches and the group."],
      ["Light test class", "Your child joins in at an easy level."],
      ["Decide afterwards", "Did they like it? Then you sign up. If not, it ends there."],
    ],
    bringTitle: "What should your child bring?",
    bring: ["Wrestling shorts and a T-shirt", "Wrestling singlet", "Clean wrestling shoes or socks", "Water"],
    coachTitle: "Your child’s coaches",
    coachLead: "The kids train with two professional coaches.",
    coaches: ["Rashid Madiev", "Artur Bibulatov"],
    askTitle: "Any other questions?",
    ask: "Feel free to call us, we are happy to help.",
  },
  ru: {
    title: "Борьба для детей",
    lead: "С 6 лет, в Синт-Никласе. Опыт не нужен.",
    link: "Всё о борьбе для детей",
    age: ["Возраст", "С 6 лет"],
    when: "Тренировки",
    free: ["Бесплатная проба", (m) => `${m.visits} ${count(m.visits, "тренировка", "тренировки", "тренировок")} за ${m.days} ${count(m.days, "день", "дня", "дней")}`],
    where: "Где",
    firstTitle: "Как проходит первое занятие",
    firstLead: "Ребёнок начинает с лёгкой тестовой тренировки. Так он спокойно поймёт, нравится ли ему борьба.",
    steps: [
      ["Запишитесь на пробную", "Это делает родитель, прямо на сайте."],
      ["Приходите в зал", "Ребёнок познакомится с тренерами и группой."],
      ["Лёгкая тестовая тренировка", "Ребёнок занимается вместе со всеми в спокойном темпе."],
      ["Решите после", "Понравилось? Оформляете ребёнка в клуб. Нет? Тогда на этом всё."],
    ],
    bringTitle: "Что взять ребёнку с собой",
    bring: ["Борцовские шорты и футболку", "Борцовское трико", "Чистые борцовки или носки", "Воду"],
    coachTitle: "Кто тренирует детей",
    coachLead: "С детьми занимаются два профессиональных тренера.",
    coaches: ["Рашид Мадиев", "Артур Бибулатов"],
    askTitle: "Остались вопросы?",
    ask: "Позвоните нам, мы всё подскажем.",
  },
};
const textOf = (lang) => TEXT[lang] || TEXT.nl;
export const kidsTitle = (lang) => textOf(lang).title;
const ICON = { strokeWidth: 1.6, "aria-hidden": true };
const BRING_ICONS = [Shirt, UserRound, Footprints, GlassWater];

export function KidsLink({ lang }) {
  return <p className="d-kids-link"><a href={PATHS.kids} className="d-link">{textOf(lang).link}<ArrowRight size={18} strokeWidth={2} aria-hidden="true" /></a></p>;
}

export function KidsPage({ lang, t, photos, membership, phone, phoneLink, head, fees }) {
  const x = textOf(lang);
  const group = t.scheduleSection.items.find((item) => item.groupKey === "Kinderen" || item.category === "kinderen");
  const facts = [
    [UserRound, ...x.age],
    group && [CalendarDays, x.when, group.days, group.time],
    [Gift, x.free[0], x.free[1](membership)],
    [MapPin, x.where, t.footer.clubText],
  ].filter(Boolean);
  return (
    <>
      {head(x.title, x.lead)}
      <section className="d-page-body d-kids">
        <div className="d-wrap">
          <dl className="d-kids-facts">
            {facts.map(([Icon, label, value, extra]) => (
              <div key={label}><dt><Icon size={24} {...ICON} />{label}</dt><dd>{value}{extra && <span>{extra}</span>}</dd></div>
            ))}
          </dl>

          <div className="d-kids-first">
            <div>
              <h2>{x.firstTitle}</h2>
              <p className="d-kids-lead">{x.firstLead}</p>
              <ol>
                {x.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
              </ol>
              <a href={PATHS.trial} className="d-btn">{t.hero.primaryCta}<ArrowRight size={20} strokeWidth={2} aria-hidden="true" /></a>
            </div>
            <img {...photoProps(photos, "homeClub", "(max-width: 820px) 100vw, 46vw")} alt="" loading="lazy" />
          </div>

          <h2>{x.bringTitle}</h2>
          <ul className="d-kids-bring">
            {x.bring.map((label, idx) => {
              const Icon = BRING_ICONS[idx];
              return <li key={label}><Icon size={38} {...ICON} strokeWidth={1.4} />{label}</li>;
            })}
          </ul>
        </div>
      </section>

      <section className="d-kids-coaches">
        <div className="d-wrap">
          <div><h2>{x.coachTitle}</h2><p>{x.coachLead}</p></div>
          <ul>{x.coaches.map((name) => <li key={name}>{name}</li>)}</ul>
        </div>
      </section>
      {fees}
      {phone && (
        <section className="d-kids-ask">
          <div className="d-wrap">
            <div><h2>{x.askTitle}</h2><p>{x.ask}</p></div>
            <a href={phoneLink} className="d-btn d-btn-line d-nowrap">{phone}</a>
          </div>
        </section>
      )}
    </>
  );
}
