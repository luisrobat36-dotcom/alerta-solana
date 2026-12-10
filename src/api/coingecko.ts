/**
 * Onchain market data client.
 *
 * Order of providers:
 *   1. CoinGecko Pro onchain API  (https://pro-api.coingecko.com/api/v3/onchain, header x-cg-pro-api-key)
 *      — or the Demo plan host (https://api.coingecko.com/api/v3/onchain, header x-cg-demo-api-key)
 *   2. Public GeckoTerminal API   (https://api.geckoterminal.com/api/v2) — keyless fallback, ~30 req/min
 *
 * Both speak the same JSON:API shape (GeckoTerminal is CoinGecko's onchain product), so one parser serves both.
 * Pure TypeScript with fetch only: runs in React Native and in Node (scripts/test-api.mjs).
 */
import type { AppConfig } from '../config.ts';
import type { Candle, DataSource, PoolInfo, SearchResult, TokenMeta, TokenSnapshot } from './types.ts';

const NETWORK = 'solana';
const GT_BASE = 'https://api.geckoterminal.com/api/v2';
const PRO_BASE = 'https://pro-api.coingecko.com/api/v3/onchain';
const DEMO_BASE = 'https://api.coingecko.com/api/v3/onchain';

export class ApiError extends Error {
  status: number;
  source: DataSource;
  constructor(status: number, message: string, source: DataSource) {
    super(message);
    this.status = status;
    this.source = source;
  }
}

type Json = any;

export interface CallResult<T> {
  data: T;
  source: DataSource;
}

const num = (v: unknown): number => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : 0;
};
const optNum = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : undefined;
};
/** "solana_ABC" -> "ABC" */
const stripNet = (id?: string) => (id ? id.replace(/^solana_/, '') : '');

export class OnchainClient {
  lastSource: DataSource | null = null;
  private cfg: AppConfig;
  private fetchImpl: typeof fetch;
  constructor(cfg: AppConfig, fetchImpl?: typeof fetch) {
    this.cfg = cfg;
    this.fetchImpl = fetchImpl ?? ((input, init) => fetch(input, init));
  }

  private async getJson(path: string): Promise<CallResult<Json>> {
    const attempts: { base: string; headers: Record<string, string>; source: DataSource }[] = [];
    if (this.cfg.cgApiKey) {
      if (this.cfg.cgPlan === 'pro') {
        attempts.push({ base: PRO_BASE, headers: { 'x-cg-pro-api-key': this.cfg.cgApiKey }, source: 'coingecko-pro' });
      } else {
        attempts.push({ base: DEMO_BASE, headers: { 'x-cg-demo-api-key': this.cfg.cgApiKey }, source: 'coingecko-demo' });
      }
    }
    attempts.push({ base: GT_BASE, headers: {}, source: 'geckoterminal' });

    let lastErr: unknown;
    for (const a of attempts) {
      try {
        const res = await this.fetchImpl(a.base + path, {
          headers: { accept: 'application/json', ...a.headers },
        });
        if (!res.ok) {
          const body = await res.text().catch(() => '');
          throw new ApiError(res.status, `${a.source} ${res.status}: ${body.slice(0, 160)}`, a.source);
        }
        const data = await res.json();
        this.lastSource = a.source;
        return { data, source: a.source };
      } catch (e) {
        lastErr = e;
        // 404 from the keyed API means "not found", no point retrying elsewhere
        if (e instanceof ApiError && e.status === 404) throw e;
      }
    }
    throw lastErr;
  }

