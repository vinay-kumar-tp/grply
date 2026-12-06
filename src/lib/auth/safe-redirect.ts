const PROBE_ORIGIN = "https://grply.invalid";

/**
 * Only allow redirects to paths inside GRPLY. Resolves the value the same way
 * a browser would (which strips tabs/newlines and treats "\" like "/"), and
 * rejects anything that would leave our origin, e.g. "//evil.com",
 * "/\evil.com" or "/\t/evil.com".
 */
export function safeNextPath(value: unknown, fallback = "/home"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  // Control characters and backslashes are never needed in our own paths.
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback;

  try {
    const url = new URL(value, PROBE_ORIGIN);
    if (url.origin !== PROBE_ORIGIN) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
