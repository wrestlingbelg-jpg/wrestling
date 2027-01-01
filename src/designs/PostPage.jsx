import React from "react";
import { ArrowLeft, ArrowRight, Check, Share2 } from "lucide-react";
import { PostCover } from "../components/Slideshow";
import { PATHS } from "../lib/router";
import { postPhotos } from "../lib/postPhotos";
import { medalCount, postStory } from "../lib/postText";

// **bold**, web addresses, e-mail, phone numbers, our Instagram; a score such as 10-4 stays on one line.
const PARTS = /(\*\*[^*]+\*\*|https?:\/\/[^\s<>"»)]+[^\s<>"»).,;:!?]|[\w.+-]+@[\w-]+\.[a-z]{2,}|\+\d[\d\s]{7,16}\d|@wrestling_gym\b|\b\d{1,3}[-–:]\d{1,3}\b)/gi;
function Rich({ text }) {
  return text.split(PARTS).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (/^https?:/i.test(part)) return <a key={i} href={part} target="_blank" rel="noreferrer">{part.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</a>;
    if (/^@wrestling_gym$/i.test(part)) return <a key={i} href="https://www.instagram.com/wrestling_gym/" target="_blank" rel="noreferrer">{part}</a>;
    if (part.startsWith("+")) return <a key={i} className="d-nowrap" href={`tel:${part.replace(/\s/g, "")}`}>{part}</a>;
    if (part.includes("@")) return <a key={i} href={`mailto:${part}`}>{part}</a>;
    return <span key={i} className="d-nowrap">{part}</span>;
  });
}

const Lines = ({ lines }) => lines.map((line, i) => <React.Fragment key={i}>{i > 0 && <br />}<Rich text={line} /></React.Fragment>);

const MEDALS = {
  nl: ["Goud", "Zilver", "Brons"],
  en: ["Gold", "Silver", "Bronze"],
  ru: ["Золото", "Серебро", "Бронза"],
};

// The name of the club is never split over two lines.
export const headline = (title) => String(title || "").replace(/Wrestling Gym/g, "Wrestling\u00a0Gym");

// "Gold 4, Bronze 1", with a medal for each.
export function MedalTally({ blocks, lang }) {
  const names = MEDALS[lang] || MEDALS.nl;
  const count = medalCount(blocks);
  if (!count.some(Boolean)) return null;
  return (
    <ul className="d-tally">
      {count.map((n, i) => n > 0 && (
        <li key={names[i]}><b className={`is-${i + 1}`}>{n}</b><span>{names[i]}</span></li>
      ))}
    </ul>
  );
}

