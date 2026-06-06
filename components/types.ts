import type { Team } from "@/lib/teams";
import type { Prediction } from "@/lib/predict";
import type { NewsItem, RedditItem } from "@/lib/apify";

export type PredictResponse = {
  a: Team;
  b: Team;
  prediction: Prediction;
  evidence: { news: NewsItem[]; reddit: RedditItem[] };
  cached?: boolean;
  error?: string;
};
