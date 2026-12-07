import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { StatusBar } from 'expo-status-bar';
import { store, useAppDispatch, useAppSelector } from './src/store';
import { bootstrapSession } from './src/store/authSlice';
import { countPendingMutations, runOutboxSync } from './src/store/offlineSlice';
import { subscribeNetworkSync } from './src/services/syncEngine';
import { configureAndroidNotifications } from './src/services/notifications';
import { smartLifeDarkTheme, smartLifeLightTheme } from './src/theme/tokens';
import { RootNavigator } from './src/navigation/RootNavigator';

const SmartLifeAppShell: React.FC = () => {
  const dispatch = useAppDispatch();
  const themeMode = useAppSelector((s) => s.workspace.snapshot?.preferences.theme || 'light');

  useEffect(() => {
    void dispatch(bootstrapSession());
    void dispatch(countPendingMutations());
    void configureAndroidNotifications();
    const unsubscribe = subscribeNetworkSync(() => {
      void dispatch(runOutboxSync());
    });
    return () => unsubscribe();
  }, [dispatch]);

  const paperTheme = themeMode === 'dark' ? smartLifeDarkTheme : smartLifeLightTheme;

  return (
    <PaperProvider theme={paperTheme}>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
      <RootNavigator />
    </PaperProvider>
  );
};

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Provider store={store}>
          <SmartLifeAppShell />
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
