import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { NavCtx, type Route } from './src/ui/nav.ts';
import { WatchlistScreen } from './src/ui/screens/WatchlistScreen.tsx';
import { SearchScreen } from './src/ui/screens/SearchScreen.tsx';
import { TokenScreen } from './src/ui/screens/TokenScreen.tsx';
import { SettingsScreen } from './src/ui/screens/SettingsScreen.tsx';
import { ensureNotificationPermission } from './src/notifications.ts';
import { registerBackgroundCheck } from './src/background.ts';
import { C } from './src/ui/theme.ts';

export default function App() {
  const [stack, setStack] = useState<Route[]>([{ name: 'watchlist' }]);
  const push = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const pop = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const nav = useMemo(() => ({ push, pop }), [push, pop]);

  useEffect(() => {
    ensureNotificationPermission().catch(() => {});
    registerBackgroundCheck(15).catch(() => {});
    // Tapping an alert opens the token's detail screen
    const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
      const mint = resp.notification.request.content.data?.mint;
      if (typeof mint === 'string') setStack([{ name: 'watchlist' }, { name: 'token', mint }]);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) {
        pop();
        return true;
      }
      return false;
    });
    return () => h.remove();
  }, [stack.length, pop]);

  const top = stack[stack.length - 1];
  return (
    <SafeAreaProvider>
      <NavCtx.Provider value={nav}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <StatusBar style="light" />
          {top.name === 'watchlist' && <WatchlistScreen key={stack.length} />}
          {top.name === 'search' && <SearchScreen />}
          {top.name === 'token' && <TokenScreen key={top.mint} mint={top.mint} />}
          {top.name === 'settings' && <SettingsScreen />}
        </SafeAreaView>
      </NavCtx.Provider>
    </SafeAreaProvider>
  );
}
