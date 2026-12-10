/**
 * Runtime configuration. Values come from EXPO_PUBLIC_* env vars (see .env.example),
 * which Expo inlines at build time. In the app, the user can also paste a CoinGecko key
 * in Settings (stored on-device), which overrides the env value.
 *
 * NEVER commit a real key. .env is git-ignored.
 */
export type CgPlan = 'pro' | 'demo';

export interface AppConfig {
  cgApiKey?: string;
  cgPlan: CgPlan;
  solanaRpcUrl: string;
}

export function envConfig(): AppConfig {
  const plan = (process.env.EXPO_PUBLIC_CG_API_PLAN || 'pro').toLowerCase();
  return {
    cgApiKey: process.env.EXPO_PUBLIC_CG_API_KEY || undefined,
    cgPlan: plan === 'demo' ? 'demo' : 'pro',
    solanaRpcUrl: process.env.EXPO_PUBLIC_SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
  };
}
