/**
 * Pure alert evaluation — no I/O, unit-tested in scripts/test-engine.mjs.
 *
 * For each followed token we keep a baseline snapshot (price/liquidity at the last alert or at follow time).
 * A check compares the fresh snapshot against it:
 *   - price move  : |price/baseline - 1| >= rule.priceMovePct
 *   - liquidity   : reserve dropped >= rule.liquidityDropPct vs baseline
 *   - volume spike: last-hour volume >= rule.volumeSpikeX × the 24h hourly average (and >= MIN_SPIKE_USD)
 *   - new pools   : a pool address not seen before, created after the token was followed
 * Each kind has a cooldown so the user isn't spammed; firing a price/liquidity alert resets that baseline.
 */
import type { PoolInfo, TokenSnapshot } from '../api/types.ts';

export interface AlertRule {
  enabled: boolean;
  priceMovePct: number; // e.g. 10 => ±10%
  liquidityDropPct: number; // e.g. 25 => -25%
  volumeSpikeX: number; // e.g. 3 => 3× avg hourly volume
  newPools: boolean;
}

export const DEFAULT_RULE: AlertRule = {
  enabled: true,
  priceMovePct: 10,
  liquidityDropPct: 25,
  volumeSpikeX: 3,
  newPools: true,
};

export type AlertKind = 'price' | 'liquidity' | 'volume' | 'new_pool';

export interface TokenAlertState {
  followedAt: number;
  baselinePrice?: number;
  baselineReserve?: number;
  knownPools: string[];
  lastFired: Partial<Record<AlertKind, number>>;
}

export interface Trigger {
  kind: AlertKind;
  title: string;
  body: string;
  value: number;
}

export const COOLDOWN_MS: Record<AlertKind, number> = {
  price: 30 * 60_000,
  liquidity: 60 * 60_000,
  volume: 2 * 60 * 60_000,
  new_pool: 30 * 60_000,
};
export const MIN_SPIKE_USD = 5_000;
const MAX_KNOWN_POOLS = 60;

export function initialState(snap: TokenSnapshot | null, now = Date.now()): TokenAlertState {
  return {
    followedAt: now,
    baselinePrice: snap?.priceUsd || undefined,
    baselineReserve: snap?.reserveUsd || undefined,
    knownPools: snap ? snap.pools.map((p) => p.address) : [],
    lastFired: {},
  };
}

export const fmtUsd = (n: number): string => {
  if (!Number.isFinite(n)) return '-';
  const a = Math.abs(n);
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  if (a >= 1) return `$${n.toFixed(2)}`;
  if (a === 0) return '$0';
  return `$${n.toPrecision(3)}`;
};
const pct = (x: number) => `${x >= 0 ? '+' : ''}${x.toFixed(1)}%`;

export function evaluate(
  symbol: string,
  rule: AlertRule,
  prev: TokenAlertState,
  snap: TokenSnapshot,
  now = Date.now(),
): { triggers: Trigger[]; next: TokenAlertState } {
  const next: TokenAlertState = { ...prev, lastFired: { ...prev.lastFired }, knownPools: [...prev.knownPools] };
  const triggers: Trigger[] = [];
  if (!next.baselinePrice && snap.priceUsd > 0) next.baselinePrice = snap.priceUsd;
  if (!next.baselineReserve && snap.reserveUsd > 0) next.baselineReserve = snap.reserveUsd;

  const cool = (k: AlertKind) => now - (next.lastFired[k] ?? 0) >= COOLDOWN_MS[k];
  const fire = (t: Trigger) => {
    triggers.push(t);
    next.lastFired[t.kind] = now;
  };

  if (rule.enabled) {
    // 1. price move
    if (rule.priceMovePct > 0 && next.baselinePrice && snap.priceUsd > 0 && cool('price')) {
      const ch = (snap.priceUsd / next.baselinePrice - 1) * 100;
      if (Math.abs(ch) >= rule.priceMovePct) {
        fire({
          kind: 'price',
          value: ch,
          title: `${symbol} ${ch > 0 ? '▲' : '▼'} ${pct(ch)}`,
          body: `Price moved ${pct(ch)}: ${fmtUsd(next.baselinePrice)} → ${fmtUsd(snap.priceUsd)} (your threshold ±${rule.priceMovePct}%).`,
        });
        next.baselinePrice = snap.priceUsd;
      }
    }
    // 2. liquidity drop
    if (rule.liquidityDropPct > 0 && next.baselineReserve && cool('liquidity')) {
      const drop = (1 - snap.reserveUsd / next.baselineReserve) * 100;
      if (drop >= rule.liquidityDropPct) {
        fire({
          kind: 'liquidity',
          value: -drop,
          title: `${symbol} liquidity −${drop.toFixed(0)}%`,
          body: `Pool liquidity fell ${fmtUsd(next.baselineReserve)} → ${fmtUsd(snap.reserveUsd)}. Possible LP pull — check before trading.`,
        });
        next.baselineReserve = snap.reserveUsd;
      }
    }
    // Let baselines follow liquidity up so a later rug is measured from the peak.
    if (next.baselineReserve && snap.reserveUsd > next.baselineReserve) next.baselineReserve = snap.reserveUsd;

    // 3. volume spike
    if (rule.volumeSpikeX > 0 && cool('volume')) {
      const avgHourly = snap.volumeH24 / 24;
      if (avgHourly > 0 && snap.volumeH1 >= MIN_SPIKE_USD && snap.volumeH1 >= rule.volumeSpikeX * avgHourly) {
        const x = snap.volumeH1 / avgHourly;
        fire({
          kind: 'volume',
          value: x,
          title: `${symbol} volume spike ${x.toFixed(1)}×`,
          body: `${fmtUsd(snap.volumeH1)} traded in the last hour vs ${fmtUsd(avgHourly)}/h average (24h).`,
        });
      }
    }

    // 4. new pools
    if (rule.newPools && cool('new_pool')) {
      const fresh: PoolInfo[] = snap.pools.filter(
        (p) =>
          p.address &&
          !next.knownPools.includes(p.address) &&
          (!p.createdAt || Date.parse(p.createdAt) >= next.followedAt - 60 * 60_000),
      );
      if (fresh.length && prev.knownPools.length > 0) {
        const p = fresh[0];
        fire({
          kind: 'new_pool',
          value: fresh.length,
          title: `${symbol}: ${fresh.length} new pool${fresh.length > 1 ? 's' : ''}`,
          body: `New pool ${p.name}${p.dex ? ` on ${p.dex}` : ''} with ${fmtUsd(p.reserveUsd)} liquidity.`,
        });
      }
    }
  }

  for (const p of snap.pools) if (p.address && !next.knownPools.includes(p.address)) next.knownPools.push(p.address);
  if (next.knownPools.length > MAX_KNOWN_POOLS) next.knownPools = next.knownPools.slice(-MAX_KNOWN_POOLS);
  return { triggers, next };
}
