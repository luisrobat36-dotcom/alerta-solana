import { Linking, Pressable, StyleSheet, Text } from 'react-native';
import { C } from './theme.ts';

/** Required attribution for CoinGecko / GeckoTerminal data. */
export function Attribution({ source }: { source?: string | null }) {
  return (
    <Pressable onPress={() => Linking.openURL('https://www.coingecko.com/en/api')} style={s.wrap}>
      <Text style={s.t}>
        Data by <Text style={s.b}>CoinGecko</Text>
        {source === 'geckoterminal' ? ' (GeckoTerminal public API)' : ''}
      </Text>
    </Pressable>
  );
}
const s = StyleSheet.create({
  wrap: { paddingVertical: 10, alignItems: 'center' },
  t: { color: C.dim, fontSize: 12 },
  b: { color: C.accent, fontWeight: '700' },
});
