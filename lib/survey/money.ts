const MONEY_KEY = /spend|cost|cpm|cpc|cpr|billing|amount|inr|budget|payment|price/i;
const MONEY_WORD = /\b(?:spend|cost|cpm|cpc|cpr|billing|amount|budget|payment|price)\b/gi;

/**
 * Remove money-shaped keys and amounts from a client payload. This is used by
 * the view DTOs, never by CSS, so locked or private figures never reach the
 * browser in the first place.
 */
export function stripMoney<T>(value: T, options: { words?: boolean } = {}): T {
  if (Array.isArray(value)) return value.map((item) => stripMoney(item, options)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (MONEY_KEY.test(key)) continue;
      out[key] = stripMoney(item, options);
    }
    return out as T;
  }
  if (typeof value === "string") {
    return value
      .replace(/₹\s?[\d,.]+/g, "")
      .replace(/\b(?:INR|Rs\.?)\s?[\d,.]+/gi, "")
      .replace(options.words ? MONEY_WORD : /$^/, "")
      .replace(/\s{2,}/g, " ")
      .trim() as T;
  }
  return value;
}
