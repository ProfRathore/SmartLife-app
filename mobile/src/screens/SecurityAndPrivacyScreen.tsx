import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Switch, Text, TextInput, useTheme } from 'react-native-paper';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { ConfirmDialog, SectionCard } from '../components/ui/DesignSystem';
import { useAppDispatch, useAppSelector } from '../store';
import { forceSignOut, toggleBiometricLock } from '../store/authSlice';
import { patchPreferencesLocally } from '../store/workspaceSlice';
import { checkBiometricCapability, promptBiometricUnlock } from '../services/biometrics';
import { api, mobileApi } from '../services/apiClient';
import { spacing } from '../theme/tokens';

export const SecurityAndPrivacyScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const snapshot = useAppSelector((s) => s.workspace.snapshot);
  const { biometricEnabled } = useAppSelector((s) => s.auth);

  const [resetEmail, setResetEmail] = useState(snapshot?.user.email || '');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  if (!snapshot) return null;

  const togglePref = async (key: keyof typeof snapshot.preferences, value: boolean) => {
    dispatch(patchPreferencesLocally({ [key]: value }));
    try {
      await mobileApi.updatePreferences({ [key]: value });
    } catch {
      // optimistic local preference retained until sync
    }
  };

  const handleTestBiometric = async () => {
    const cap = await checkBiometricCapability();
    if (!cap.supported || !cap.enrolled) {
      setStatusMessage('No enrolled Android biometric hardware detected; device PIN fallback applies.');
      return;
    }
    const ok = await promptBiometricUnlock();
    setStatusMessage(ok ? 'Biometric verification succeeded.' : 'Biometric prompt was cancelled.');
  };

  const handleRequestReset = async () => {
    try {
      await api.post('/auth/password-reset/request/', { email: resetEmail.trim() });
      setStatusMessage('If the email matches an account, a verification code has been issued.');
    } catch {
      setStatusMessage('Unable to contact server for password reset right now.');
    }
  };

  const handleConfirmReset = async () => {
    if (resetCode.length !== 6 || newPassword.length < 8) {
      setStatusMessage('Enter the 6-digit code and a new password of at least 8 characters.');
      return;
    }
    try {
      await api.post('/auth/password-reset/confirm/', {
        email: resetEmail.trim(),
        code: resetCode.trim(),
        newPassword,
      });
      setStatusMessage('Password updated. Active sessions revoked.');
      setResetCode('');
      setNewPassword('');
    } catch {
      setStatusMessage('Verification code invalid or expired.');
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteConfirmOpen(false);
    try {
      await api.delete('/auth/account/');
      dispatch(forceSignOut());
    } catch {
      setStatusMessage('Account deletion requires an active online connection.');
    }
  };

  return (
    <ScreenContainer scroll={false} padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        {statusMessage ? (
          <SectionCard title="Security Status">
            <Text variant="bodySmall" style={{ color: theme.colors.primary }}>
              {statusMessage}
            </Text>
          </SectionCard>
        ) : null}

        <SectionCard
          title="App Lock & Biometrics"
          subtitle="Require Android fingerprint/face or device PIN when launching SmartLife"
        >
          <View style={styles.rowBetween}>
            <Text variant="bodyMedium">Enable Biometric App Lock</Text>
            <Switch
              value={biometricEnabled}
              onValueChange={(v) => void dispatch(toggleBiometricLock(v))}
            />
          </View>
          <Button mode="outlined" onPress={() => void handleTestBiometric()} style={{ marginTop: spacing.sm }}>
            Test Biometric Prompt
          </Button>
        </SectionCard>

        <SectionCard
          title="Notification & Privacy Controls"
          subtitle="Granular local reminder & digest toggles"
        >
          <View style={styles.rowBetween}>
            <Text variant="bodyMedium">Task Due Reminders</Text>
            <Switch
              value={snapshot.preferences.notifyTasks}
              onValueChange={(v) => void togglePref('notifyTasks', v)}
            />
          </View>
          <View style={styles.rowBetween}>
            <Text variant="bodyMedium">Monthly Budget Alerts</Text>
            <Switch
              value={snapshot.preferences.notifyBudgetAlerts}
              onValueChange={(v) => void togglePref('notifyBudgetAlerts', v)}
            />
          </View>
          <View style={styles.rowBetween}>
            <Text variant="bodyMedium">Habit Streak Reminders</Text>
            <Switch
              value={snapshot.preferences.notifyHabitReminders}
              onValueChange={(v) => void togglePref('notifyHabitReminders', v)}
            />
          </View>
          <View style={styles.rowBetween}>
            <Text variant="bodyMedium">Weekly Productivity Digest</Text>
            <Switch
              value={snapshot.preferences.weeklyDigest}
              onValueChange={(v) => void togglePref('weeklyDigest', v)}
            />
          </View>
          <View style={styles.chipRow}>
            <Chip compact>
              {snapshot.user.emailVerified ? 'Email Verified' : 'Verification Pending'}
            </Chip>
          </View>
        </SectionCard>

        <SectionCard title="Password Reset" subtitle="Request a 6-digit verification code and rotate credentials">
          <TextInput
            mode="outlined"
            label="Account Email"
            value={resetEmail}
            onChangeText={setResetEmail}
            autoCapitalize="none"
            style={styles.gap}
          />
          <Button mode="contained-tonal" onPress={() => void handleRequestReset()} style={styles.gap}>
            Send Reset Code
          </Button>
          <TextInput
            mode="outlined"
            label="6-Digit Verification Code"
            value={resetCode}
            onChangeText={setResetCode}
            keyboardType="numeric"
            style={styles.gap}
          />
          <TextInput
            mode="outlined"
            label="New Password (8+ characters)"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            style={styles.gap}
          />
          <Button mode="contained" onPress={() => void handleConfirmReset()}>
            Confirm Password Change
          </Button>
        </SectionCard>

        <SectionCard title="Danger Zone" subtitle="Permanently delete your account and workspace records">
          <Button mode="contained" buttonColor={theme.colors.error} onPress={() => setDeleteConfirmOpen(true)}>
            Delete SmartLife Account
          </Button>
        </SectionCard>
      </ScrollView>

      <ConfirmDialog
        visible={deleteConfirmOpen}
        title="Delete Account Permanently?"
        message="This action removes your profile, tasks, notes, habits, and financial ledger from the server."
        confirmLabel="Delete Forever"
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => void handleDeleteAccount()}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  chipRow: { flexDirection: 'row', marginTop: spacing.sm },
  gap: { marginBottom: spacing.sm },
});
