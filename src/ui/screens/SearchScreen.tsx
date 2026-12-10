import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { OnchainClient } from '../../api/coingecko.ts';
import type { SearchResult } from '../../api/types.ts';
import { fmtUsd } from '../../alerts/engine.ts';
import { followToken } from '../../follow.ts';
import { resolveConfig } from '../../storage.ts';
import { Attribution } from '../Attribution.tsx';
import { Header, TextBtn, TokenIcon, st } from '../common.tsx';
import { useNav } from '../nav.ts';
import { C, short } from '../theme.ts';

export function SearchScreen() {
  const nav = useNav();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<SearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [source, setSource] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (q.trim().length < 2) {
      setRes([]);
      return;
    }
    timer.current = setTimeout(async () => {
      setBusy(true);
      setErr('');
      try {
        const client = new OnchainClient(await resolveConfig());
        setRes(await client.searchTokens(q));
        setSource(client.lastSource);
      } catch (e: any) {
        setErr(e?.status === 429 ? 'Rate limited — add a CoinGecko API key in Settings or wait a minute.' : String(e?.message ?? e));
      }
      setBusy(false);
    }, 500);
  }, [q]);

  const follow = async (r: SearchResult) => {
    setBusy(true);
    await followToken({ address: r.address, name: r.name, symbol: r.symbol, imageUrl: r.imageUrl, decimals: r.decimals });
    setBusy(false);
    nav.pop();
    nav.push({ name: 'token', mint: r.address });
  };

  return (
    <View style={st.screen}>
      <Header title="Add token" left={<TextBtn label="‹ Back" onPress={nav.pop} />} />
      <View style={{ padding: 16 }}>
        <TextInput
          style={st.input}
          value={q}
          onChangeText={setQ}
          placeholder="Name, symbol or mint address"
          placeholderTextColor={C.dim}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
        />
        {busy ? <ActivityIndicator color={C.accent} style={{ marginTop: 12 }} /> : null}
        {err ? <Text style={{ color: C.warn, marginTop: 10 }}>{err}</Text> : null}
      </View>
      <FlatList
        data={res}
        keyExtractor={(r) => r.address}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable onPress={() => follow(item)} style={[st.card, st.row, { marginTop: 8 }]}>
            <TokenIcon uri={item.imageUrl} symbol={item.symbol} size={32} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={st.txt}>{item.symbol} <Text style={st.dim}>{item.name}</Text></Text>
              <Text style={st.dim}>{short(item.address)} · Liq {fmtUsd(item.reserveUsd ?? 0)}</Text>
            </View>
            <Text style={{ color: C.accent, fontWeight: '700' }}>Follow</Text>
          </Pressable>
        )}
        ListFooterComponent={res.length ? <Attribution source={source} /> : undefined}
      />
    </View>
  );
}
