import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Switch, Text, useTheme } from 'react-native-paper';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { ConfirmDialog, SectionCard } from '../components/ui/DesignSystem';
import { useAppDispatch, useAppSelector } from '../store';
import { logoutUser, toggleBiometricLock } from '../store/authSlice';
import { patchPreferencesLocally } from '../store/workspaceSlice';
import { runOutboxSync } from '../store/offlineSlice';
import { mobileApi } from '../services/apiClient';
import { spacing } from '../theme/tokens';

export const SettingsScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const snapshot = useAppSelector((s) => s.workspace.snapshot);
  const { biometricEnabled } = useAppSelector((s) => s.auth);
  const { pendingCount, flushing } = useAppSelector((s) => s.offline);
  const [confirmLogout, setConfirmLogout] = useState(false);

  if (!snapshot) return null;

  const isDark = snapshot.preferences.theme === 'dark';

  const toggleTheme = async (dark: boolean) => {
    const nextTheme = dark ? 'dark' : 'light';
    dispatch(patchPreferencesLocally({ theme: nextTheme }));
    try {
      await mobileApi.updatePreferences({ theme: nextTheme });
    } catch {
      // queued/local preference retained
    }
  };

  const exportBackupJson = async () => {
    const uri = `${FileSystem.cacheDirectory}smartlife-backup.json`;
    await FileSystem.writeAsStringAsync(uri, JSON.stringify(snapshot, null, 2));
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
  };

  return (
    <ScreenContainer scroll={false} padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionCard title={snapshot.user.fullName} subtitle={`${snapshot.user.email} · ${snapshot.user.roleTitle}`}>
          <View style={styles.rowBetween}>
            <Text variant="bodyMedium">Dark Theme</Text>
            <Switch value={isDark} onValueChange={(v) => void toggleTheme(v)} />
          </View>
          <View style={styles.rowBetween}>
            <Text variant="bodyMedium">Biometric App Lock</Text>
            <Switch
              value={biometricEnabled}
              onValueChange={(v) => void dispatch(toggleBiometricLock(v))}
            />
          </View>
        </SectionCard>

        <SectionCard
          title="Offline Synchronization"
          subtitle={`${pendingCount} pending local changes in SQLite outbox`}
        >
          <Button
            mode="contained-tonal"
            loading={flushing}
            onPress={() => void dispatch(runOutboxSync())}
          >
            Sync Offline Queue Now
          </Button>
        </SectionCard>

        <SectionCard title="Backup & Export" subtitle="Portable JSON archive of your SmartLife data">
          <Button mode="outlined" onPress={() => void exportBackupJson()}>
            Export Workspace JSON
          </Button>
        </SectionCard>

        <View style={{ marginTop: spacing.md }}>
          <Button mode="contained" buttonColor={theme.colors.error} onPress={() => setConfirmLogout(true)}>
            Sign Out
          </Button>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirmLogout}
        title="Sign Out"
        message="This clears local SQLite caches and revokes your encrypted Android SecureStore tokens."
        confirmLabel="Sign Out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          void dispatch(logoutUser());
        }}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
});
