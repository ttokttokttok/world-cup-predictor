# 🏆 World Cup 2026 Predictor

An AI match predictor for the 2026 World Cup. Pick two teams and get a forecast built
from **live signal scraped on the spot with [Apify](https://apify.com)** — recent form &
news, search momentum, and fan buzz — blended into a win probability with a transparent
breakdown.

It's one of the [Apify example apps](../README.md): a small, real, cloneable product that
shows what you can build on top of an Actor.

## How it works

```
pick Brazil vs Argentina
  → two Apify Actors run in parallel (server-side, your token stays secret):
       apify/google-search-scraper   recent form, news, and the pundit/odds lean
       trudax/reddit-scraper-lite    fan chatter on r/soccer
  → a deterministic model blends the signals into a win %
  → (optional) Claude writes the natural-language rationale
  → the UI renders the verdict + the evidence behind it
```

> **Why these two Actors?** Both run on a **free Apify plan**. (X/Twitter and Google
> Trends scrapers exist too — `apidojo/tweet-scraper` needs a paid plan and the Trends
> scraper is slow/flaky — so this demo uses the two reliable signals. Swapping more in is
> a few lines in `lib/apify.ts`.)

The prediction is **deterministic and transparent** — every signal's contribution is shown.
The Actors do the data work; the model just blends. If you add an `ANTHROPIC_API_KEY`, an
LLM writes the human rationale on top; without one, a rule-based rationale is used so the
app runs with just an Apify token.

## Run it locally

```bash
npm install
cp .env.example .env.local        # add your APIFY_TOKEN
npm run dev                        # → http://localhost:3001
```

Get a free Apify token at <https://console.apify.com/settings/integrations>.

## Deploy (Railway)

1. Push this folder to its own GitHub repo.
2. New Railway project → Deploy from repo.
3. Set env vars: `APIFY_TOKEN` (required), `ANTHROPIC_API_KEY` (optional).
4. Railway runs `npm run build` then `npm start`. It serves on `$PORT`.

## The stack

- **Next.js (App Router)** — one deployable; the page is static, the scraping happens in a
  server route so the Apify token never reaches the browser.
- **apify-client** — `client.actor(id).call(input)` → `client.dataset(...).listItems()`.
- **Tailwind v4** with an oklch token theme — no component library.

## Files

| Path | Role |
|------|------|
| `app/page.tsx` | The UI: matchup picker, staged loading, result. |
| `app/api/predict/route.ts` | Server route — runs the Actors, blends, caches per matchup. |
| `lib/apify.ts` | Runs both Actors concurrently and extracts signal (fault-tolerant). |
| `lib/predict.ts` | The deterministic blend + the optional LLM rationale. |
| `lib/teams.ts` | The team list. |
| `components/` | `Result` — the presentational pieces. |

> ⚠️ Actors are paid per run. This app caps items per run and caches results per matchup
> for 30 minutes. Watch your Apify usage if you expose it publicly.
