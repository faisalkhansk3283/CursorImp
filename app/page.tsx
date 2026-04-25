"use client";

import * as React from "react";
import { normalizeTickerOrPhrase } from "@/components/ticker";
import { Card, Badge, ConfidenceBar, Tooltip, cn } from "@/components/ui";
import { useSpeechToText } from "@/components/useSpeechToText";

type Verdict = "halal" | "doubtful" | "haram" | "unknown";

type FrameworkRow = {
  framework: string;
  verdict: Verdict;
  confidence: number; // 0..1
  debtRatio?: number | null;
  interestIncomeRatio?: number | null;
  notes?: string | null;
};

type OrchestratedResult = {
  ticker: string;
  companyName?: string | null;
  summaryVerdict: Verdict;
  summaryConfidence: number;
  frameworks: FrameworkRow[];
  explanation?: string | null;
  debate?: { whyHalal: string[]; whyNot: string[] } | null;
  explainConfidence?: "high" | "medium" | "low" | null;
  ethicalFlags?: string[] | null;
  raw?: { screen?: unknown; analyze?: unknown } | null;
};

function verdictColor(v: Verdict): "green" | "yellow" | "red" | "slate" {
  if (v === "halal") return "green";
  if (v === "doubtful") return "yellow";
  if (v === "haram") return "red";
  return "slate";
}

function verdictLabel(v: Verdict) {
  if (v === "halal") return "Halal";
  if (v === "doubtful") return "Doubtful";
  if (v === "haram") return "Not Halal";
  return "Unknown";
}

function formatPct(v?: number | null) {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return `${(v * 100).toFixed(1)}%`;
}

function coerceVerdict(v: any): Verdict {
  if (v === "halal" || v === "pass") return "halal";
  if (v === "doubtful" || v === "mixed") return "doubtful";
  if (v === "risky" || v === "haram" || v === "fail") return "haram";
  return "unknown";
}

