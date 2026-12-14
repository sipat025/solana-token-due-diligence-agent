# Solana Token Due-Diligence Agent

An AI agent that writes a short, fully-sourced due-diligence memo for any
Solana token — verdict, risk flags, price, DEX pool liquidity, holders, SPL
security (mint/freeze authority, honeypot), and ecosystem peers — plus a
scout that surfaces new Solana pools worth a closer look. **Every number in
the memo links back to the exact CoinGecko endpoint it came from**, with the
fetch time and a LIVE / LIVE-SNAPSHOT / MOCK label. No number without an
origin.

Built for the **Superteam Long Tail hackathon, AI Agents track** (CoinGecko
data). Data by [CoinGecko](https://www.coingecko.com). This tool summarises
due-diligence signals; it is not financial advice.

![Memo for Jupiter from live CoinGecko data](docs/screenshots/01-memo-jupiter-live.png)

## Quick start

Requires Node.js ≥ 20. No dependencies, nothing to install.

```bash
cp .env.example .env   # put your own CoinGecko API key in .env
npm start              # web UI + API at http://localhost:3000
npm run memo           # CLI memo (default: Jupiter)
node src/index.js <solana-mint-address>   # any mint, live mode
npm run scout          # scan new Solana pools
npm test               # 11 tests, incl. property-based tests
```

Three data modes, always labelled in the UI and in every memo:

| Mode | When | What you see |
|---|---|---|
| `LIVE` | `COINGECKO_API_KEY` set in `.env` | Fresh CoinGecko Pro API calls, server-side only; the key never reaches the browser |
| `LIVE-SNAPSHOT` | No key | Real API responses captured 14 Dec 2026 (`data/live-snapshot.json`), shown with their original fetch timestamps |
| `MOCK` | No key, no snapshot | Clearly-labelled illustrative data so the demo still runs |

Never commit a real key: `.env` is git-ignored and `.env.example` ships empty.

## How it works

```
token id / Solana mint ─▶ src/agent.js ─▶ src/coingecko-client.js ─▶ CoinGecko Pro API
                              │                    (live / snapshot / mock)
                              ▼
                         src/memo.js  transparent rules ─▶ verdict + flags
                              │
                    src/server.js (UI + JSON API) · src/index.js (CLI)
```

1. Give the agent a CoinGecko coin id or any Solana mint address. In live
   mode a mint is resolved to a coin via `GET /coins/solana/contract/{address}`
   (verified live 13 Dec 2026: Jupiter's mint resolves to
   `jupiter-exchange-solana`). Mint addresses are shape-checked first
   (base58, 32–44 chars, `src/solana.js`).
2. The agent fetches market, pool, holder/security and peer data in parallel.
3. `src/memo.js` applies transparent, auditable rules (below) and writes the
   memo. The same pipeline serves the web UI, the JSON API
   (`/api/memo`, `/api/scout`, `/api/health`) and the CLI.

### Verdict rules (no black box)

Flags are raised for: top-pool liquidity < $50k · only one pool · < 1,000
holders · mint authority still active (supply can be inflated) · freeze
authority still active (balances can be frozen) · honeypot detected ·
top-10 holders own > 50% of supply · 24h volume < 1% of market cap ·
price down > 30% in 7 days · oldest pool < 7 days.

0 flags → `LAYAK DILIHAT` (worth a closer look) · 1–2 → `HATI-HATI`
(be careful) · 3+ → `HINDARI DULU` (avoid for now). Every flag is listed
with its reason; the verdict is a pure function of the flag count
(property-tested).

## CoinGecko — the core data source

Pro API, base `https://pro-api.coingecko.com/api/v3`, auth header
`x-cg-pro-api-key`. All market and onchain figures come from CoinGecko;
nothing is scraped or invented.

| Memo section | CoinGecko endpoint |
|---|---|
| Price & market | `GET /coins/markets?vs_currency=usd&ids={id}&price_change_percentage=24h,7d` |
| Mint → coin identity | `GET /coins/solana/contract/{address}` |
| Pool liquidity | `GET /onchain/networks/solana/tokens/{address}/pools` |
| Holders & SPL security | `GET /onchain/networks/solana/tokens/{address}/info` |
| Ecosystem peers | `GET /coins/markets?vs_currency=usd&ids=raydium,pyth-network,jito-governance-token` |
| New-pool scout | `GET /onchain/networks/solana/new_pools` |

Field shapes were verified against the live Analyst API on 12–13 Dec 2026
and normalised in `src/coingecko-client.js`: pool `reserve_in_usd` arrives
as a string (or null for brand-new pools), 24h pool volume is at
`volume_usd.h24`, the DEX id is at `relationships.dex.data.id`, token
`holders` is an object (`count` + `distribution_percentage.top_10`)
alongside `mint_authority` / `freeze_authority` / `is_honeypot`, and the
24h/7d change fields need `price_change_percentage=24h,7d` to appear.
One design note: peers are a curated Solana-ecosystem set, because the raw
`solana-ecosystem` category top-10 is dominated by bridged stablecoins
(verified live 13 Dec 2026), which makes a meaningless median.

Example live memo (Jupiter, 13 Dec 2026): verdict **HATI-HATI** — price
$0.201839, market cap $669.8M, top pool $1.38M (JUP/SOL @ meteora, 20
pools), 824,427 holders, mint/freeze authority off — flagged only for
holder concentration (top-10 hold 64.7% of supply).

![New-pool scout on live data](docs/screenshots/02-scout-pool-baru.png)

## Solana — how it is used

Solana is the chain covered end to end: tokens are identified by their SPL
mint address, liquidity comes from Solana DEX pools (Raydium, Orca,
Meteora, Pump.fun, …) via CoinGecko's onchain endpoints with network id
`solana`, and the security section reads SPL mint/freeze authority and
honeypot status. The scout watches newly created Solana pools and queues
the ones above a $50k liquidity floor for the next memo. No wallet is
connected and nothing is signed — this is read-only due diligence.

## Disclosure: what is new in this project

Per the hackathon rules on prior work:

| Part | Status |
|---|---|
| "Token Radar" — earlier dashboard (226-row board, 40-token watchlist) | **Prior foundation, not judged here.** It only supplies candidate token names/context. |
| Due-diligence agent: CoinGecko client, per-token sourced memo, transparent verdict rules | **New, built from 12 Dec 2026** for this hackathon. This is the submission. |
| New-pool scout, web UI, CLI, live-snapshot mode, tests | **New, built 12–13 Dec 2026.** |

All market figures come fresh from the CoinGecko API (or the labelled
snapshot of it); no foundation numbers are presented as market facts.

## Screenshots

1. `docs/screenshots/01-memo-jupiter-live.png` — Jupiter memo, live data
2. `docs/screenshots/02-scout-pool-baru.png` — new-pool scout, live data
3. `docs/screenshots/03-memo-mobile.png` — memo on a phone-width screen

## Limitations

- The snapshot covers one demo token (Jupiter) plus the scout list; any
  other token needs live mode with your own key.
- Holder concentration and security flags are only as good as CoinGecko's
  token-info coverage; `is_honeypot: unknown` is shown as unknown, never
  guessed.
- The verdict rules are deliberately simple and transparent, not a risk
  model. A clean memo is not a buy signal.

## License

To be chosen by the repository owner before public release.

---

*Market and onchain data by CoinGecko. Built for the Superteam Long Tail
hackathon (AI Agents track), December 2026.*
