import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { AppInput, SectionCard } from '../components/ui/DesignSystem';
import { loginFormSchema, registerFormSchema, type LoginFormValues, type RegisterFormValues } from '../validation/schemas';
import { clearAuthError, loginUser, registerUser } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store';
import { spacing } from '../theme/tokens';

export const AuthScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector((s) => s.auth);
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  const onLogin = loginForm.handleSubmit((values) => {
    void dispatch(loginUser(values));
  });

  const onRegister = registerForm.handleSubmit((values) => {
    void dispatch(registerUser(values));
  });

  return (
    <ScreenContainer keyboardAware>
      <View style={styles.hero}>
        <Text variant="displaySmall" style={{ fontWeight: '800', color: theme.colors.primary }}>
          SmartLife
        </Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
          Offline-first Android productivity, schedule, notes, habits, and finance workspace.
        </Text>
      </View>

      <SegmentedButtons
        value={mode}
        onValueChange={(next) => {
          dispatch(clearAuthError());
          setMode(next as 'login' | 'register');
        }}
        buttons={[
          { value: 'login', label: 'Sign In' },
          { value: 'register', label: 'Create Account' },
        ]}
        style={{ marginBottom: spacing.lg }}
      />

      <SectionCard
        title={mode === 'login' ? 'Welcome back' : 'Create your SmartLife account'}
        subtitle="JWT credentials are encrypted inside Android Keystore via SecureStore."
      >
        {error ? (
          <View style={[styles.errorBanner, { backgroundColor: theme.colors.errorContainer }]}>
            <Text variant="bodySmall" style={{ color: theme.colors.error }}>
              {error}
            </Text>
          </View>
        ) : null}

        {mode === 'login' ? (
          <View>
            <Controller
              control={loginForm.control}
              name="email"
              render={({ field: { onChange, value } }) => (
                <AppInput
                  label="Email"
                  value={value}
                  onChangeText={onChange}
                  keyboardType="email-address"
                  error={loginForm.formState.errors.email?.message}
                />
              )}
            />
            <Controller
              control={loginForm.control}
              name="password"
              render={({ field: { onChange, value } }) => (
                <AppInput
                  label="Password"
                  value={value}
                  onChangeText={onChange}
                  secureTextEntry
                  error={loginForm.formState.errors.password?.message}
                />
              )}
            />
            <Button mode="contained" loading={loading} disabled={loading} onPress={onLogin}>
              Sign In
            </Button>
          </View>
        ) : (
          <View>
            <Controller
              control={registerForm.control}
              name="fullName"
              render={({ field: { onChange, value } }) => (
                <AppInput
                  label="Full Name"
                  value={value}
                  onChangeText={onChange}
                  error={registerForm.formState.errors.fullName?.message}
                />
              )}
            />
            <Controller
              control={registerForm.control}
              name="email"
              render={({ field: { onChange, value } }) => (
                <AppInput
                  label="Email"
                  value={value}
                  onChangeText={onChange}
                  keyboardType="email-address"
                  error={registerForm.formState.errors.email?.message}
                />
              )}
            />
            <Controller
              control={registerForm.control}
              name="password"
              render={({ field: { onChange, value } }) => (
                <AppInput
                  label="Password (8+ chars)"
                  value={value}
                  onChangeText={onChange}
                  secureTextEntry
                  error={registerForm.formState.errors.password?.message}
                />
              )}
            />
            <Button mode="contained" loading={loading} disabled={loading} onPress={onRegister}>
              Create Workspace
            </Button>
          </View>
        )}
      </SectionCard>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  hero: {
    marginTop: spacing.xl,
    marginBottom: spacing.xl,
  },
  errorBanner: {
    padding: spacing.md,
    borderRadius: 8,
    marginBottom: spacing.md,
  },
});
