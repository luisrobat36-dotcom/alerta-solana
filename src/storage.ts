import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TokenMeta, TokenSnapshot } from './api/types.ts';
import { DEFAULT_RULE, type AlertRule, type AlertKind, type TokenAlertState } from './alerts/engine.ts';
import { envConfig, type AppConfig } from './config.ts';

export interface FollowedToken {
  meta: TokenMeta;
  rule: AlertRule;
  state: TokenAlertState;
  last?: Omit<TokenSnapshot, 'pools'> & { poolCount: number };
  fromWallet?: boolean;
}

export interface AlertLogEntry {
  id: string;
  at: number;
  mint: string;
  symbol: string;
  kind: AlertKind;
  title: string;
  body: string;
}

const K_FOLLOWS = 'alerta.follows.v1';
const K_LOG = 'alerta.log.v1';
const K_SETTINGS = 'alerta.settings.v1';

export interface UserSettings {
  cgApiKey?: string;
  cgPlan?: 'pro' | 'demo';
  walletAddress?: string;
  lastCheckAt?: number;
  lastSource?: string;
}

async function getJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
const setJson = (key: string, v: unknown) => AsyncStorage.setItem(key, JSON.stringify(v));

export const loadFollows = () => getJson<Record<string, FollowedToken>>(K_FOLLOWS, {});
export const saveFollows = (f: Record<string, FollowedToken>) => setJson(K_FOLLOWS, f);

export async function upsertFollow(t: FollowedToken) {
  const f = await loadFollows();
  f[t.meta.address] = { ...t, rule: { ...DEFAULT_RULE, ...t.rule } };
  await saveFollows(f);
}
export async function removeFollow(mint: string) {
  const f = await loadFollows();
  delete f[mint];
  await saveFollows(f);
}

export const loadLog = () => getJson<AlertLogEntry[]>(K_LOG, []);
export async function appendLog(entries: AlertLogEntry[]) {
  if (!entries.length) return;
  const log = await loadLog();
  await setJson(K_LOG, [...entries, ...log].slice(0, 200));
}

export const loadSettings = () => getJson<UserSettings>(K_SETTINGS, {});
export async function saveSettings(patch: Partial<UserSettings>) {
  const s = await loadSettings();
  await setJson(K_SETTINGS, { ...s, ...patch });
}

/** env config, overridden by a key the user pasted in Settings. */
export async function resolveConfig(): Promise<AppConfig> {
  const env = envConfig();
  const s = await loadSettings();
  return {
    ...env,
    cgApiKey: s.cgApiKey || env.cgApiKey,
    cgPlan: s.cgApiKey ? s.cgPlan ?? 'pro' : env.cgPlan,
  };
}
