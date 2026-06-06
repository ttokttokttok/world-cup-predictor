import type { Team } from "./teams";
import type { Signals } from "./apify";

export type Component = {
  key: "form" | "odds" | "chatter";
  label: string;
  detail: string;
  a: number | null;
  b: number | null;
  favors: "a" | "b" | "even" | "na";
  weightPct: number; // share of the decision this signal carried
};

export type Prediction = {
  probA: number;
  probB: number;
  favored: "a" | "b";
  confidence: "leaning" | "likely" | "strong";
  components: Component[];
  rationale: string;
  rationaleSource: "llm" | "heuristic";
  sources: Signals["sources"];
};

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

// Normalize each present signal to a directional diff in [-1, 1] (positive = A).
function diff(a: number | null, b: number | null, kind: "ratio" | "delta"): number | null {
  if (a == null || b == null) return null;
  if (kind === "ratio") {
    const denom = Math.abs(a) + Math.abs(b);
    return denom < 1e-6 ? 0 : clamp((a - b) / denom, -1, 1);
  }
  return clamp((a - b) / 2, -1, 1); // form scores already live in [-1, 1]
}

const BASE_WEIGHTS = { form: 0.4, odds: 0.35, chatter: 0.25 };

export function predict(a: Team, b: Team, s: Signals): Omit<Prediction, "rationale" | "rationaleSource"> {
  const raw: { key: Component["key"]; label: string; detail: string; d: number | null; a: number | null; b: number | null }[] = [
    {
      key: "form",
      label: "Recent form & news",
      detail: "Sentiment of fresh Google results for each side",
      d: diff(s.a.formScore, s.b.formScore, "delta"),
      a: s.a.formScore,
      b: s.b.formScore,
    },
    {
      key: "odds",
      label: "Pundit & odds lean",
      detail: "How the prediction coverage leans (share of favorable mentions)",
      d: diff(s.a.oddsScore, s.b.oddsScore, "ratio"),
      a: s.a.oddsScore,
      b: s.b.oddsScore,
    },
    {
      key: "chatter",
      label: "Fan chatter on Reddit",
      detail: "Volume × sentiment of r/soccer posts (last month)",
      d: diff(s.a.chatter, s.b.chatter, "ratio"),
      a: s.a.chatter,
      b: s.b.chatter,
    },
  ];

  const present = raw.filter((r) => r.d != null);
  const totalW = present.reduce((sum, r) => sum + BASE_WEIGHTS[r.key], 0) || 1;

  let blend = 0;
  for (const r of present) blend += (BASE_WEIGHTS[r.key] / totalW) * (r.d as number);

  const probA = clamp(sigmoid(2.2 * blend), 0.12, 0.88);
  const probB = 1 - probA;
  const favored = probA >= probB ? "a" : "b";
  const margin = Math.abs(probA - 0.5);
  const confidence = margin > 0.28 ? "strong" : margin > 0.14 ? "likely" : "leaning";

  const components: Component[] = raw.map((r) => ({
    key: r.key,
    label: r.label,
    detail: r.detail,
    a: r.a,
    b: r.b,
    favors: r.d == null ? "na" : Math.abs(r.d) < 0.05 ? "even" : r.d > 0 ? "a" : "b",
    weightPct: r.d == null ? 0 : Math.round((BASE_WEIGHTS[r.key] / totalW) * 100),
  }));

  return { probA, probB, favored, confidence, components, sources: s.sources };
}

function heuristicRationale(a: Team, b: Team, p: Omit<Prediction, "rationale" | "rationaleSource">): string {
  const win = p.favored === "a" ? a : b;
  const winPct = Math.round((p.favored === "a" ? p.probA : p.probB) * 100);
  const drivers = p.components
    .filter((c) => c.favors === p.favored)
    .map((c) => c.label.toLowerCase());
  const driverText = drivers.length
    ? `driven by ${drivers.slice(0, 2).join(" and ")}`
    : "though the live signals are close";
  return `Our model gives ${win.flag} ${win.name} a ${winPct}% edge, ${driverText}. This is a ${p.confidence} call blended from live Google and Reddit signal — not a sure thing.`;
}

// Optional LLM polish. Only fires when ANTHROPIC_API_KEY is set; otherwise the
// deterministic rationale is used so the app works with just APIFY_TOKEN.
export async function withRationale(
  a: Team,
  b: Team,
  s: Signals,
  base: Omit<Prediction, "rationale" | "rationaleSource">,
): Promise<Prediction> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ...base, rationale: heuristicRationale(a, b, base), rationaleSource: "heuristic" };
  }
  try {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const facts = {
      matchup: `${a.name} vs ${b.name}`,
      modelProbability: { [a.name]: base.probA, [b.name]: base.probB },
      signals: base.components.map((c) => ({ signal: c.label, [a.name]: c.a, [b.name]: c.b, favors: c.favors })),
      headlines: s.news.slice(0, 6).map((n) => n.title),
    };
    const msg = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 200,
      messages: [
        {
          role: "user",
          content:
            "You are a football pundit. In 2–3 punchy sentences, explain this 2026 World Cup matchup prediction using ONLY the data below. " +
            "State the favored side and why, reference the strongest signals, and stay honest that it's a probabilistic read. Do not invent stats.\n\n" +
            JSON.stringify(facts, null, 2),
        },
      ],
    });
    const text = msg.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { text: string }).text)
      .join(" ")
      .trim();
    return { ...base, rationale: text || heuristicRationale(a, b, base), rationaleSource: text ? "llm" : "heuristic" };
  } catch {
    return { ...base, rationale: heuristicRationale(a, b, base), rationaleSource: "heuristic" };
  }
}
