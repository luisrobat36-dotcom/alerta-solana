import { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import * as BackgroundTask from 'expo-background-task';
import { OnchainClient } from '../../api/coingecko.ts';
import { registerBackgroundCheck } from '../../background.ts';
import { followToken } from '../../follow.ts';
import { ensureNotificationPermission } from '../../notifications.ts';
import { getWalletTokens } from '../../solana/rpc.ts';
import { connectWalletReadOnly } from '../../solana/wallet.ts';
import { loadLog, loadSettings, resolveConfig, saveSettings, type AlertLogEntry, type UserSettings } from '../../storage.ts';
import { envConfig } from '../../config.ts';
import { Attribution } from '../Attribution.tsx';
import { Btn, Header, TextBtn, st } from '../common.tsx';
import { useNav } from '../nav.ts';
import { C, short } from '../theme.ts';

const MAX_WALLET_FOLLOWS = 15;

export function SettingsScreen() {
  const nav = useNav();
  const [s, setS] = useState<UserSettings>({});
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState('');
  const [bg, setBg] = useState('');
  const [log, setLog] = useState<AlertLogEntry[]>([]);

  useEffect(() => {
    (async () => {
      const cur = await loadSettings();
      setS(cur);
      setKey(cur.cgApiKey ?? '');
      setLog((await loadLog()).slice(0, 10));
      const st = await BackgroundTask.getStatusAsync();
      setBg(st === BackgroundTask.BackgroundTaskStatus.Available ? 'available' : 'restricted');
    })();
  }, []);

  const saveKey = async (plan: 'pro' | 'demo') => {
    await saveSettings({ cgApiKey: key.trim() || undefined, cgPlan: plan });
    setS(await loadSettings());
    try {
      const c = new OnchainClient(await resolveConfig());
      await c.getTokenMeta('So11111111111111111111111111111111111111112');
      Alert.alert('CoinGecko', `Working — source: ${c.lastSource}`);
    } catch (e: any) {
      Alert.alert('CoinGecko', `Key test failed: ${e?.message ?? e}`);
    }
  };

  const connect = async () => {
    setBusy('Connecting wallet…');
    try {
      const address = await connectWalletReadOnly();
      await saveSettings({ walletAddress: address });
      setS(await loadSettings());
      await syncHoldings(address);
    } catch (e: any) {
      Alert.alert('Wallet', String(e?.message ?? e));
    }
    setBusy('');
  };

  const syncHoldings = async (address: string) => {
    setBusy('Reading token accounts…');
    const cfg = await resolveConfig();
    const holdings = (await getWalletTokens(cfg.solanaRpcUrl, address)).sort((a, b) => b.uiAmount - a.uiAmount);
    const client = new OnchainClient(cfg);
    let added = 0;
    for (const h of holdings.slice(0, MAX_WALLET_FOLLOWS * 2)) {
      if (added >= MAX_WALLET_FOLLOWS) break;
      try {
        setBusy(`Following ${short(h.mint)}…`);
        const meta = await client.getTokenMeta(h.mint); // skips tokens CoinGecko doesn't index (404)
        await followToken({ address: meta.address, name: meta.name, symbol: meta.symbol, imageUrl: meta.imageUrl, decimals: meta.decimals }, true);
        added++;
      } catch {}
    }
    Alert.alert('Wallet', `${holdings.length} tokens found, ${added} followed with market data.`);
  };

  const enableAlerts = async () => {
    const ok = await ensureNotificationPermission();
    const reg = await registerBackgroundCheck(15);
    Alert.alert('Alerts', `Notifications ${ok ? 'allowed' : 'denied'} · background checks ${reg ? 'scheduled (~15 min, Android decides exact timing)' : 'restricted by the OS'}`);
  };

  const env = envConfig();
  return (
    <View style={st.screen}>
      <Header title="Settings" left={<TextBtn label="‹ Back" onPress={nav.pop} />} />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <View style={st.card}>
          <Text style={st.h2}>Wallet (read-only)</Text>
          <Text style={st.dim}>
            Connect with Mobile Wallet Adapter to auto-follow tokens you hold. Alerta only reads your public address — it never asks you to sign anything.
          </Text>
          {s.walletAddress ? <Text style={[st.txt, { marginTop: 8 }]}>Connected: {short(s.walletAddress)}</Text> : null}
          <Btn label={s.walletAddress ? 'Reconnect & sync holdings' : 'Connect wallet'} onPress={connect} disabled={!!busy} />
          {s.walletAddress ? <Btn kind="ghost" label="Sync holdings again" onPress={() => syncHoldings(s.walletAddress!).finally(() => setBusy(''))} disabled={!!busy} /> : null}
          {busy ? <Text style={[st.dim, { marginTop: 8 }]}>{busy}</Text> : null}
        </View>

        <View style={st.card}>
          <Text style={st.h2}>Notifications</Text>
          <Text style={st.dim}>Background task: {bg || '…'}</Text>
          <Btn label="Enable alerts" onPress={enableAlerts} />
        </View>

        <View style={st.card}>
          <Text style={st.h2}>CoinGecko API key</Text>
          <Text style={st.dim}>
            Optional. Without a key the app uses the public GeckoTerminal API (rate-limited). Build-time key: {env.cgApiKey ? `set (${env.cgPlan})` : 'none'}.
          </Text>
          <TextInput style={[st.input, { marginTop: 8 }]} value={key} onChangeText={setKey} placeholder="CG-xxxxxxxx" placeholderTextColor={C.dim} autoCapitalize="none" secureTextEntry />
          <View style={[st.row, { gap: 8 }]}>
            <View style={{ flex: 1 }}><Btn label="Save as Pro" onPress={() => saveKey('pro')} /></View>
            <View style={{ flex: 1 }}><Btn kind="ghost" label="Save as Demo" onPress={() => saveKey('demo')} /></View>
          </View>
          <Text style={[st.dim, { marginTop: 8 }]}>Last data source: {s.lastSource ?? '—'}</Text>
        </View>

        <View style={st.card}>
          <Text style={st.h2}>Alert history</Text>
          {log.length ? log.map((l) => (
            <View key={l.id} style={{ marginBottom: 8 }}>
              <Text style={st.txt}>{l.title}</Text>
              <Text style={st.dim}>{new Date(l.at).toLocaleString()} · {l.body}</Text>
            </View>
          )) : <Text style={st.dim}>No alerts yet.</Text>}
        </View>
        <Attribution />
      </ScrollView>
    </View>
  );
}
