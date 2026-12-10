import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { fmtUsd } from '../../alerts/engine.ts';
import { runAlertCheck } from '../../alerts/runCheck.ts';
import { loadFollows, loadSettings, type FollowedToken } from '../../storage.ts';
import { Attribution } from '../Attribution.tsx';
import { Btn, Header, TextBtn, TokenIcon, st } from '../common.tsx';
import { useNav } from '../nav.ts';
import { C, fmtPct, pctColor } from '../theme.ts';

export function WatchlistScreen() {
  const nav = useNav();
  const [items, setItems] = useState<FollowedToken[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState<string>('');
  const [source, setSource] = useState<string | undefined>();

  const load = useCallback(async () => {
    const f = await loadFollows();
    setItems(Object.values(f).sort((a, b) => (b.last?.reserveUsd ?? 0) - (a.last?.reserveUsd ?? 0)));
    const s = await loadSettings();
    setSource(s.lastSource);
    if (s.lastCheckAt) setMsg(`Last check ${new Date(s.lastCheckAt).toLocaleTimeString()}`);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const r = await runAlertCheck({ notify: true });
      setMsg(`Checked ${r.checked} · ${r.fired.length} alert(s)${r.errors.length ? ` · ${r.errors.length} error(s)` : ''}`);
    } catch (e: any) {
      setMsg(String(e?.message ?? e));
    }
    await load();
    setRefreshing(false);
  };

  return (
    <View style={st.screen}>
      <Header
        title="Alerta Solana"
        left={<TextBtn label="⚙︎" onPress={() => nav.push({ name: 'settings' })} />}
        right={<TextBtn label="+ Add" onPress={() => nav.push({ name: 'search' })} />}
      />
      <FlatList
        data={items}
        keyExtractor={(i) => i.meta.address}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.accent} />}
        ListHeaderComponent={msg ? <Text style={[st.dim, { textAlign: 'center', marginTop: 8 }]}>{msg} · pull to check now</Text> : undefined}
        ListEmptyComponent={
          <View style={[st.card, { alignItems: 'center' }]}>
            <Text style={st.h2}>Follow your first token</Text>
            <Text style={[st.dim, { textAlign: 'center' }]}>
              Search by name or paste a mint. Or connect your wallet in Settings to auto-follow what you hold.
            </Text>
            <Btn label="Search tokens" onPress={() => nav.push({ name: 'search' })} />
          </View>
        }
        renderItem={({ item }) => {
          const l = item.last;
          return (
            <Pressable onPress={() => nav.push({ name: 'token', mint: item.meta.address })} style={[st.card, st.row]}>
              <TokenIcon uri={item.meta.imageUrl} symbol={item.meta.symbol} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={st.txt}>
                  {item.meta.symbol} {item.fromWallet ? <Text style={{ color: C.purple, fontSize: 12 }}> wallet</Text> : null}
                </Text>
                <Text style={st.dim} numberOfLines={1}>
                  Liq {l ? fmtUsd(l.reserveUsd) : '—'} · Vol 24h {l ? fmtUsd(l.volumeH24) : '—'}
                </Text>
                <Text style={[st.dim, { fontSize: 11 }]}>
                  Alert ±{item.rule.priceMovePct}% · liq −{item.rule.liquidityDropPct}% {item.rule.enabled ? '' : '(paused)'}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={st.txt}>{l ? fmtUsd(l.priceUsd) : '—'}</Text>
                <Text style={{ color: pctColor(l?.priceChangeH24), fontSize: 13 }}>{fmtPct(l?.priceChangeH24)}</Text>
              </View>
            </Pressable>
          );
        }}
        ListFooterComponent={<Attribution source={source} />}
      />
    </View>
  );
}
