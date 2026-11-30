const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_PATTERN = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{4})\b/i;

/** Display-only month label: "1–28 Nov 2026 (till date)" becomes "Nov 2026". */
export function cleanMonthLabel(value: string): string {
  const text = String(value ?? "").replace(/\([^)]*\)/g, " ").replace(/[\u2013\u2014]/g, " ").replace(/\s+/g, " ").trim();
  const match = MONTH_PATTERN.exec(text);
  if (!match) return text;
  const index = SHORT_MONTHS.findIndex((month) => month.toLowerCase() === match[1].slice(0, 3).toLowerCase());
  return index >= 0 ? `${SHORT_MONTHS[index]} ${match[2]}` : text;
}