  /** Search Solana pools by name/symbol/mint and collapse them into distinct tokens. */
  async searchTokens(query: string): Promise<SearchResult[]> {
    const q = encodeURIComponent(query.trim());
    const { data } = await this.getJson(`/search/pools?query=${q}&network=${NETWORK}&include=base_token,quote_token`);
    const included: Record<string, Json> = {};
    for (const inc of data.included ?? []) included[inc.id] = inc;
    const byMint = new Map<string, SearchResult>();
    for (const p of data.data ?? []) {
      const baseId = p.relationships?.base_token?.data?.id;
      const quoteId = p.relationships?.quote_token?.data?.id;
      // If the user pasted a mint that is the quote side, follow the quote token.
      const pickQuote = stripNet(quoteId) === query.trim();
      const tokId = pickQuote ? quoteId : baseId;
      const tok = included[tokId]?.attributes;
      const mint = tok?.address ?? stripNet(tokId);
      if (!mint) continue;
      const reserve = num(p.attributes?.reserve_in_usd);
      const prev = byMint.get(mint);
      if (prev && (prev.reserveUsd ?? 0) >= reserve) continue;
      byMint.set(mint, {
        address: mint,
        name: tok?.name ?? p.attributes?.name ?? mint,
        symbol: tok?.symbol ?? '?',
        imageUrl: tok?.image_url && tok.image_url !== 'missing.png' ? tok.image_url : undefined,
        decimals: tok?.decimals,
        priceUsd: optNum(pickQuote ? p.attributes?.quote_token_price_usd : p.attributes?.base_token_price_usd),
        reserveUsd: reserve,
        topPool: p.attributes?.address,
      });
    }
    const ql = query.trim().toLowerCase();
    const exact = (t: SearchResult) => (t.symbol.toLowerCase() === ql || t.name.toLowerCase() === ql || t.address === query.trim() ? 1 : 0);
    return [...byMint.values()].sort((a, b) => exact(b) - exact(a) || (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0));
  }

  async getTokenMeta(mint: string): Promise<TokenMeta & { priceUsd?: number }> {
    const { data } = await this.getJson(`/networks/${NETWORK}/tokens/${mint}`);
    const a = data.data?.attributes ?? {};
    return {
      address: a.address ?? mint,
      name: a.name ?? mint,
      symbol: a.symbol ?? '?',
      imageUrl: a.image_url && a.image_url !== 'missing.png' ? a.image_url : undefined,
      decimals: a.decimals,
      priceUsd: optNum(a.price_usd),
    };
  }

  /** Market snapshot built from the token's pools (1 request per token). */
  async getSnapshot(mint: string): Promise<TokenSnapshot> {
    const { data } = await this.getJson(`/networks/${NETWORK}/tokens/${mint}/pools?page=1&include=dex`);
    const pools: PoolInfo[] = (data.data ?? []).map((p: Json) => {
      const at = p.attributes ?? {};
      const isBase = stripNet(p.relationships?.base_token?.data?.id) === mint;
      return {
        address: at.address,
        name: at.name,
        dex: stripNet(p.relationships?.dex?.data?.id),
        createdAt: at.pool_created_at,
        reserveUsd: num(at.reserve_in_usd),
        volumeH1: num(at.volume_usd?.h1),
        volumeH24: num(at.volume_usd?.h24),
        // price_change_percentage refers to the base token; only meaningful when we are the base
        priceChangeH1: isBase ? optNum(at.price_change_percentage?.h1) : undefined,
        priceChangeH24: isBase ? optNum(at.price_change_percentage?.h24) : undefined,
        tokenPriceUsd: optNum(isBase ? at.base_token_price_usd : at.quote_token_price_usd),
      } as PoolInfo;
    });
    pools.sort((a, b) => b.reserveUsd - a.reserveUsd);
    const top = pools.find((p) => p.tokenPriceUsd !== undefined);
    return {
      address: mint,
      at: Date.now(),
      priceUsd: top?.tokenPriceUsd ?? 0,
      reserveUsd: pools.reduce((s, p) => s + p.reserveUsd, 0),
      volumeH1: pools.reduce((s, p) => s + p.volumeH1, 0),
      volumeH24: pools.reduce((s, p) => s + p.volumeH24, 0),
      priceChangeH1: top?.priceChangeH1,
      priceChangeH24: top?.priceChangeH24,
      topPool: top?.address,
      pools,
    };
  }

  /** OHLCV candles for a pool. timeframe: minute|hour|day */
  async getOhlcv(
    pool: string,
    timeframe: 'minute' | 'hour' | 'day' = 'hour',
    aggregate = 1,
    limit = 100,
  ): Promise<Candle[]> {
    const { data } = await this.getJson(
      `/networks/${NETWORK}/pools/${pool}/ohlcv/${timeframe}?aggregate=${aggregate}&limit=${limit}&currency=usd`,
    );
    const list: Candle[] = data.data?.attributes?.ohlcv_list ?? [];
    return [...list].sort((a, b) => a[0] - b[0]);
  }
}
