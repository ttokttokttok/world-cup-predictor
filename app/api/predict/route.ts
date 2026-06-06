import { teamByCode } from "@/lib/teams";
import { gatherSignals } from "@/lib/apify";
import { predict, withRationale } from "@/lib/predict";

export const runtime = "nodejs";
export const maxDuration = 300;

// Cache results per matchup so repeated demo clicks don't re-scrape (and re-bill).
const CACHE = new Map<string, { at: number; data: unknown }>();
const TTL_MS = 1000 * 60 * 30; // 30 min

export async function POST(req: Request) {
  if (!process.env.APIFY_TOKEN) {
    return Response.json({ error: "APIFY_TOKEN is not set on the server." }, { status: 500 });
  }
  const body = (await req.json().catch(() => ({}))) as { a?: string; b?: string };
  const a = teamByCode(String(body.a ?? ""));
  const b = teamByCode(String(body.b ?? ""));
  if (!a || !b || a.code === b.code) {
    return Response.json({ error: "Pick two different teams." }, { status: 400 });
  }

  const key = [a.code, b.code].sort().join("-");
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) {
    return Response.json({ ...(hit.data as object), cached: true });
  }

  try {
    const signals = await gatherSignals(a, b);
    const base = predict(a, b, signals);
    const prediction = await withRationale(a, b, signals, base);
    const data = {
      a,
      b,
      prediction,
      evidence: { news: signals.news, reddit: signals.reddit },
    };
    CACHE.set(key, { at: Date.now(), data });
    return Response.json(data);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Prediction failed." },
      { status: 502 },
    );
  }
}
