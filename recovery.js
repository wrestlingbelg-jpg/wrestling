// The link in the "forgot password" e-mail opens the site with the result in the hash.
// It is read here, before supabase-js handles the hash and clears it.
const KEY = "wg_recovery_v1";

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
