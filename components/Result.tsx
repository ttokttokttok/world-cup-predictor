import type { PredictResponse } from "./types";

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function Result({ data }: { data: PredictResponse }) {
  const { a, b, prediction: p, evidence } = data;
  const win = p.favored === "a" ? a : b;
  const lose = p.favored === "a" ? b : a;
  const winPct = p.favored === "a" ? p.probA : p.probB;

  return (
    <div className="mt-8 space-y-6">
      {/* Verdict */}
      <section className="rounded-2xl border border-border bg-card p-6 text-center shadow-xl">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          {p.confidence === "strong" ? "Strong call" : p.confidence === "likely" ? "Likely" : "Slight lean"}
        </p>
        <div className="mt-2 flex items-center justify-center gap-3 text-4xl font-bold">
          <span className="text-5xl">{win.flag}</span>
          <span>{win.name}</span>
        </div>
        <p className="mt-1 text-6xl font-black text-primary tabular-nums">{pct(winPct)}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          to get the better of {lose.flag} {lose.name}
        </p>

        {/* Probability split bar */}
        <div className="mt-5">
          <div className="flex h-7 overflow-hidden rounded-full border border-border">
            <div
              className="grow flex items-center justify-start bg-primary pl-3 text-xs font-semibold text-primary-foreground"
              style={{ width: pct(p.probA) }}
            >
              {a.code} {pct(p.probA)}
            </div>
            <div
              className="grow flex items-center justify-end bg-accent pr-3 text-xs font-semibold text-primary-foreground"
              style={{ width: pct(p.probB) }}
            >
              {pct(p.probB)} {b.code}
            </div>
          </div>
        </div>

        <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-relaxed text-card-foreground">
          {p.rationale}
        </p>
        <span className="mt-3 inline-block rounded-full bg-muted px-3 py-1 text-[11px] text-muted-foreground">
          {p.rationaleSource === "llm" ? "✨ AI-written rationale" : "Rule-based rationale"}
        </span>
      </section>

      {/* Signal breakdown */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          How we got here
        </h3>
        <div className="mt-4 space-y-4">
          {p.components.map((c) => (
            <div key={c.key}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{c.label}</span>
                <span className="text-xs text-muted-foreground">
                  {c.favors === "na"
                    ? "no data"
                    : c.favors === "even"
                      ? "even"
                      : `favors ${c.favors === "a" ? a.code : b.code} · ${c.weightPct}% of call`}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{c.detail}</p>
              <div className="mt-1.5 flex items-center gap-2 text-xs tabular-nums">
                <span className="w-10 text-right text-muted-foreground">{fmt(c.a)}</span>
                <div className="relative h-2 flex-1 rounded-full bg-muted">
                  <div
                    className={`absolute inset-y-0 rounded-full ${c.favors === "b" ? "right-1/2 bg-accent" : "left-1/2 bg-primary"}`}
                    style={{ width: `${Math.min(50, c.weightPct / 2)}%` }}
                  />
                  <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
                </div>
                <span className="w-10 text-muted-foreground">{fmt(c.b)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* News */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          What the press is saying
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {evidence.news.slice(0, 6).map((n, i) => (
            <a
              key={i}
              href={n.url || "#"}
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg border border-border bg-background/40 p-3 transition hover:border-primary"
            >
              <span className="text-xs text-primary">{n.team}</span>
              <p className="mt-0.5 line-clamp-2 text-sm font-medium">{n.title}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{n.snippet}</p>
            </a>
          ))}
          {!evidence.news.length && (
            <p className="text-sm text-muted-foreground">No headlines found.</p>
          )}
        </div>
      </section>

      {/* Reddit chatter */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Fan chatter on Reddit
        </h3>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {evidence.reddit.slice(0, 6).map((r, i) => (
            <a
              key={i}
              href={r.url || "#"}
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg border border-border bg-background/40 p-3 transition hover:border-accent"
            >
              <span className="text-xs text-accent">{r.community || "r/soccer"}</span>
              <p className="mt-0.5 line-clamp-2 text-sm font-medium">{r.title}</p>
            </a>
          ))}
          {!evidence.reddit.length && (
            <li className="text-sm text-muted-foreground">No recent posts found.</li>
          )}
        </ul>
      </section>
    </div>
  );
}

function fmt(v: number | null): string {
  if (v == null) return "—";
  if (Math.abs(v) < 2) return v.toFixed(2);
  return Math.round(v).toString();
}
