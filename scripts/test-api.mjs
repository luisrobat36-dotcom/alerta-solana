// Live data test against CoinGecko onchain (if a key is set) or public GeckoTerminal, plus Solana RPC.
// Run: node --env-file-if-exists=.env scripts/test-api.mjs   (Node >= 22.18)
import { OnchainClient } from '../src/api/coingecko.ts';
import { envConfig } from '../src/config.ts';
import { getMintInfo, getWalletTokens } from '../src/solana/rpc.ts';
import { evaluate, initialState, DEFAULT_RULE, fmtUsd } from '../src/alerts/engine.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const cfg = envConfig();
const client = new OnchainClient(cfg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const step = async (name, fn) => {
  for (let i = 0; i < 4; i++) {
    try {
      const out = await fn();
      console.log(`✔ ${name}${name.startsWith('RPC') ? ' [solana rpc]' : ` [${client.lastSource}]`}`, out);
      return true;
    } catch (e) {
      if (e?.status === 429 && i < 3) { console.log(`  429 on ${name}, retrying in 20s…`); await sleep(20_000); continue; }
      console.log(`✘ ${name}:`, e?.message ?? e);
      return false;
    }
  }
};
console.log('key configured:', cfg.cgApiKey ? `yes (${cfg.cgPlan})` : 'no -> GeckoTerminal public API');
let snap;
const results = [
  await step('search "bonk"', async () => (await client.searchTokens('bonk')).slice(0, 3).map((t) => `${t.symbol} ${t.address} liq ${fmtUsd(t.reserveUsd)}`)),
  await step('token meta', async () => { const m = await client.getTokenMeta(BONK); return `${m.name} (${m.symbol}) ${fmtUsd(m.priceUsd ?? 0)}`; }),
  await step('snapshot (pools)', async () => { snap = await client.getSnapshot(BONK); return `price ${fmtUsd(snap.priceUsd)} liq ${fmtUsd(snap.reserveUsd)} vol1h ${fmtUsd(snap.volumeH1)} vol24h ${fmtUsd(snap.volumeH24)} pools ${snap.pools.length} top ${snap.topPool}`; }),
  await step('ohlcv (top pool, hourly)', async () => { const c = await client.getOhlcv(snap.topPool, 'hour', 1, 24); return `${c.length} candles, last close ${fmtUsd(c.at(-1)?.[4] ?? 0)}`; }),
  await step('engine on live snapshot', async () => { const s = initialState(snap); const { triggers } = evaluate('BONK', DEFAULT_RULE, { ...s, baselinePrice: snap.priceUsd * 0.8 }, snap); return triggers.map((t) => t.title); }),
  await step('RPC mint authority', async () => { const m = await getMintInfo(cfg.solanaRpcUrl, BONK); return `mintAuthority=${m.mintAuthority} freeze=${m.freezeAuthority} program=${m.program}`; }),
  await step('RPC wallet tokens (sample wallet)', async () => { const h = await getWalletTokens(cfg.solanaRpcUrl, '5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9'); return `${h.length} fungible holdings`; }),
];
console.log(results.every(Boolean) ? '\nALL LIVE CHECKS PASSED' : '\nSOME CHECKS FAILED');
