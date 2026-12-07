import React from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { ActivityIndicator, Dialog, Portal, Text, TextInput, useTheme, Button } from 'react-native-paper';
import { radius, spacing } from '../../theme/tokens';

export const SectionCard: React.FC<{
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  style?: ViewStyle;
  children: React.ReactNode;
}> = ({ title, subtitle, right, style, children }) => {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline },
        style,
      ]}
    >
      {(title || right) && (
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleWrap}>
            {title ? (
              <Text variant="titleMedium" style={{ color: theme.colors.onSurface, fontWeight: '700' }}>
                {title}
              </Text>
            ) : null}
            {subtitle ? (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 2 }}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {right}
        </View>
      )}
      {children}
    </View>
  );
};

export const StatTile: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  onPress?: () => void;
}> = ({ label, value, hint, onPress }) => {
  const theme = useTheme();
  const body = (
    <View
      style={[
        styles.statTile,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline },
      ]}
    >
      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
        {label}
      </Text>
      <Text
        variant="headlineSmall"
        style={{ color: theme.colors.onSurface, fontWeight: '700', marginTop: 4 }}
      >
        {value}
      </Text>
      {hint ? (
        <Text variant="bodySmall" style={{ color: theme.colors.primary, marginTop: 4 }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );

  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1, flex: 1 })}>
      {body}
    </Pressable>
  );
};

export const AppInput: React.FC<{
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string;
  secureTextEntry?: boolean;
  multiline?: boolean;
  keyboardType?: 'default' | 'email-address' | 'numeric' | 'decimal-pad';
}> = ({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  secureTextEntry,
  multiline,
  keyboardType = 'default',
}) => {
  const theme = useTheme();
  return (
    <View style={styles.inputGroup}>
      <TextInput
        mode="outlined"
        label={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        error={Boolean(error)}
        secureTextEntry={secureTextEntry}
        multiline={multiline}
        numberOfLines={multiline ? 4 : 1}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
      />
      {error ? (
        <Text variant="labelSmall" style={{ color: theme.colors.error, marginTop: 4 }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.emptyBox,
        { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.outline },
      ]}
    >
      <Text variant="titleMedium" style={{ color: theme.colors.onSurface, fontWeight: '600' }}>
        {title}
      </Text>
      <Text
        variant="bodySmall"
        style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 6 }}
      >
        {description}
      </Text>
      {actionLabel && onAction ? (
        <Button mode="contained" onPress={onAction} style={{ marginTop: spacing.md }}>
          {actionLabel}
        </Button>
      ) : null}
    </View>
  );
};

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading workspace...' }) => {
  const theme = useTheme();
  return (
    <View style={styles.loadingWrap}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: spacing.md }}>
        {label}
      </Text>
    </View>
  );
};

export const ConfirmDialog: React.FC<{
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({ visible, title, message, confirmLabel = 'Confirm', onCancel, onConfirm }) => (
  <Portal>
    <Dialog visible={visible} onDismiss={onCancel}>
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Content>
        <Text variant="bodyMedium">{message}</Text>
      </Dialog.Content>
      <Dialog.Actions>
        <Button onPress={onCancel}>Cancel</Button>
        <Button mode="contained" onPress={onConfirm}>
          {confirmLabel}
        </Button>
      </Dialog.Actions>
    </Dialog>
  </Portal>
);

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  cardTitleWrap: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  statTile: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    minWidth: 130,
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  emptyBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
});
