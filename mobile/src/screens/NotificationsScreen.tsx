import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Chip, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { EmptyState, SectionCard } from '../components/ui/DesignSystem';
import { useAppDispatch, useAppSelector } from '../store';
import { refreshWorkspace } from '../store/workspaceSlice';
import { mobileApi } from '../services/apiClient';
import { scheduleLocalReminder } from '../services/notifications';
import { spacing } from '../theme/tokens';

export const NotificationsScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const notifications = useAppSelector((s) => s.workspace.snapshot?.notifications || []);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const items = useMemo(
    () => notifications.filter((n) => (filter === 'unread' ? !n.read : true)),
    [notifications, filter]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = async () => {
    await mobileApi.markAllNotificationsRead();
    await dispatch(refreshWorkspace());
  };

  const triggerQuickReminder = async () => {
    await scheduleLocalReminder(
      'SmartLife Check-In',
      'Review your priority tasks and log today’s habits.',
      new Date(Date.now() + 5000)
    );
  };

  return (
    <ScreenContainer scroll={false}>
      <View style={styles.headerRow}>
        <Text variant="titleLarge" style={{ fontWeight: '700' }}>
          Notifications ({unreadCount} unread)
        </Text>
        <Button compact onPress={() => void markAllRead()} disabled={unreadCount === 0}>
          Mark all read
        </Button>
      </View>

      <SegmentedButtons
        value={filter}
        onValueChange={(v) => setFilter(v as 'all' | 'unread')}
        buttons={[
          { value: 'all', label: `All (${notifications.length})` },
          { value: 'unread', label: `Unread (${unreadCount})` },
        ]}
        style={{ marginBottom: spacing.md }}
      />

      <Button
        mode="outlined"
        onPress={() => void triggerQuickReminder()}
        style={{ marginBottom: spacing.md }}
      >
        Schedule 5s Android Test Reminder
      </Button>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <SectionCard
            title={item.title}
            subtitle={item.createdAt.slice(0, 16).replace('T', ' ')}
            right={<Chip compact>{item.read ? 'Read' : item.category}</Chip>}
          >
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {item.body}
            </Text>
          </SectionCard>
        )}
        ListEmptyComponent={
          <EmptyState
            title="All caught up"
            description="Task reminders, calendar alerts, and budget warnings appear here."
          />
        }
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
});
