import { ApifyClient } from "apify-client";
import type { Team } from "./teams";

// One client, token strictly server-side.
const client = new ApifyClient({ token: process.env.APIFY_TOKEN });

export type NewsItem = { team: string; title: string; url: string; snippet: string };
export type RedditItem = { team: string; title: string; url: string; community: string };

export type TeamSignal = {
  formScore: number | null; // −1..1 sentiment from fresh news snippets
  oddsScore: number | null; // 0..1 share of "prediction" coverage that leans this way
  chatter: number | null; // reddit volume × title sentiment (no engagement counts in lite)
  postCount: number;
};

export type Signals = {
  a: TeamSignal;
  b: TeamSignal;
  news: NewsItem[];
  reddit: RedditItem[];
  sources: { search: boolean; reddit: boolean };
};

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&#32;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

function pickField<T = unknown>(obj: Record<string, unknown>, keys: string[]): T | undefined {
  for (const k of keys) if (obj[k] != null) return obj[k] as T;
  return undefined;
}

const POSITIVE = ["win", "won", "victory", "beat", "brilliant", "favourite", "favorite", "strong", "unbeaten", "topped", "advance", "qualify", "star", "in form", "thrash", "stunning", "dominant"];
const NEGATIVE = ["loss", "lost", "defeat", "injury", "injured", "crisis", "struggle", "knocked out", "eliminated", "out of", "doubt", "suspended", "poor", "shock", "humiliating", "fail"];

function sentiment(text: string): number {
  const t = text.toLowerCase();
  let s = 0;
  for (const w of POSITIVE) if (t.includes(w)) s += 1;
  for (const w of NEGATIVE) if (t.includes(w)) s -= 1;
  return s;
}

const countOccurrences = (haystack: string, needle: string) =>
  haystack.toLowerCase().split(needle.toLowerCase()).length - 1;

// ---- Google Search: three queries (A form, B form, A-vs-B prediction). One
// actor run yields three signals — recent form sentiment per team, the news
// feed, and a bookmaker/pundit "lean" from the prediction coverage. ----
async function runSearch(
  a: Team,
  b: Team,
): Promise<{ news: NewsItem[]; form: Record<string, number | null>; odds: Record<string, number | null> }> {
  const queries = [
    `${a.name} national football team recent form results June 2026`,
    `${b.name} national football team recent form results June 2026`,
    `${a.name} vs ${b.name} World Cup 2026 prediction who will win`,
  ].join("\n");

  const run = await client.actor("apify/google-search-scraper").call(
    { queries, maxPagesPerQuery: 1, resultsPerPage: 8, saveHtml: false },
    { timeout: 150 },
  );
  const { items } = await client.dataset(run.defaultDatasetId).listItems();

  const news: NewsItem[] = [];
  const formAcc: Record<string, { sum: number; n: number }> = {
    [a.name]: { sum: 0, n: 0 },
    [b.name]: { sum: 0, n: 0 },
  };
  let oddsA = 0;
  let oddsB = 0;

  for (const raw of items as Record<string, unknown>[]) {
    const term = String((raw.searchQuery as Record<string, unknown>)?.term ?? raw.query ?? raw.term ?? "").toLowerCase();
    const isPrediction = term.includes(" vs ") || term.includes("prediction");
    const team = !isPrediction && term.includes(a.name.toLowerCase())
      ? a.name
      : !isPrediction && term.includes(b.name.toLowerCase())
        ? b.name
        : null;
    const organic = (pickField<unknown[]>(raw, ["organicResults", "results"]) ?? []) as Record<string, unknown>[];

    for (const r of organic.slice(0, 7)) {
      const title = String(pickField(r, ["title"]) ?? "");
      const snippet = String(pickField(r, ["description", "snippet", "text"]) ?? "");
      const url = String(pickField(r, ["url", "link"]) ?? "");
      if (!title) continue;
      const blob = `${title} ${snippet}`;

      if (isPrediction) {
        // Whoever the prediction coverage talks about more (and more positively) leans favorite.
        const mA = countOccurrences(blob, a.name) + Math.max(0, sentiment(blob)) * (blob.toLowerCase().includes(a.name.toLowerCase()) ? 1 : 0);
        const mB = countOccurrences(blob, b.name) + Math.max(0, sentiment(blob)) * (blob.toLowerCase().includes(b.name.toLowerCase()) ? 1 : 0);
        oddsA += mA;
        oddsB += mB;
      } else if (team) {
        formAcc[team].sum += sentiment(blob);
        formAcc[team].n += 1;
      }
      if (news.length < 8 && !isPrediction) news.push({ team: team ?? a.name, title, url, snippet });
    }
  }

  const form: Record<string, number | null> = {};
  for (const name of [a.name, b.name]) {
    const { sum, n } = formAcc[name];
    form[name] = n ? Math.max(-1, Math.min(1, sum / (n * 2))) : null;
  }
  const oddsTotal = oddsA + oddsB;
  const odds: Record<string, number | null> =
    oddsTotal > 0 ? { [a.name]: oddsA / oddsTotal, [b.name]: oddsB / oddsTotal } : { [a.name]: null, [b.name]: null };

  return { news, form, odds };
}

