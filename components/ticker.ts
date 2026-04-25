export const PHRASE_TO_TICKER: Record<string, string> = {
  tesla: "TSLA",
  "tesla motors": "TSLA",
  apple: "AAPL",
  "apple inc": "AAPL",
  microsoft: "MSFT",
  amazon: "AMZN",
  nvidia: "NVDA",
  meta: "META",
  facebook: "META",
  google: "GOOGL",
  alphabet: "GOOGL",
};

export function normalizeTickerOrPhrase(inputRaw: string): {
  ticker: string;
  raw: string;
} {
  const raw = (inputRaw ?? "").trim();
  const lowered = raw.toLowerCase().replace(/\s+/g, " ").trim();

  // If user said a known phrase, map to ticker.
  const mapped = PHRASE_TO_TICKER[lowered];
  if (mapped) return { ticker: mapped, raw };

  // If user said "$tsla" or "tsla," etc.
  const stripped = lowered.replace(/[^a-z]/g, "");
  if (stripped.length >= 1 && stripped.length <= 6) {
    return { ticker: stripped.toUpperCase(), raw };
  }

  // Fallback: best-effort uppercase.
  return { ticker: raw.toUpperCase(), raw };
}

