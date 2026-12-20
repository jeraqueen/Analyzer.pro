# Analyzer Pro

## The only supported app

Analyzer Pro has one supported interface: the **black-and-red Updates app** served by the Cloudflare Worker at:

`https://analyzer-pro.fx77.workers.dev/api/home`

Use that route as the single canonical app entry point. The Worker also serves its matching PWA manifest, icon, market-data endpoints, scanner, calendar, Gemini assistant, and cTrader connection endpoints under `/api/`.

The root URL and `/index.html` redirect to the canonical red app route. Legacy standalone dashboards, old Pages frontend files, and the old Pages analysis function have been removed from this repository. Do not restore or deploy a second frontend.

## Current architecture

- `worker.js`: the single active application and API implementation. The black-and-red app HTML is served at `/api/home`.
- `wrangler.jsonc`: deploys the `analyzer-pro` Cloudflare Worker and retains the required static-assets binding directory.
- `public/`: intentionally contains no legacy frontend. Keep the directory available for Wrangler's assets configuration; do not add a second `index.html`.
- `mt5-bot/`: separate MT5 bot source and test files.
- `research/`: strategy research notes.

## Deployment

Push changes to `main` to run the GitHub Actions deployment workflow. It validates `worker.js` and checks that the canonical red app routes are present before deploying the Worker.

Keep the existing Cloudflare Worker and its bindings. Do not create another Worker, Pages project, or parallel app deployment for the abandoned interface.

## Free-only operating constraint

Keep the project on free services and free API tiers where available. Do not introduce subscriptions, paid market-data feeds, paid APIs, paid VPS services, or recurring infrastructure costs without explicit approval.

## Trading safety

Analyzer Pro is an analysis aid, not a guarantee of profitable trades. Verify prices, spreads, contract specifications, and risk before acting. Never treat a generated signal as a guaranteed instruction to trade.
