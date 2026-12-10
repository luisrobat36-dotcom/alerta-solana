import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { OnchainClient } from '../../api/coingecko.ts';
import type { Candle, TokenSnapshot } from '../../api/types.ts';
import { fmtUsd, type AlertRule } from '../../alerts/engine.ts';
import { getMintInfo, type MintInfo } from '../../solana/rpc.ts';
import { loadFollows, loadLog, removeFollow, resolveConfig, upsertFollow, type AlertLogEntry, type FollowedToken } from '../../storage.ts';
import { notify } from '../../notifications.ts';
import { Attribution } from '../Attribution.tsx';
import { LineChart } from '../LineChart.tsx';
import { Btn, Header, TextBtn, TokenIcon, st } from '../common.tsx';
import { useNav } from '../nav.ts';
import { C, fmtPct, pctColor, short } from '../theme.ts';

const RANGES = {
  '24H': { tf: 'hour', agg: 1, limit: 24 },
  '7D': { tf: 'hour', agg: 4, limit: 42 },
  '30D': { tf: 'day', agg: 1, limit: 30 },
} as const;
type RangeKey = keyof typeof RANGES;

function Stepper({ label, value, unit, step, min, max, onChange }: { label: string; value: number; unit: string; step: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <View style={[st.row, { justifyContent: 'space-between', marginVertical: 6 }]}>
      <Text style={st.txt}>{label}</Text>
      <View style={st.row}>
        <Pressable onPress={() => onChange(Math.max(min, +(value - step).toFixed(2)))} style={pill}><Text style={pillT}>−</Text></Pressable>
        <Text style={[st.txt, { width: 64, textAlign: 'center' }]}>{value}{unit}</Text>
        <Pressable onPress={() => onChange(Math.min(max, +(value + step).toFixed(2)))} style={pill}><Text style={pillT}>+</Text></Pressable>
      </View>
    </View>
  );
}
const pill = { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: C.border, alignItems: 'center' as const, justifyContent: 'center' as const };
const pillT = { color: C.text, fontSize: 18 };

