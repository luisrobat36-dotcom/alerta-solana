// Unit test of the pure alert engine. Run: node scripts/test-engine.mjs  (Node >= 22.18, native TS stripping)
import assert from 'node:assert/strict';
import { evaluate, initialState, DEFAULT_RULE } from '../src/alerts/engine.ts';

const T0 = Date.parse('2026-12-10T08:00:00Z');
const pool = (address, reserveUsd, createdAt = '2026-01-01T00:00:00Z') => ({ address, name: `${address}/SOL`, dex: 'raydium', createdAt, reserveUsd, volumeH1: 0, volumeH24: 0 });
const snap = (o) => ({ address: 'MINT', at: T0, priceUsd: 1, reserveUsd: 100_000, volumeH1: 1_000, volumeH24: 48_000, pools: [pool('P1', 100_000)], ...o });

let st = initialState(snap({}), T0);
let r = evaluate('TST', DEFAULT_RULE, st, snap({ priceUsd: 1.05 }), T0 + 60_000);
assert.equal(r.triggers.length, 0, '5% move under 10% threshold');

r = evaluate('TST', DEFAULT_RULE, st, snap({ priceUsd: 1.12 }), T0 + 60_000);
assert.deepEqual(r.triggers.map((t) => t.kind), ['price']);
console.log('price  :', r.triggers[0].title, '|', r.triggers[0].body);
assert.equal(r.next.baselinePrice, 1.12, 'baseline resets after firing');
const r2 = evaluate('TST', DEFAULT_RULE, r.next, snap({ priceUsd: 1.4 }), T0 + 120_000);
assert.ok(!r2.triggers.some((t) => t.kind === 'price'), 'price cooldown respected');

r = evaluate('TST', DEFAULT_RULE, st, snap({ reserveUsd: 60_000, pools: [pool('P1', 60_000)] }), T0 + 60_000);
assert.deepEqual(r.triggers.map((t) => t.kind), ['liquidity']);
console.log('liq    :', r.triggers[0].title, '|', r.triggers[0].body);

r = evaluate('TST', DEFAULT_RULE, st, snap({ volumeH1: 9_000 }), T0 + 60_000);
assert.deepEqual(r.triggers.map((t) => t.kind), ['volume']);
console.log('volume :', r.triggers[0].title, '|', r.triggers[0].body);

r = evaluate('TST', DEFAULT_RULE, st, snap({ pools: [pool('P1', 100_000), pool('P2', 20_000, '2026-12-10T08:30:00Z')] }), T0 + 3_600_000);
assert.deepEqual(r.triggers.map((t) => t.kind), ['new_pool']);
assert.ok(r.next.knownPools.includes('P2'));
console.log('pool   :', r.triggers[0].title, '|', r.triggers[0].body);

r = evaluate('TST', { ...DEFAULT_RULE, enabled: false }, st, snap({ priceUsd: 3 }), T0 + 60_000);
assert.equal(r.triggers.length, 0, 'disabled rule never fires');
console.log('\nengine tests: all passed');
