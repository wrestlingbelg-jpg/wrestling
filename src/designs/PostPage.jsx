import React from "react";
import { ArrowLeft, Check, Share2 } from "lucide-react";
import { PostCover } from "../components/Slideshow";
import { PATHS, postPath } from "../lib/router";
import { postPhotos } from "../lib/postPhotos";
import { postBlocks } from "../lib/postText";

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

function Block({ block }) {
  if (block.type === "title") return <h2>{block.text}</h2>;
  if (block.type === "credit") return <p className="d-article-credit"><Rich text={block.text} /></p>;
  if (block.type === "list") return <ul className="d-article-list">{block.items.map((item, i) => <li key={i}><Rich text={item} /></li>)}</ul>;
  if (block.type === "results") {
    return (
      <ul className="d-results">
        {block.items.map((item, i) => (
          <li key={i}>
            <span className={`d-medal is-${item.place}`} aria-hidden={item.note ? true : undefined}>{item.place}</span>
            <strong>{item.name}</strong>
            {item.note && <span>{item.note}</span>}
          </li>
        ))}
      </ul>
    );
  }
  return <p className={block.type === "lead" ? "d-article-lead" : undefined}><Lines lines={block.lines} /></p>;
}

function Meta({ post, t, lang, formatDate }) {
  return (
    <span className="d-post-meta">
      <span>{post.category || t.appMessages.newsFallbackCategory}</span>
      {post.created_at && <time dateTime={post.created_at}>{formatDate(post.created_at, lang)}</time>}
    </span>
  );
}

export function PostPage({ post, posts, t, lang, loaded, formatDate, onShare, linkCopied, children }) {
  const m = t.appMessages;
  const photos = postPhotos(post);
  const others = posts.filter((item) => item.id !== post?.id).slice(0, 4);
  return (
    <>
      <div className="d-page-body d-article">
        <div className="d-wrap">
          <a href={PATHS.news} className="d-link"><ArrowLeft size={18} aria-hidden="true" />{m.backToNews}</a>
          {!post ? (
            <p className="d-empty">{loaded ? m.postNotFound : m.postLoading}</p>
          ) : (
            <div className={`d-article-grid ${others.length ? "" : "is-alone"}`}>
              <article>
                <header>
                  <Meta post={post} t={t} lang={lang} formatDate={formatDate} />
                  <h1>{post.title}</h1>
                </header>
                {photos.length > 0 && <PostCover key={post.id} urls={photos} title={post.title} lang={lang} />}
                <div className="d-article-text">
                  {postBlocks(post.description).map((block, i) => <Block key={i} block={block} />)}
                </div>
                <button type="button" className="d-btn d-btn-line d-article-share" onClick={onShare}>
                  {linkCopied ? <Check size={18} aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
                  <span role="status">{linkCopied ? m.linkCopied : m.share}</span>
                </button>
              </article>
              {others.length > 0 && (
                <aside aria-labelledby="more-news">
                  <h2 id="more-news">{m.moreNews}</h2>
                  <ul>
                    {others.map((item) => (
                      <li key={item.id}>
                        <a href={postPath(item.id)}>
                          <span className="d-article-thumb">{item.image_url && <img src={item.image_url} alt="" loading="lazy" />}</span>
                          <span>
                            <strong>{item.title}</strong>
                            {item.created_at && <time dateTime={item.created_at}>{formatDate(item.created_at, lang)}</time>}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </aside>
              )}
            </div>
          )}
        </div>
      </div>
      {children}
    </>
  );
}
