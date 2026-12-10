import { useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { Candle } from '../api/types.ts';
import { fmtUsd } from '../alerts/engine.ts';
import { C } from './theme.ts';

export function LineChart({ candles, height = 180 }: { candles: Candle[]; height?: number }) {
  const [w, setW] = useState(0);
  const { line, area, min, max, up } = useMemo(() => {
    const closes = candles.map((c) => c[4]).filter((x) => Number.isFinite(x));
    if (closes.length < 2 || w === 0) return { line: '', area: '', min: 0, max: 0, up: true };
    const mn = Math.min(...closes);
    const mx = Math.max(...closes);
    const span = mx - mn || mx || 1;
    const pad = 8;
    const pts = closes.map((v, i) => [
      (i / (closes.length - 1)) * w,
      pad + (1 - (v - mn) / span) * (height - pad * 2),
    ]);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    return {
      line: d,
      area: `${d} L${w},${height} L0,${height} Z`,
      min: mn,
      max: mx,
      up: closes[closes.length - 1] >= closes[0],
    };
  }, [candles, w, height]);
  const color = up ? C.up : C.down;
  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height }}>
      {line ? (
        <>
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.35} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Path d={area} fill="url(#g)" />
            <Path d={line} stroke={color} strokeWidth={2} fill="none" />
          </Svg>
          <Text style={[s.lbl, { top: 0 }]}>{fmtUsd(max)}</Text>
          <Text style={[s.lbl, { bottom: 0 }]}>{fmtUsd(min)}</Text>
        </>
      ) : (
        <Text style={s.empty}>{candles.length ? '' : 'No chart data'}</Text>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  lbl: { position: 'absolute', right: 4, color: C.dim, fontSize: 11 },
  empty: { color: C.dim, textAlign: 'center', marginTop: 70 },
});
