export interface TokenMeta {
  address: string; // mint
  name: string;
  symbol: string;
  imageUrl?: string;
  decimals?: number;
}

export interface PoolInfo {
  address: string;
  name: string;
  dex?: string;
  createdAt?: string;
  reserveUsd: number;
  volumeH1: number;
  volumeH24: number;
  priceChangeH1?: number;
  priceChangeH24?: number;
  /** price of the followed token in this pool, USD */
  tokenPriceUsd?: number;
}

/** Aggregated market state of one token across its pools at a point in time. */
export interface TokenSnapshot {
  address: string;
  at: number; // ms epoch
  priceUsd: number;
  reserveUsd: number; // total liquidity across returned pools
  volumeH1: number;
  volumeH24: number;
  priceChangeH1?: number;
  priceChangeH24?: number;
  topPool?: string;
  pools: PoolInfo[];
}

export interface SearchResult extends TokenMeta {
  priceUsd?: number;
  reserveUsd?: number;
  topPool?: string;
}

export type Candle = [number, number, number, number, number, number]; // ts(s), o, h, l, c, v

export type DataSource = 'coingecko-pro' | 'coingecko-demo' | 'geckoterminal';
