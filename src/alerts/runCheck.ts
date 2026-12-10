/**
 * One alert pass over all followed tokens. Used by the background task and the "Check now" button.
 */
import { OnchainClient } from '../api/coingecko.ts';
import { evaluate, initialState } from './engine.ts';
import { appendLog, loadFollows, resolveConfig, saveFollows, saveSettings, type AlertLogEntry } from '../storage.ts';
import { notify } from '../notifications.ts';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runAlertCheck(opts: { notify?: boolean } = {}): Promise<{ checked: number; fired: AlertLogEntry[]; errors: string[] }> {
  const cfg = await resolveConfig();
  const client = new OnchainClient(cfg);
  const follows = await loadFollows();
  const fired: AlertLogEntry[] = [];
  const errors: string[] = [];
  let checked = 0;
  const mints = Object.keys(follows);
  for (const mint of mints) {
    const f = follows[mint];
    try {
      const snap = await client.getSnapshot(mint);
      const state = f.state ?? initialState(snap);
      const { triggers, next } = evaluate(f.meta.symbol, f.rule, state, snap);
      const { pools, ...rest } = snap;
      follows[mint] = { ...f, state: next, last: { ...rest, poolCount: pools.length } };
      for (const t of triggers) {
        const entry: AlertLogEntry = {
          id: `${mint}-${t.kind}-${snap.at}`,
          at: snap.at,
          mint,
          symbol: f.meta.symbol,
          kind: t.kind,
          title: t.title,
          body: t.body,
        };
        fired.push(entry);
        if (opts.notify !== false) await notify(t.title, t.body, { mint });
      }
      checked++;
    } catch (e: any) {
      errors.push(`${f.meta.symbol}: ${e?.message ?? e}`);
    }
    // stay under the keyless GeckoTerminal limit (~30 req/min) when no key is configured
    if (!cfg.cgApiKey && mints.length > 1) await sleep(2100);
  }
  await saveFollows(follows);
  await appendLog(fired);
  await saveSettings({ lastCheckAt: Date.now(), lastSource: client.lastSource ?? undefined });
  return { checked, fired, errors };
}