// The score of the day: large numbers on the left, the names on the right.
function Results({ title, items, lang }) {
  return (
    <section className="d-score">
      <div className="d-wrap">
        <div>
          {title && <h2>{title}</h2>}
          <MedalTally blocks={[{ type: "results", items }]} lang={lang} />
        </div>
        <ul className="d-results">
          {items.map((item, i) => (
            <li key={i}>
              <span className={`d-medal is-${item.place}`} aria-hidden={item.note ? true : undefined}>{item.place}</span>
              <strong>{item.name}</strong>
              {item.note && <span>{item.note}</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Block({ block, join }) {
  if (block.type === "title") return <h2>{block.text}</h2>;
  if (block.type === "shout") return <p className="d-shout">{block.text}</p>;
  if (block.type === "list") return <ul className="d-article-list">{block.items.map((item, i) => <li key={i}><Rich text={item} /></li>)}</ul>;
  if (block.type === "join") {
    return (
      <div className="d-join">
        {block.ask && <h2>{block.ask}</h2>}
        <p><Rich text={block.text} /></p>
        <a href={PATHS.trial} className="d-btn">{join}<ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" /></a>
      </div>
    );
  }
  return <p><Lines lines={block.lines} /></p>;
}

// Text runs in a column; the results and the second row of photos take the whole width between.
function sections(blocks, withPhotos) {
  const out = [];
  const flow = (block) => {
    if (out[out.length - 1]?.type !== "flow") out.push({ type: "flow", blocks: [] });
    out[out.length - 1].blocks.push(block);
  };
  let paragraphs = 0;
  let placed = !withPhotos;
  blocks.forEach((block, i) => {
    if (block.type === "title" && blocks[i + 1]?.type === "results") return;
    if (block.type === "results") {
      out.push({ type: "results", items: block.items, title: blocks[i - 1]?.type === "title" ? blocks[i - 1].text : "" });
      return;
    }
    flow(block);
    if (block.type === "text") paragraphs += 1;
    if (!placed && paragraphs === 2 && blocks[i + 1] && blocks[i + 1].type !== "shout") {
      out.push({ type: "photos" });
      placed = true;
    }
  });
  if (!placed) out.push({ type: "photos" });
  return out;
}

export function PostPage({ post, posts, t, lang, loaded, formatDate, onShare, linkCopied, more, children }) {
  const m = t.appMessages;
  const back = <a href={PATHS.news} className="d-link"><ArrowLeft size={18} aria-hidden="true" />{m.backToNews}</a>;
  if (!post) {
    return (
      <div className="d-page-body d-story-none"><div className="d-wrap">{back}<p className="d-empty">{loaded ? m.postNotFound : m.postLoading}</p></div></div>
    );
  }
  const photos = postPhotos(post);
  // with many photos one half takes turns at the top, the other half further down
  const half = photos.length >= 4 ? Math.ceil(photos.length / 2) : photos.length;
  const { lead, credit, blocks } = postStory(post.description);
  const parts = sections(blocks, half < photos.length);
  const firstFlow = parts.findIndex((part) => part.type === "flow");
  const side = (
    <div className="d-story-side">
      <button type="button" className="d-btn d-btn-line" onClick={onShare}>
        {linkCopied ? <Check size={18} aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
        <span role="status">{linkCopied ? m.linkCopied : m.share}</span>
      </button>
      {credit && <p><Rich text={credit} /></p>}
    </div>
  );
  return (
    <>
      <article className="d-story">
        <header className={`d-story-head ${photos.length ? "" : "is-plain"}`}>
          <div className="d-wrap">
            <div>
              {back}
              <p className="d-story-meta">
                <span>{post.category || m.newsFallbackCategory}</span>
                {post.created_at && <time dateTime={post.created_at}>{formatDate(post.created_at, lang)}</time>}
              </p>
              <h1 className={post.title.length > 58 ? "is-long" : undefined}>{headline(post.title)}</h1>
            </div>
          </div>
          {photos.length > 0 && <PostCover key={post.id} urls={photos.slice(0, half)} title={post.title} lang={lang} className="is-head" />}
        </header>
        {lead && <div className="d-wrap"><p className="d-story-lead"><Rich text={lead} /></p></div>}
        {parts.map((part, i) => {
          if (part.type === "results") return <Results key={i} title={part.title} items={part.items} lang={lang} />;
          if (part.type === "photos") return <div key={i} className="d-wrap"><PostCover key={`${post.id}-2`} urls={photos.slice(half)} title={post.title} lang={lang} className="is-wide" delay={900} /></div>;
          return (
            <div key={i} className="d-wrap d-story-flow">
              {i === firstFlow && side}
              <div className="d-article-text">{part.blocks.map((block, k) => <Block key={k} block={block} join={t.hero.primaryCta} />)}</div>
            </div>
          );
        })}
        {/* on a narrow screen, or without a text column, these come at the end */}
        <div className={`d-wrap d-story-end ${firstFlow < 0 ? "is-always" : ""}`}>{side}</div>
      </article>
      {posts.some((item) => item.id !== post.id) && more}
      {!blocks.some((block) => block.type === "join") && children}
    </>
  );
}
