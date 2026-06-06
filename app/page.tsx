"use client";

import { useEffect, useState } from "react";
import { TEAMS } from "@/lib/teams";
import { Result } from "@/components/Result";
import type { PredictResponse } from "@/components/types";

const STAGES = [
  "Scraping recent form, news & odds — apify/google-search-scraper",
  "Reading fan chatter on r/soccer — trudax/reddit-scraper-lite",
  "Blending the signals into a forecast…",
];

export default function Page() {
  const [a, setA] = useState("BRA");
  const [b, setB] = useState("ARG");
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [data, setData] = useState<PredictResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // March the loading stages forward for feedback while the scrapers run.
  useEffect(() => {
    if (!loading) return;
    setStage(0);
    const id = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 6000);
    return () => clearInterval(id);
  }, [loading]);

  async function run() {
    if (a === b) {
      setError("Pick two different teams.");
      return;
    }
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ a, b }),
      });
      const json = (await res.json()) as PredictResponse;
      if (!res.ok || json.error) throw new Error(json.error || "Prediction failed.");
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <header className="text-center">
        <div className="text-5xl">🏆</div>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
          World Cup 2026 Predictor
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
          Pick a matchup and get an AI forecast built from live signal — recent form, the
          pundit & odds lean, and fan chatter — scraped on the spot with Apify.
        </p>
      </header>

      {/* Matchup picker */}
      <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl border border-border bg-card p-5">
        <TeamSelect value={a} onChange={setA} />
        <span className="text-sm font-bold text-muted-foreground">VS</span>
        <TeamSelect value={b} onChange={setB} />
      </div>

      <button
        onClick={run}
        disabled={loading}
        className="mt-4 w-full rounded-xl bg-primary py-3.5 text-base font-bold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
      >
        {loading ? "Forecasting…" : "Predict the result"}
      </button>

      {error && (
        <p className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
          {error}
        </p>
      )}

      {loading && (
        <div className="mt-8 space-y-3 rounded-2xl border border-border bg-card p-6">
          {STAGES.map((label, i) => (
            <div key={i} className="flex items-center gap-3 text-sm">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  i < stage ? "bg-primary" : i === stage ? "bg-accent shimmer" : "bg-muted"
                }`}
              />
              <span className={i <= stage ? "text-card-foreground" : "text-muted-foreground"}>
                {label}
              </span>
            </div>
          ))}
          <p className="pt-1 text-xs text-muted-foreground">
            Live scrapes take ~30–90s. Results are cached for repeat matchups.
          </p>
        </div>
      )}

      {data && <Result data={data} />}

      <footer className="mt-12 border-t border-border pt-6 text-center text-xs text-muted-foreground">
        {data?.prediction.sources && (
          <p className="mb-2">
            Signals this run:{" "}
            {(["search", "reddit"] as const)
              .map((k) => `${k} ${data.prediction.sources[k] ? "✓" : "✕"}`)
              .join(" · ")}
            {data.cached ? " · cached" : ""}
          </p>
        )}
        <p>
          Built on{" "}
          <a className="text-primary hover:underline" href="https://apify.com" target="_blank" rel="noreferrer">
            Apify
          </a>{" "}
          · apify/google-search-scraper · trudax/reddit-scraper-lite
        </p>
        <p className="mt-1">A probabilistic demo — not betting advice.</p>
      </footer>
    </main>
  );
}

function TeamSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl border border-border bg-background px-3 py-3 text-center text-base font-semibold outline-none focus:border-primary"
    >
      {TEAMS.map((t) => (
        <option key={t.code} value={t.code}>
          {t.flag} {t.name}
        </option>
      ))}
    </select>
  );
}
