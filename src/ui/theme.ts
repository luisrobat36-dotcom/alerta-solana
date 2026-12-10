export const C = {
  bg: '#0B0F14',
  card: '#141B24',
  border: '#223041',
  text: '#E8EEF5',
  dim: '#8A9AAD',
  accent: '#14F195', // Solana green
  purple: '#9945FF',
  up: '#16C784',
  down: '#EA3943',
  warn: '#F5A524',
};
export const pctColor = (x?: number) => (x === undefined ? C.dim : x >= 0 ? C.up : C.down);
export const fmtPct = (x?: number) => (x === undefined || !Number.isFinite(x) ? '—' : `${x >= 0 ? '+' : ''}${x.toFixed(2)}%`);
export const short = (a: string) => (a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);
