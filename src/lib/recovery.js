// The link in the "forgot password" e-mail opens the site with the result in the hash.
// It is read here, before supabase-js handles the hash and clears it.
const KEY = "wg_recovery_v1";

// The e-mails are written in the language of the person: the site puts that language in the
// address (?taal=ru), the e-mail template reads it, and the link opens the site in it again.
export const mailReturnUrl = (lang) => `${window.location.origin.replace("//www.", "//")}/?taal=${lang}`;

function readLanguage() {
  if (typeof window === "undefined") return;
  try {
    const query = new URLSearchParams(window.location.search);
    const lang = query.get("taal");
    if (!lang) return;
    query.delete("taal");
    const rest = query.toString();
    window.history.replaceState(window.history.state, "", window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash);
    if (["nl", "en", "ru"].includes(lang)) window.localStorage.setItem("wrestling_lang_v1", lang);
  } catch (_err) {
    // the site opens in the language chosen before
  }
}
readLanguage();

// The buttons in our letters: ?account=1 opens the account, ?beheer=1 opens the admin panel.
function readEntry() {
  if (typeof window === "undefined") return null;
  const query = new URLSearchParams(window.location.search);
  const admin = query.has("beheer");
  if (!admin && !query.has("account")) return null;
  query.delete("account");
  query.delete("beheer");
  const rest = query.toString();
  window.history.replaceState(window.history.state, "", window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash);
  return { admin };
}
export const accountEntry = readEntry();

function read() {
  if (typeof window === "undefined") return null;
  try {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    if (hash.get("access_token") && hash.get("type") === "recovery") {
      window.sessionStorage.setItem(KEY, "1"); // survives a refresh of the page
      return "ok";
    }
    if (hash.get("error") || hash.get("error_code")) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
      window.sessionStorage.removeItem(KEY);
      return "expired";
    }
    return window.sessionStorage.getItem(KEY) ? "ok" : null;
  } catch (_err) {
    return null;
  }
}

export const recoveryLink = read(); // "ok" | "expired" | null

export function endRecovery() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch (_err) {
    // ignore
  }
}