export function TokenScreen({ mint }: { mint: string }) {
  const nav = useNav();
  const [f, setF] = useState<FollowedToken | null>(null);
  const [snap, setSnap] = useState<TokenSnapshot | null>(null);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [range, setRange] = useState<RangeKey>('24H');
  const [mintInfo, setMintInfo] = useState<MintInfo | null>(null);
  const [mintErr, setMintErr] = useState('');
  const [log, setLog] = useState<AlertLogEntry[]>([]);
  const [err, setErr] = useState('');
  const [source, setSource] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const follows = await loadFollows();
      setF(follows[mint] ?? null);
      setLog((await loadLog()).filter((l) => l.mint === mint).slice(0, 5));
      const cfg = await resolveConfig();
      const client = new OnchainClient(cfg);
      try {
        const s = await client.getSnapshot(mint);
        setSnap(s);
        setSource(client.lastSource);
      } catch (e: any) {
        setErr(String(e?.message ?? e));
      }
      getMintInfo(cfg.solanaRpcUrl, mint).then(setMintInfo).catch((e) => setMintErr(String(e?.message ?? e)));
    })();
  }, [mint]);

  useEffect(() => {
    if (!snap?.topPool) return;
    (async () => {
      const r = RANGES[range];
      try {
        const client = new OnchainClient(await resolveConfig());
        setCandles(await client.getOhlcv(snap.topPool!, r.tf, r.agg, r.limit));
      } catch (e: any) {
        setErr(String(e?.message ?? e));
      }
    })();
  }, [snap?.topPool, range]);

  const updateRule = async (patch: Partial<AlertRule>) => {
    if (!f) return;
    const nf = { ...f, rule: { ...f.rule, ...patch } };
    setF(nf);
    await upsertFollow(nf);
  };

  const unfollow = () =>
    Alert.alert('Unfollow', `Stop alerts for ${f?.meta.symbol}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Unfollow', style: 'destructive', onPress: async () => { await removeFollow(mint); nav.pop(); } },
    ]);

  const sym = f?.meta.symbol ?? short(mint);
  const price = snap?.priceUsd ?? f?.last?.priceUsd;

  return (
    <View style={st.screen}>
      <Header title={sym} left={<TextBtn label="‹ Back" onPress={nav.pop} />} />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <View style={[st.card, st.row]}>
          <TokenIcon uri={f?.meta.imageUrl} symbol={sym} size={44} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={st.dim}>{f?.meta.name ?? 'Token'}</Text>
            <Text style={{ color: C.text, fontSize: 26, fontWeight: '800' }}>{price ? fmtUsd(price) : '—'}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: pctColor(snap?.priceChangeH1) }}>1h {fmtPct(snap?.priceChangeH1)}</Text>
            <Text style={{ color: pctColor(snap?.priceChangeH24) }}>24h {fmtPct(snap?.priceChangeH24)}</Text>
          </View>
        </View>

        <View style={st.card}>
          <View style={[st.row, { justifyContent: 'flex-end', marginBottom: 6 }]}>
            {(Object.keys(RANGES) as RangeKey[]).map((k) => (
              <Pressable key={k} onPress={() => setRange(k)} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: range === k ? C.border : 'transparent' }}>
                <Text style={{ color: range === k ? C.text : C.dim, fontWeight: '600' }}>{k}</Text>
              </Pressable>
            ))}
          </View>
          {snap ? <LineChart candles={candles} /> : err ? <Text style={{ color: C.warn }}>{err}</Text> : <ActivityIndicator color={C.accent} />}
          {snap ? (
            <Text style={[st.dim, { marginTop: 8 }]}>
              Liquidity {fmtUsd(snap.reserveUsd)} · Vol 1h {fmtUsd(snap.volumeH1)} · 24h {fmtUsd(snap.volumeH24)} · {snap.pools.length} pools
            </Text>
          ) : null}
        </View>

        <View style={st.card}>
          <Text style={st.h2}>On-chain safety (Solana RPC)</Text>
          {mintInfo ? (
            <>
              <Text style={{ color: mintInfo.mintAuthority ? C.warn : C.up }}>
                {mintInfo.mintAuthority ? `⚠ Mint authority active (${short(mintInfo.mintAuthority)}) — supply can be inflated` : '✓ Mint authority revoked — fixed supply'}
              </Text>
              <Text style={{ color: mintInfo.freezeAuthority ? C.warn : C.up, marginTop: 4 }}>
                {mintInfo.freezeAuthority ? `⚠ Freeze authority active (${short(mintInfo.freezeAuthority)})` : '✓ No freeze authority'}
              </Text>
              <Text style={[st.dim, { marginTop: 4 }]}>Program: {mintInfo.program} · decimals {mintInfo.decimals}</Text>
            </>
          ) : (
            <Text style={st.dim}>{mintErr || 'Reading mint account…'}</Text>
          )}
          <Pressable onPress={() => Linking.openURL(`https://solscan.io/token/${mint}`)}>
            <Text style={{ color: C.accent, marginTop: 6 }}>{short(mint)} · view on Solscan ↗</Text>
          </Pressable>
        </View>

        {f ? (
          <View style={st.card}>
            <View style={[st.row, { justifyContent: 'space-between' }]}>
              <Text style={st.h2}>Alerts</Text>
              <Switch value={f.rule.enabled} onValueChange={(v) => updateRule({ enabled: v })} trackColor={{ true: C.accent, false: C.border }} />
            </View>
            <Stepper label="Price move ±" value={f.rule.priceMovePct} unit="%" step={1} min={1} max={100} onChange={(v) => updateRule({ priceMovePct: v })} />
            <Stepper label="Liquidity drop" value={f.rule.liquidityDropPct} unit="%" step={5} min={5} max={95} onChange={(v) => updateRule({ liquidityDropPct: v })} />
            <Stepper label="Volume spike" value={f.rule.volumeSpikeX} unit="×" step={0.5} min={1.5} max={20} onChange={(v) => updateRule({ volumeSpikeX: v })} />
            <View style={[st.row, { justifyContent: 'space-between', marginTop: 6 }]}>
              <Text style={st.txt}>New pools</Text>
              <Switch value={f.rule.newPools} onValueChange={(v) => updateRule({ newPools: v })} trackColor={{ true: C.accent, false: C.border }} />
            </View>
            <Text style={[st.dim, { marginTop: 6 }]}>
              Baseline: {f.state.baselinePrice ? fmtUsd(f.state.baselinePrice) : '—'} · liq {f.state.baselineReserve ? fmtUsd(f.state.baselineReserve) : '—'}
            </Text>
            <Btn kind="ghost" label="Send test notification" onPress={() => notify(`${sym} ▲ +12.0% (test)`, `Test alert from Alerta Solana. Price ${price ? fmtUsd(price) : ''}`, { mint })} />
          </View>
        ) : null}

        {log.length ? (
          <View style={st.card}>
            <Text style={st.h2}>Recent alerts</Text>
            {log.map((l) => (
              <View key={l.id} style={{ marginBottom: 8 }}>
                <Text style={st.txt}>{l.title}</Text>
                <Text style={st.dim}>{new Date(l.at).toLocaleString()} · {l.body}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {snap?.pools.length ? (
          <View style={st.card}>
            <Text style={st.h2}>Top pools</Text>
            {snap.pools.slice(0, 5).map((p) => (
              <View key={p.address} style={[st.row, { justifyContent: 'space-between', marginBottom: 6 }]}>
                <Text style={[st.txt, { flex: 1 }]} numberOfLines={1}>{p.name} <Text style={st.dim}>{p.dex}</Text></Text>
                <Text style={st.dim}>{fmtUsd(p.reserveUsd)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {f ? <View style={{ marginHorizontal: 16 }}><Btn kind="danger" label="Unfollow" onPress={unfollow} /></View> : null}
        <Attribution source={source} />
      </ScrollView>
    </View>
  );
}
