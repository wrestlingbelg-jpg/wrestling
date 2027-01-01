// The text of a news post is typed as plain text. This file reads its structure, so that the
// site can show it as an article:
//   an empty line starts a new paragraph;
//   a short line on its own, without a full stop, is a subheading ("## Title" works too);
//   lines that start with a medal, "-" or "•" are a list; "🥇 Name, 1st place" is a result;
//   the last line "Photo: ..." is the credit.
const MEDAL = /^(🥇|🥈|🥉)\s*/u;
const BEFORE_MEDAL = /\s*(?=🥇|🥈|🥉)/gu;
const BULLET = /^(?:[-–—•*·▪]\s+|(?:✅|✔️|👉|🏆|🏅|🔥|📍|🗓️?|📅|⏰)\s*)/u;
const CREDIT = /^(foto|photo|фото|video|видео|beeld)[^.!?]{0,60}:/i;
const LONG = 420;

const clean = (line) => line.replace(/\s+/g, " ").trim();

function sentences(text) {
  const out = [];
  let from = 0;
  const end = /[.!?…]+["»”)]*\s+/g;
  for (let m = end.exec(text); m; m = end.exec(text)) {
    const next = text[end.lastIndex];
    // "Dr. Smith" and "3.5" stay together: a new sentence starts with a capital after a longer part
    if (!next || next === next.toLowerCase() || m.index - from < 12) continue;
    out.push(text.slice(from, end.lastIndex).trim());
    from = end.lastIndex;
  }
  out.push(text.slice(from).trim());
  return out.filter(Boolean);
}

// A wall of text becomes paragraphs of a few sentences.
function splitLong(text) {
  if (text.length <= LONG) return [text];
  const all = sentences(text);
  const parts = Math.max(1, Math.round(text.length / 300));
  const goal = text.length / parts;
  const out = [""];
  all.forEach((sentence) => {
    const last = out[out.length - 1];
    if (last && out.length < parts && last.length + sentence.length / 2 > goal) out.push(sentence);
    else out[out.length - 1] = last ? `${last} ${sentence}` : sentence;
  });
  return out;
}

function result(line) {
  const medal = line.match(MEDAL);
  const text = line.replace(MEDAL, "");
  const cut = text.match(/^(.{2,60}?)\s*(?:,|\s[-–—]|:)\s*(\S.*)$/u);
  return { place: { "🥇": 1, "🥈": 2, "🥉": 3 }[medal[1]], name: cut ? cut[1] : text, note: cut ? cut[2] : "" };
}

// -> [{ type: "lead" | "text" | "title" | "list" | "results" | "credit", ... }]
export function postBlocks(description) {
  const groups = String(description || "")
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((group) => {
      const medals = (group.match(/🥇|🥈|🥉/gu) || []).length;
      const text = medals > 1 ? group.replace(BEFORE_MEDAL, "\n") : group;
      return text.split("\n").map(clean).filter((line) => line && !/^[-–—_*=]{3,}$/.test(line));
    })
    .filter((group) => group.length);

  const blocks = [];
  groups.forEach((lines, index) => {
    const last = index === groups.length - 1;
    let text = [];
    const flush = () => {
      if (!text.length) return;
      if (text.length === 1) splitLong(text[0]).forEach((part) => blocks.push({ type: "text", lines: [part] }));
      else blocks.push({ type: "text", lines: text });
      text = [];
    };
    const add = (type, item) => {
      flush();
      const open = blocks[blocks.length - 1];
      if (open?.type === type && open.group === index) open.items.push(item);
      else blocks.push({ type, group: index, items: [item] });
    };
    lines.forEach((line, i) => {
      const marked = line.match(/^#{1,4}\s+(.+)$/) || line.match(/^\*\*([^*]+)\*\*:?$/);
      const alone = lines.length === 1 || (i === 0 && (MEDAL.test(lines[1]) || BULLET.test(lines[1])));
      const short = line.length <= 64 && !/[.!?…,;]$/.test(line) && !/[@/]|\d{6}/.test(line.replace(/\s/g, ""));
      if (marked) {
        flush();
        blocks.push({ type: "title", text: marked[1].replace(/:$/, "") });
      } else if (MEDAL.test(line)) add("results", result(line));
      else if (BULLET.test(line)) add("list", line.replace(/^[-–—•*·▪]\s+/, ""));
      else if (last && i === lines.length - 1 && line.length <= 140 && CREDIT.test(line)) {
        flush();
        blocks.push({ type: "credit", text: line });
      } else if (alone && short && index > 0 && !(last && i === lines.length - 1)) {
        flush();
        blocks.push({ type: "title", text: line.replace(/:$/, "") });
      } else text.push(line);
    });
    flush();
  });
  if (blocks[0]?.type === "text" && blocks.length > 1) blocks[0].type = "lead";
  return blocks;
}

// The first words of a post, for the lists of news.
export function postIntro(description) {
  const first = postBlocks(description).find((block) => block.type === "lead" || block.type === "text");
  return first ? first.lines.join(" ").replace(/\*\*/g, "") : "";
}

// Medals of a post: [gold, silver, bronze].
export const medalCount = (blocks) => {
  const all = blocks.filter((block) => block.type === "results").flatMap((block) => block.items);
  return [1, 2, 3].map((place) => all.filter((item) => item.place === place).length);
};

const PHONE = /\+\d[\d\s]{7,16}\d/;

// The same text, arranged as a report:
//   lead: the opening, one or two sentences;  credit: who made the photos;
//   blocks: the rest. "shout" is the closing cry of the last paragraph ("We are proud of you!"),
//   "join" is the paragraph with our phone number, { ask, lines }.
export function postStory(description) {
  const all = postBlocks(description);
  const credit = all.find((block) => block.type === "credit")?.text || "";
  let blocks = all.filter((block) => block.type !== "credit");

  let lead = "";
  if (["lead", "text"].includes(blocks[0]?.type)) {
    const [first, ...others] = blocks;
    const text = first.lines.join(" ");
    const parts = sentences(text);
    let take = parts.length;
    if (text.length > 240) for (take = 1; take < parts.length && parts.slice(0, take + 1).join(" ").length <= 170; take += 1);
    lead = parts.slice(0, take).join(" ");
    const rest = parts.slice(take).join(" ");
    blocks = rest ? [{ type: "text", lines: [rest] }, ...others] : others;
  }

  blocks = blocks.map((block, i) => {
    if (block.type !== "text" || i < blocks.length - 2 || !PHONE.test(block.lines.join(" "))) return block;
    const [first, ...others] = sentences(block.lines.join(" "));
    const ask = first.endsWith("?") && first.length <= 70 && others.length > 0;
    return { type: "join", ask: ask ? first : "", text: ask ? others.join(" ") : block.lines.join(" ") };
  });

  const at = blocks.map((block) => block.type).lastIndexOf("text");
  if (at >= 0) {
    const { lines } = blocks[at];
    const parts = sentences(lines[lines.length - 1]);
    const cry = parts[parts.length - 1] || "";
    if (/!$/.test(cry) && cry.length >= 10 && cry.length <= 90 && !/[@/]/.test(cry)) {
      const kept = [...lines.slice(0, -1), parts.slice(0, -1).join(" ")].filter(Boolean);
      blocks.splice(at, 1, ...(kept.length ? [{ type: "text", lines: kept }] : []), { type: "shout", text: cry });
    }
  }
  return { lead, credit, blocks };
}
