// Free machine translation (MyMemory). Throws when a text could not be translated.
export async function mtTranslate(text, target, source = "ru") {
  const src = String(text || "").trim();
  if (!src) return "";
  const chunks = [];
  src.split(/\n/).forEach((line) => {
    if (!line.trim()) {
      chunks.push(null);
      return;
    }
    let buf = "";
    line.split(/(?<=[.!?…])\s+/).forEach((sentence) => {
      if ((buf + " " + sentence).trim().length > 450 && buf) {
        chunks.push(buf.trim());
        buf = sentence;
      } else {
        buf = (buf + " " + sentence).trim();
      }
    });
    if (buf) chunks.push(buf.trim());
    chunks.push("\n");
  });
  let out = "";
  for (const chunk of chunks) {
    if (chunk === null || chunk === "\n") {
      out += "\n";
      continue;
    }
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${source}|${target}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("translate http " + res.status);
    const json = await res.json();
    const text2 = json?.responseData?.translatedText;
    // the text is already in the target language
    if (/DISTINCT LANGUAGES/i.test(`${text2 || ""} ${json?.responseDetails || ""}`)) return src;
    if (!text2 || Number(json.responseStatus) !== 200) throw new Error("translate failed");
    out += (out && !out.endsWith("\n") ? " " : "") + text2;
  }
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

export const hasCyrillic = (text) => /[\u0400-\u04FF]/.test(String(text || ""));

// The title of a video or a photo album. A failed translation can be corrected by hand.
export async function titleInAllLanguages(text) {
  const source = hasCyrillic(text) ? "ru" : "Autodetect";
  const title = {};
  for (const lang of ["nl", "en", "ru"]) {
    if (lang === source) {
      title[lang] = text;
      continue;
    }
    try {
      title[lang] = (await mtTranslate(text, lang, source)) || text;
    } catch (_err) {
      title[lang] = text; // can be corrected by hand in the list
    }
  }
  return title;
}
