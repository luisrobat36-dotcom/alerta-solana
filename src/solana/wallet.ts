/**
 * Read-only wallet connection over Solana Mobile Wallet Adapter (Seeker / Saga / any MWA wallet:
 * Seed Vault, Phantom, Solflare…). We only call `authorize` to learn the public address — no signing,
 * no transactions. Requires a native build (EAS / dev client), not Expo Go.
 */
import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol';
import bs58 from 'bs58';

const APP_IDENTITY = { name: 'Alerta Solana', uri: 'https://github.com/alerta-solana', icon: 'favicon.ico' };

function base64ToBytes(b64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const bytes: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const c of clean) {
    buf = (buf << 6) | chars.indexOf(c);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buf >> bits) & 0xff);
    }
  }
  return Uint8Array.from(bytes);
}

export function accountToBase58(acc: any): string {
  if (acc?.publicKey instanceof Uint8Array) return bs58.encode(acc.publicKey);
  const addr: string = acc?.address ?? '';
  // MWA returns base64 (32 bytes -> 44 chars ending in '='); wallet-standard accounts may already be base58
  if (!addr.endsWith('=') && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) {
    try {
      if (bs58.decode(addr).length === 32) return addr;
    } catch {}
  }
  return bs58.encode(base64ToBytes(addr));
}

export async function connectWalletReadOnly(): Promise<string> {
  const result = await transact(async (wallet) =>
    wallet.authorize({ chain: 'solana:mainnet', identity: APP_IDENTITY }),
  );
  const acc = result.accounts[0];
  if (!acc) throw new Error('Wallet returned no accounts');
  return accountToBase58(acc);
}