// ---- Reddit (lite): community chatter on r/soccer. The lite output has no
// vote/comment counts, so we score by volume × title sentiment. ----
async function runReddit(
  a: Team,
  b: Team,
): Promise<{ reddit: RedditItem[]; chatter: Record<string, number | null>; counts: Record<string, number> }> {
  const run = await client.actor("trudax/reddit-scraper-lite").call(
    {
      searches: [`${a.name} world cup`, `${b.name} world cup`],
      searchCommunityName: "soccer",
      searchPosts: true,
      searchComments: false,
      searchCommunities: false,
      searchUsers: false,
      sort: "top",
      time: "month",
      maxItems: 24,
      maxPostCount: 24,
      skipComments: true,
      skipUserPosts: true,
      skipCommunity: true,
      proxy: { useApifyProxy: true, apifyProxyGroups: ["RESIDENTIAL"] },
    },
    { timeout: 150 },
  );
  const { items } = await client.dataset(run.defaultDatasetId).listItems();

  const reddit: RedditItem[] = [];
  const acc: Record<string, { score: number; n: number }> = {
    [a.name]: { score: 0, n: 0 },
    [b.name]: { score: 0, n: 0 },
  };
  for (const raw of items as Record<string, unknown>[]) {
    if (raw.dataType && raw.dataType !== "post") continue;
    const title = decode(String(pickField(raw, ["title"]) ?? ""));
    if (!title) continue;
    const t = title.toLowerCase();
    const team = t.includes(a.name.toLowerCase()) ? a.name : t.includes(b.name.toLowerCase()) ? b.name : null;
    if (team) {
      acc[team].score += 1 + Math.max(0, sentiment(title)); // volume + positive lean
      acc[team].n += 1;
    }
    const url = String(pickField(raw, ["url"]) ?? "");
    const community = String(pickField(raw, ["communityName", "parsedCommunityName"]) ?? "");
    if (reddit.length < 12) reddit.push({ team: team ?? a.name, title, url, community });
  }
  const chatter: Record<string, number | null> = {};
  const counts: Record<string, number> = {};
  for (const name of [a.name, b.name]) {
    chatter[name] = acc[name].n ? acc[name].score : null;
    counts[name] = acc[name].n;
  }
  return { reddit, chatter, counts };
}

// Run both scrapers concurrently; tolerate individual failures.
export async function gatherSignals(a: Team, b: Team): Promise<Signals> {
  const [search, red] = await Promise.allSettled([runSearch(a, b), runReddit(a, b)]);

  const searchVal = search.status === "fulfilled" ? search.value : null;
  const redVal = red.status === "fulfilled" ? red.value : null;

  const mk = (name: string): TeamSignal => ({
    formScore: searchVal?.form[name] ?? null,
    oddsScore: searchVal?.odds[name] ?? null,
    chatter: redVal?.chatter[name] ?? null,
    postCount: redVal?.counts[name] ?? 0,
  });

  return {
    a: mk(a.name),
    b: mk(b.name),
    news: searchVal?.news ?? [],
    reddit: redVal?.reddit ?? [],
    sources: { search: !!searchVal, reddit: !!redVal },
  };
}
