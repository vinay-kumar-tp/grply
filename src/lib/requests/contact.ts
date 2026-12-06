/**
 * Same rule as the database's private.has_contact_info(): an Indian
 * mobile or landline number (spaces, dots, brackets and hyphens ignored) or
 * an email address. Prices like "₹68,000" and flat numbers like "C-1204" pass.
 * Kept dependency-free so tests can check it against the database.
 */
export function hasContactInfo(text: string): boolean {
  const stripped = text.replace(/[\s().-]/g, "");
  return (
    /(^|[^0-9])(\+?91|0)?[6-9][0-9]{9}([^0-9]|$)/.test(stripped) ||
    /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text)
  );
}
