/**
 * Minimal Solana JSON-RPC helpers (fetch only, no web3.js) — read-only.
 */
export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

async function rpc<T>(url: string, method: string, params: unknown[], fetchImpl: typeof fetch = fetch): Promise<T> {
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`RPC ${method} HTTP ${res.status}`);
  const j: any = await res.json();
  if (j.error) throw new Error(`RPC ${method}: ${j.error.message}`);
  return j.result as T;
}

export interface MintInfo {
  mint: string;
  program: 'spl-token' | 'spl-token-2022' | string;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  decimals: number;
  supply: string;
}

/** Reads mint + freeze authority. A non-null mintAuthority means supply can still be inflated. */
export async function getMintInfo(url: string, mint: string, fetchImpl?: typeof fetch): Promise<MintInfo> {
  const r: any = await rpc(url, 'getAccountInfo', [mint, { encoding: 'jsonParsed' }], fetchImpl);
  const v = r?.value;
  if (!v) throw new Error('Mint account not found');
  const info = v.data?.parsed?.info;
  if (!info || v.data?.parsed?.type !== 'mint') throw new Error('Account is not a token mint');
  return {
    mint,
    program: v.data.program,
    mintAuthority: info.mintAuthority ?? null,
    freezeAuthority: info.freezeAuthority ?? null,
    decimals: info.decimals,
    supply: info.supply,
  };
}

export interface Holding {
  mint: string;
  uiAmount: number;
}

/** Fungible token balances (> 0, decimals > 0) of a wallet across Token and Token-2022 programs. */
export async function getWalletTokens(url: string, owner: string, fetchImpl?: typeof fetch): Promise<Holding[]> {
  const out = new Map<string, number>();
  for (const programId of [TOKEN_PROGRAM, TOKEN_2022_PROGRAM]) {
    const r: any = await rpc(url, 'getTokenAccountsByOwner', [owner, { programId }, { encoding: 'jsonParsed' }], fetchImpl);
    for (const acc of r?.value ?? []) {
      const info = acc.account?.data?.parsed?.info;
      const amt = info?.tokenAmount;
      if (!info?.mint || !amt) continue;
      if (amt.decimals === 0) continue; // skip NFTs
      const ui = Number(amt.uiAmountString ?? amt.uiAmount ?? 0);
      if (ui > 0) out.set(info.mint, (out.get(info.mint) ?? 0) + ui);
    }
  }
  return [...out.entries()].map(([mint, uiAmount]) => ({ mint, uiAmount }));
}
