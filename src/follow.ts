import { OnchainClient } from './api/coingecko.ts';
import type { TokenMeta } from './api/types.ts';
import { DEFAULT_RULE, initialState } from './alerts/engine.ts';
import { loadFollows, resolveConfig, upsertFollow } from './storage.ts';

/** Follow a token: take a baseline snapshot so alerts measure moves from "now". */
export async function followToken(meta: TokenMeta, fromWallet = false) {
  const existing = (await loadFollows())[meta.address];
  if (existing) return existing;
  const client = new OnchainClient(await resolveConfig());
  let snap = null;
  try {
    snap = await client.getSnapshot(meta.address);
  } catch {}
  const f = {
    meta,
    rule: { ...DEFAULT_RULE },
    state: initialState(snap),
    last: snap ? (({ pools, ...rest }) => ({ ...rest, poolCount: pools.length }))(snap) : undefined,
    fromWallet,
  };
  await upsertFollow(f);
  return f;
}
