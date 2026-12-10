import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { C } from './theme.ts';

export function Header({ title, left, right }: { title: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <View style={st.header}>
      <View style={st.side}>{left}</View>
      <Text style={st.title} numberOfLines={1}>{title}</Text>
      <View style={[st.side, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  );
}

export function Btn({ label, onPress, kind = 'primary', disabled }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean }) {
  const bg = kind === 'primary' ? C.accent : 'transparent';
  const fg = kind === 'primary' ? '#05140D' : kind === 'danger' ? C.down : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [st.btn, { backgroundColor: bg, borderColor: kind === 'primary' ? bg : C.border, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}
    >
      <Text style={[st.btnT, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function TextBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10}>
      <Text style={{ color: C.accent, fontSize: 15, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function TokenIcon({ uri, symbol, size = 36 }: { uri?: string; symbol: string; size?: number }) {
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.border }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.purple, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '700' }}>{symbol.slice(0, 2).toUpperCase()}</Text>
    </View>
  );
}

export const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  side: { width: 80 },
  title: { flex: 1, textAlign: 'center', color: C.text, fontSize: 18, fontWeight: '700' },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 14, marginHorizontal: 16, marginTop: 12, borderWidth: 1, borderColor: C.border },
  row: { flexDirection: 'row', alignItems: 'center' },
  h2: { color: C.text, fontSize: 16, fontWeight: '700', marginBottom: 8 },
  txt: { color: C.text, fontSize: 15 },
  dim: { color: C.dim, fontSize: 13 },
  btn: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: 'center', marginTop: 10 },
  btnT: { fontWeight: '700', fontSize: 15 },
  input: { backgroundColor: C.card, color: C.text, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
});
