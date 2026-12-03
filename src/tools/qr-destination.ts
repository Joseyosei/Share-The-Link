const INVALID = "Enter a valid website link, such as https://example.com/workshop.";
const LIMIT = 1000;

/**
 * Encode a web destination, not arbitrary text. The URL is never fetched or
 * placed in a request; checking it is deliberately syntax-only.
 */
export function qrDestination(input: string): string {
  const value = input.trim();
  if (!value || /[\u0000-\u001f\u007f\\]/u.test(value)) throw new Error(INVALID);
  const hasHttp = /^https?:\/\/[^/]/i.test(value);
  if (!hasHttp && (value.startsWith("/") || /^[a-z][a-z\d+.-]*:\/\//i.test(value) || /^https?:/i.test(value))) {
    throw new Error(INVALID);
  }
  let parsed: URL;
  try {
    parsed = new URL(hasHttp ? value : `https://${value}`);
  } catch {
    throw new Error(INVALID);
  }
  if (!["https:", "http:"].includes(parsed.protocol) ||
      (!parsed.hostname.includes(".") && !parsed.hostname.startsWith("[")) ||
      parsed.username || parsed.password) {
    throw new Error(INVALID);
  }
  if (new TextEncoder().encode(parsed.href).length > LIMIT) {
    throw new Error("This link is too long. Try a shorter public link.");
  }
  return parsed.href;
}
