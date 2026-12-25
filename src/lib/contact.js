// Phone number of the club. The admin can change or clear it
// (site_content_overrides, content_key = "contact", lang = "all").
export const CONTACT_KEY = "contact";
export const STANDARD_PHONE = "+32 488 08 35 07";

export function getPhone(overrides = []) {
  const row = Array.isArray(overrides)
    ? overrides.find((r) => r.content_key === CONTACT_KEY && r.lang === "all")
    : null;
  const phone = row?.value_json?.phone;
  return typeof phone === "string" ? phone.trim() : STANDARD_PHONE;
}

export const phoneHref = (phone) => `tel:${phone.replace(/[^\d+]/g, "")}`;
