/**
 * Product search on the products page (/list): what is sent to GET /product/list?search=…&searchMode=catalog,
 * and how matches are highlighted. The server matches every word against the start of a name word or any part of
 * a variant SKU (forever-backend src/utils/productSearch.ts); the highlighting here follows the same rules.
 */

/** The server ignores anything past this; the input stops here too. */
export const MAX_SEARCH_LENGTH = 100;

/**
 * Window event the quick finder fires with `{ detail: { query } }` when it sends the admin to the products page
 * to see every match: that page may already be open, and then applies the search itself.
 */
export const PRODUCT_SEARCH_EVENT = "products:search";

/** How long typing must pause before the list is searched. */
export const SEARCH_DEBOUNCE_MS = 300;

/** The query as sent: trimmed, inner spaces collapsed, at most MAX_SEARCH_LENGTH characters. */
export function cleanSearchQuery(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, MAX_SEARCH_LENGTH).trim();
}

/**
 * The query worth sending for what was typed, or "" for none. One letter matches too much of the catalogue to
 * be useful, so a single character is searched only when it is a digit (part of a SKU).
 */
export function searchQueryFor(typed: string): string {
  const query = cleanSearchQuery(typed);
  return query.length >= 2 || /\d/.test(query) ? query : "";
}

export interface TextPart {
  text: string;
  match: boolean;
}

const APOSTROPHE = "['’`]?";

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Letters, marks and digits of each query word, split on everything else ("dmy-swt" → "dmy", "swt"). */
const wordParts = (query: string): string[] =>
  cleanSearchQuery(query)
    .toLowerCase()
    .replace(/['’`]/g, "")
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);

/** `text` split into matched and unmatched parts by `pattern` (which must have the g flag). */
function splitByPattern(text: string, pattern: RegExp | null): TextPart[] {
  if (!pattern || !text) return [{ text, match: false }];
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    const start = m.index ?? 0;
    if (!m[0]) continue;
    if (start > last) parts.push({ text: text.slice(last, start), match: false });
    parts.push({ text: m[0], match: true });
    last = start + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), match: false });
  return parts.length ? parts : [{ text, match: false }];
}

/**
 * A product name split for highlighting: each query word is marked where it starts a word of the name,
 * case-insensitive. Longer words are tried first, so "har harvest" marks all of "Harvest".
 */
export function highlightName(name: string, query: string): TextPart[] {
  const parts = [...new Set(wordParts(query))].sort((a, b) => b.length - a.length);
  // The server drops apostrophes, so "nanimas" matches "Nanima's": allow one between any two characters
  const loose = (part: string) => Array.from(part, escapeRegex).join(APOSTROPHE);
  const pattern = parts.length
    ? new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${parts.map(loose).join("|")})`, "giu")
    : null;
  return splitByPattern(name, pattern);
}

/** Query words as the server matches them against SKUs: whole words, upper-cased. */
const skuWords = (query: string): string[] =>
  [...new Set(cleanSearchQuery(query).toUpperCase().split(" ").filter((w) => /[\p{L}\p{N}]/u.test(w)))];

/** A SKU split for highlighting: every query word found anywhere in it, case-insensitive. */
export function highlightSku(sku: string, query: string): TextPart[] {
  const words = skuWords(query).sort((a, b) => b.length - a.length);
  const pattern = words.length ? new RegExp(words.map(escapeRegex).join("|"), "giu") : null;
  return splitByPattern(sku, pattern);
}

/**
 * The SKU a search matched among a product's SKUs: an exact match first, then one that starts with the query,
 * then one containing any query word. Null when none does (the product matched by name).
 */
export function matchedSku(skus: string[], query: string): string | null {
  const whole = cleanSearchQuery(query).toUpperCase();
  const words = skuWords(query);
  if (!whole || !words.length) return null;
  const upper = skus.map((s) => s.toUpperCase());
  const at = (i: number) => (i >= 0 ? skus[i] : null);
  return (
    at(upper.indexOf(whole)) ??
    at(upper.findIndex((s) => s.startsWith(whole))) ??
    at(upper.findIndex((s) => words.some((w) => s.includes(w))))
  );
}
