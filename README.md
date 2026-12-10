# Alerta Solana

**Native Android app (Expo), no web deploy.** Companion web apps from the same Long Tail submission: [Swap Guard](https://longtail-swap-guard.vercel.app) · [Pool Radar](https://longtail-pool-radar.vercel.app) · [DD Agent](https://longtail-dd-agent.vercel.app) · [Carteira em Meticais](https://carteira-em-meticais.vercel.app)

**Smart alerts for long-tail Solana tokens, on your Seeker.**
Follow any Solana token (search by name or paste a mint), set a % price move, liquidity-drop, volume-spike or new-pool alert, and get a local notification that tells you *why* it fired. Tap it to open a detail screen with a chart, the pools, and an on-chain safety check (mint / freeze authority). Connect your wallet (read-only, via Mobile Wallet Adapter) to auto-follow what you already hold.

Built for the **Superteam × CoinGecko "Long Tail" — Seeker Mobile Apps** track. Native Android app, Expo (React Native + TypeScript).

> Data by **CoinGecko** (CoinGecko onchain API / GeckoTerminal). Attribution is shown on every data screen.

---

## Features

| | |
|---|---|
| 🔎 Token search | Name, symbol or mint address → distinct Solana tokens ranked by liquidity |
| 🔔 4 alert types | **Price move** ±X% · **Liquidity drop** −X% (LP-pull / rug warning) · **Volume spike** X× hourly avg · **New pools** |
| 📲 Local notifications | `expo-notifications`; title + reason, e.g. *"BONK liquidity −40% — Pool liquidity fell $100K → $60K. Possible LP pull"* |
| ⏱ Background checks | `expo-background-task` (Android WorkManager, ~15 min, OS decides exact time) + pull-to-refresh "check now" |
| 📈 Detail screen | 24H / 7D / 30D line chart from pool OHLCV, liquidity, 1h/24h volume, top pools |
| 🛡 On-chain safety | Mint authority & freeze authority read straight from Solana RPC |
| 👛 Wallet auto-follow | Mobile Wallet Adapter `authorize` (address only, **no signing**) → SPL + Token-2022 balances → follow |
| 🔑 Bring-your-own key | CoinGecko Pro/Demo key from `.env` or pasted in Settings (stored on device); falls back to keyless GeckoTerminal |

## How Coingecko API is used

All market data goes through one client: [`src/api/coingecko.ts`](src/api/coingecko.ts).

**Provider order** (per request, automatic fallback):
1. **CoinGecko Pro onchain API** — `https://pro-api.coingecko.com/api/v3/onchain/...` with header `x-cg-pro-api-key` (or the Demo plan: `https://api.coingecko.com/api/v3/onchain/...` with `x-cg-demo-api-key`).
2. **Public GeckoTerminal API** — `https://api.geckoterminal.com/api/v2/...` (no key, ~30 calls/min). Used when no key is set or the keyed call fails (except 404).

Both return the same JSON:API shape, so a single parser handles both.

| Endpoint | Used for |
|---|---|
| `GET /search/pools?query={q}&network=solana&include=base_token,quote_token` | Token search (pools collapsed to distinct tokens, exact symbol matches first, then by liquidity) |
| `GET /networks/solana/tokens/{mint}` | Token name/symbol/logo/price (follow + wallet auto-follow; 404 = not indexed → skipped) |
| `GET /networks/solana/tokens/{mint}/pools?include=dex` | **The alert snapshot** — 1 call per token: price (from the deepest pool, base *or* quote side), summed liquidity (`reserve_in_usd`), 1h/24h volume, 1h/24h price change, pool list + `pool_created_at` for new-pool detection |
| `GET /networks/solana/pools/{pool}/ohlcv/{hour\|day}?aggregate=&limit=` | Detail-screen chart (24H hourly, 7D 4-hourly, 30D daily) |

**Alert logic** ([`src/alerts/engine.ts`](src/alerts/engine.ts), pure & unit-tested): each followed token keeps a baseline (price & liquidity at follow time / last alert). Price move = change vs baseline; liquidity drop = drop vs the highest liquidity seen since the last alert; volume spike = last-hour volume ≥ X × (24h volume / 24) and ≥ $5K; new pool = pool address not seen before, created after following. Per-type cooldowns prevent spam. When no key is set, checks are spaced ~2 s apart to respect the public rate limit.

**Key handling:** the key is read from `EXPO_PUBLIC_CG_API_KEY` (`.env`, git-ignored — see `.env.example`) or entered in **Settings** (saved in AsyncStorage on the device, overrides env). It is never committed. Note: `EXPO_PUBLIC_*` values are inlined into the JS bundle, so for a public release prefer the in-app key field or a proxy.

**Attribution:** a "Data by CoinGecko" link (to coingecko.com/en/api) is on the watchlist, search, token and settings screens; it adds "(GeckoTerminal public API)" when that fallback served the data.

## How Solana is used

- **Mobile Wallet Adapter** ([`src/solana/wallet.ts`](src/solana/wallet.ts)) — `@solana-mobile/mobile-wallet-adapter-protocol` `transact()` → `wallet.authorize({ chain: 'solana:mainnet', identity })`. Works with Seeker's Seed Vault wallet and any MWA wallet (Phantom, Solflare, …). We only read the returned public address (base64 → base58). **No `signTransactions`, no `signMessages`, no transactions — read-only.**
- **Holdings → auto-follow** ([`src/solana/rpc.ts`](src/solana/rpc.ts)) — JSON-RPC `getTokenAccountsByOwner` (jsonParsed) for both the SPL Token program (`TokenkegQ…VQ5DA`) and Token-2022 (`TokenzQd…xuEb`); NFTs (decimals 0) and zero balances skipped; top 15 tokens that CoinGecko indexes are followed and tagged "wallet".
- **Mint safety check** — JSON-RPC `getAccountInfo` (jsonParsed) on the mint: shows whether **mint authority** (supply can still be inflated) and **freeze authority** (your tokens can be frozen) are still active, plus program and decimals. Long-tail tokens are where this matters most.
- No web3.js dependency: plain `fetch` JSON-RPC. RPC URL configurable via `EXPO_PUBLIC_SOLANA_RPC_URL` (public mainnet RPC is rate-limited; a Helius/Triton/QuickNode URL is recommended).

## Project layout

```
App.tsx                     tiny stack navigator + notification-tap → token screen
index.ts                    registers the background task, then the app
src/config.ts               env config (EXPO_PUBLIC_*)
src/api/coingecko.ts        CoinGecko Pro/Demo → GeckoTerminal client (pure TS, runs in Node too)
src/alerts/engine.ts        pure alert evaluation
src/alerts/runCheck.ts      one check pass: fetch → evaluate → notify → persist
src/background.ts           expo-task-manager + expo-background-task
src/notifications.ts        channel, permission, local notifications
src/solana/rpc.ts           mint info, wallet token accounts (fetch JSON-RPC)
src/solana/wallet.ts        Mobile Wallet Adapter (read-only authorize)
src/storage.ts              AsyncStorage: follows, alert log, settings
src/ui/…                    screens: Watchlist, Search, Token detail, Settings
scripts/test-engine.mjs     unit tests for the alert engine
scripts/test-api.mjs        live calls: CoinGecko/GeckoTerminal + Solana RPC
```

## Run & test

Requirements: Node ≥ 22.18 (scripts use Node's built-in TypeScript stripping), npm.

```bash
npm install
cp .env.example .env          # optional: add your CoinGecko key
npm run typecheck             # tsc --noEmit
npm run test:engine           # alert engine unit tests
npm run test:api              # live data + RPC calls
npx expo export --platform android   # JS bundle sanity check
```

> The app uses native modules (Mobile Wallet Adapter, background task), so it does **not** run in Expo Go. Use an EAS build (below) or `npx expo run:android` with Android Studio.

## Build the APK with EAS (you run this)

```bash
npm install -g eas-cli
eas login                      # free Expo account
eas init                       # links the project, writes extra.eas.projectId to app.json (first time only)
# optional: make the CoinGecko key available to the cloud build
eas env:create --name EXPO_PUBLIC_CG_API_KEY --value "CG-xxxx" --environment preview --visibility sensitive
eas env:create --name EXPO_PUBLIC_CG_API_PLAN --value "pro" --environment preview
eas build -p android --profile preview
```

The `preview` profile in `eas.json` builds an installable **.apk** (internal distribution). When it finishes, EAS prints a link/QR — open it on the Seeker (or any Android phone), download and install (allow "install unknown apps"). Without a key the app still works on the public GeckoTerminal API.

First launch: allow notifications → **+ Add** a token → open it, adjust thresholds → **Settings → Connect wallet** to auto-follow holdings → **Enable alerts** to schedule background checks. Use **Send test notification** on a token to demo the notification flow instantly.

## Known limits

- Background timing is controlled by Android (WorkManager, min ~15 min; may be delayed by battery optimisation). Pull-to-refresh runs a check immediately.
- Keyless GeckoTerminal is rate-limited (~30 req/min per IP); add a CoinGecko key for many tokens.
- Data is read-only; the app never trades or signs.

## License

MIT — see [LICENSE](LICENSE).