async function getJson(url: string) {
  const res = await fetch(url, { method: "GET" });
  if (!res.ok) throw new Error(`GET ${url} failed: ${res.status}`);
  return res.json();
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST ${url} failed: ${res.status}`);
  return res.json();
}

function buildFrameworkRowsFromBackend(analyze: any, screen: any): FrameworkRow[] {
  const debt = analyze?.financials?.debt_ratio;
  const interest = analyze?.financials?.interest_income;

  const debtRatio01 = typeof debt === "number" ? debt / 100 : null;
  const interestRatio01 = typeof interest === "number" ? interest / 100 : null;

  const aaoifiVerdict = coerceVerdict(screen?.aaoifi);
  const spVerdict = coerceVerdict(screen?.sp);

  return [
    {
      framework: "AAOIFI-style",
      verdict: aaoifiVerdict,
      confidence:
        aaoifiVerdict === "unknown"
          ? 0.5
          : aaoifiVerdict === "halal"
            ? 0.75
            : aaoifiVerdict === "doubtful"
              ? 0.6
              : 0.4,
      debtRatio: debtRatio01,
      interestIncomeRatio: interestRatio01,
      notes: "Debt and interest buckets; worst-of rule (demo).",
    },
    {
      framework: "Alternate (SP-like)",
      verdict: spVerdict,
      confidence:
        spVerdict === "unknown"
          ? 0.5
          : spVerdict === "halal"
            ? 0.7
            : spVerdict === "doubtful"
              ? 0.55
              : 0.35,
      debtRatio: debtRatio01,
      interestIncomeRatio: interestRatio01,
      notes: "Stricter leverage + ethical downgrade (demo).",
    },
  ];
}

function aggregateSummary(frameworks: FrameworkRow[]): {
  verdict: Verdict;
  confidence: number;
} {
  const confidences = frameworks.map((r) =>
    Number.isFinite(r.confidence) ? r.confidence : 0.5,
  );
  const avg =
    confidences.length > 0
      ? confidences.reduce((a, b) => a + b, 0) / confidences.length
      : 0.5;

  const counts = frameworks.reduce(
    (acc, r) => {
      acc[r.verdict] = (acc[r.verdict] ?? 0) + 1;
      return acc;
    },
    {} as Record<Verdict, number>,
  );

  // Conservative: any "haram" -> haram, else any "doubtful" -> doubtful, else halal if any halal.
  const verdict: Verdict =
    (counts.haram ?? 0) > 0
      ? "haram"
      : (counts.doubtful ?? 0) > 0
        ? "doubtful"
        : (counts.halal ?? 0) > 0
          ? "halal"
          : "unknown";

  return { verdict, confidence: avg };
}

export default function Page() {
  const [query, setQuery] = React.useState("AAPL");
  const [ticker, setTicker] = React.useState("AAPL");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<OrchestratedResult | null>(null);

  const speech = useSpeechToText();

  React.useEffect(() => {
    if (!speech.transcript) return;
    setQuery(speech.transcript);
  }, [speech.transcript]);

  const run = React.useCallback(
    async (input: string) => {
      const { ticker } = normalizeTickerOrPhrase(input);
      if (!ticker) return;
      setTicker(ticker);
      setLoading(true);
      setError(null);

      try {
        const [screen, analyze] = await Promise.all([
          getJson(`/api/screen?ticker=${encodeURIComponent(ticker)}`),
          getJson(`/api/analyze?ticker=${encodeURIComponent(ticker)}`),
        ]);

        const frameworks = buildFrameworkRowsFromBackend(analyze, screen);
        const { verdict, confidence } = aggregateSummary(frameworks);

        const explainInput = {
          ticker,
          financials: analyze?.financials,
          industry: analyze?.industry,
          screening: screen,
          flags: analyze?.flags ?? [],
        };

        const [explain, debate] = await Promise.all([
          postJson(`/api/explain`, explainInput),
          postJson(`/api/debate`, explainInput),
        ]);

        const companyName =
          analyze?.companyName ?? analyze?.company_name ?? screen?.companyName ?? null;

        setResult({
          ticker,
          companyName,
          summaryVerdict: verdict,
          summaryConfidence: confidence,
          frameworks,
          explanation:
            explain?.summary ?? "No explanation returned.",
          explainConfidence: explain?.confidence ?? null,
          ethicalFlags: explain?.ethical_flags ?? [],
          debate: {
            whyHalal: Array.isArray(debate?.pro_halal) ? debate.pro_halal : [],
            whyNot: Array.isArray(debate?.concerns) ? debate.concerns : [],
          },
          raw: { screen, analyze },
        });
      } catch (e: any) {
        setError(e?.message ?? "Something went wrong.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  React.useEffect(() => {
    // Initial render: pre-fill with AAPL.
    void run("AAPL");
  }, [run]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(query);
  };

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6">
        <header className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2">
              <div className="h-9 w-9 rounded-2xl bg-slate-900" />
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                Halal Stock Screener
              </h1>
            </div>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Search a ticker or speak a company name. Results combine multiple
              screening frameworks and an AI explanation.
            </p>
          </div>

          <form
            onSubmit={onSubmit}
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-2 shadow-soft"
          >
            <div className="flex items-center gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ticker (AAPL, TSLA) or phrase (tesla, apple)"
                className="h-11 w-full rounded-xl bg-slate-50 px-4 text-sm text-slate-900 outline-none ring-slate-200 placeholder:text-slate-500 focus:ring-2"
                aria-label="Ticker search"
              />

              <button
                type="button"
                onClick={() => (speech.listening ? speech.stop() : speech.start())}
                disabled={!speech.supported}
                className={cn(
                  "inline-flex h-11 items-center justify-center rounded-xl px-3 text-sm font-semibold ring-1 ring-inset transition",
                  speech.supported
                    ? speech.listening
                      ? "bg-slate-900 text-white ring-slate-900"
                      : "bg-white text-slate-900 ring-slate-200 hover:bg-slate-50"
                    : "cursor-not-allowed bg-slate-100 text-slate-400 ring-slate-200",
                )}
                aria-label="Voice input"
                title={
                  speech.supported
                    ? speech.listening
                      ? "Listening… click to stop"
                      : "Voice input"
                    : "Voice input not supported in this browser"
                }
              >
                {speech.listening ? "Listening…" : "Voice"}
              </button>

              <button
                type="submit"
                disabled={loading}
                className={cn(
                  "inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60",
                )}
              >
                {loading ? "Running…" : "Screen"}
              </button>
            </div>
            <div className="px-1 pt-2 text-xs text-slate-500">
              Normalized to:{" "}
              <span className="font-semibold text-slate-700">{ticker}</span>
              {!speech.supported ? (
                <span className="ml-2">• Voice input unavailable</span>
              ) : null}
            </div>
          </form>
        </header>

        {error ? (
          <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Card
              title="Halal Status Summary"
              right={
                <Badge color={verdictColor(result?.summaryVerdict ?? "unknown")}>
                  {verdictLabel(result?.summaryVerdict ?? "unknown")}
                </Badge>
              }
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      Ticker
                    </div>
                    <div className="text-xl font-semibold tracking-tight">
                      {result?.ticker ?? ticker}
                    </div>
                    {result?.companyName ? (
                      <div className="text-sm text-slate-600">
                        {result.companyName}
                      </div>
                    ) : null}
                  </div>
                </div>

                <ConfidenceBar value={result?.summaryConfidence ?? 0.5} />

                {result?.explainConfidence ? (
                  <div className="text-xs text-slate-600">
                    Explainability confidence:{" "}
                    <span className="font-semibold">{result.explainConfidence}</span>
                  </div>
                ) : null}

                {result?.ethicalFlags && result.ethicalFlags.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {result.ethicalFlags.map((f) => (
                      <span
                        key={f}
                        className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                  Tip: screening frameworks vary by thresholds (e.g., debt ratio
                  caps). Always verify with up-to-date financials.
                </div>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-7">
            <Card title="Multi-Framework Results">
              <div className="overflow-x-auto">
                <table className="min-w-full border-separate border-spacing-y-2">
                  <thead>
                    <tr className="text-left text-xs font-semibold text-slate-500">
                      <th className="px-3 py-1">Framework</th>
                      <th className="px-3 py-1">Verdict</th>
                      <th className="px-3 py-1">Confidence</th>
                      <th className="px-3 py-1">
                        <Tooltip label="Debt Ratio is typically Total Debt / Market Cap (or assets), depending on the framework. Lower is better for halal compliance.">
                          <span className="cursor-help underline decoration-dotted">
                            Debt ratio
                          </span>
                        </Tooltip>
                      </th>
                      <th className="px-3 py-1">
                        <Tooltip label="Interest Income Ratio is typically Interest/Non-operating interest income divided by revenue or total income. Lower is better for halal compliance.">
                          <span className="cursor-help underline decoration-dotted">
                            Interest income
                          </span>
                        </Tooltip>
                      </th>
                      <th className="px-3 py-1">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(result?.frameworks ?? []).map((r, idx) => (
                      <tr
                        key={`${r.framework}-${idx}`}
                        className="rounded-xl bg-slate-50 text-sm text-slate-800"
                      >
                        <td className="px-3 py-3 font-medium">{r.framework}</td>
                        <td className="px-3 py-3">
                          <Badge color={verdictColor(r.verdict)}>
                            {verdictLabel(r.verdict)}
                          </Badge>
                        </td>
                        <td className="px-3 py-3">
                          <div className="w-36">
                            <div className="h-2 w-full overflow-hidden rounded-full bg-white">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  r.confidence >= 0.8
                                    ? "bg-emerald-500"
                                    : r.confidence >= 0.55
                                      ? "bg-amber-500"
                                      : "bg-rose-500",
                                )}
                                style={{
                                  width: `${Math.max(0, Math.min(1, r.confidence)) * 100}%`,
                                }}
                              />
                            </div>
                            <div className="mt-1 text-xs text-slate-500">
                              {Math.round(r.confidence * 100)}%
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs">
                          {formatPct(r.debtRatio)}
                        </td>
                        <td className="px-3 py-3 font-mono text-xs">
                          {formatPct(r.interestIncomeRatio)}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-600">
                          {r.notes ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-12">
            <Card title="AI Explanation">
              <p className="text-sm leading-relaxed text-slate-700">
                {result?.explanation ??
                  "Run a screening to see an explanation here."}
              </p>
            </Card>
          </div>

          <div className="lg:col-span-12">
            <Card title="Debate Mode">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="mb-2 text-sm font-semibold text-emerald-900">
                    Why Halal
                  </div>
                  {result?.debate?.whyHalal && result.debate.whyHalal.length > 0 ? (
                    <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-emerald-950/90">
                      {result.debate.whyHalal.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm leading-relaxed text-emerald-950/90">
                      Awaiting debate response from API.
                    </p>
                  )}
                </div>
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
                  <div className="mb-2 text-sm font-semibold text-rose-900">
                    Why Not
                  </div>
                  {result?.debate?.whyNot && result.debate.whyNot.length > 0 ? (
                    <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-rose-950/90">
                      {result.debate.whyNot.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm leading-relaxed text-rose-950/90">
                      Awaiting debate response from API.
                    </p>
                  )}
                </div>
              </div>
            </Card>
          </div>
        </div>

        <footer className="mt-10 text-xs text-slate-500">
          Calls go through Next.js route handlers under{" "}
          <span className="font-mono">/app/api/*</span>.
        </footer>
      </div>
    </main>
  );
}

