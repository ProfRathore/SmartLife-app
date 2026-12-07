import React, { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, ProgressBar, Searchbar, Text, useTheme } from 'react-native-paper';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { LoadingState, SectionCard, StatTile } from '../components/ui/DesignSystem';
import { useAppDispatch, useAppSelector } from '../store';
import {
  recordFocusSessionLocally,
  refreshWorkspace,
  setGlobalSearchQuery,
  toggleHabitOfflineSafe,
  updateTaskStatusOfflineSafe,
} from '../store/workspaceSlice';
import { runOutboxSync } from '../store/offlineSlice';
import { mobileApi } from '../services/apiClient';
import { scheduleLocalReminder } from '../services/notifications';
import {
  computeAchievements,
  computeProductivityScore,
  currentMonthIso,
  formatCurrency,
  isTaskOverdue,
  todayIsoDate,
} from '../utils/format';
import { spacing } from '../theme/tokens';

export const DashboardScreen: React.FC<{ onNavigateTab: (tab: string) => void }> = ({ onNavigateTab }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { snapshot, syncing, globalSearchQuery } = useAppSelector((s) => s.workspace);
  const { isConnected, pendingCount } = useAppSelector((s) => s.offline);

  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);

  useEffect(() => {
    if (!focusRunning) return undefined;
    const timer = setInterval(() => {
      setFocusSeconds((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          const session = {
            id: `focus_${Date.now()}`,
            taskId: null,
            label: 'Deep Work Sprint',
            durationMinutes: 25,
            completedAt: new Date().toISOString(),
          };
          dispatch(recordFocusSessionLocally(session));
          void mobileApi.logFocusSession({
            taskId: null,
            label: session.label,
            durationMinutes: 25,
            completedAt: session.completedAt,
          });
          void scheduleLocalReminder('Focus Session Complete', '25 minutes of deep work logged!', new Date(Date.now() + 1000));
          return 25 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [focusRunning, dispatch]);

  const searchMatches = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!snapshot || !q) return [];
    const results: Array<{ kind: string; title: string; tab: string }> = [];
    snapshot.tasks.filter((t) => t.title.toLowerCase().includes(q)).slice(0, 4).forEach((t) => results.push({ kind: 'Task', title: t.title, tab: 'Tasks' }));
    snapshot.notes.filter((n) => n.title.toLowerCase().includes(q)).slice(0, 4).forEach((n) => results.push({ kind: 'Note', title: n.title, tab: 'Notes' }));
    snapshot.events.filter((e) => e.title.toLowerCase().includes(q)).slice(0, 3).forEach((e) => results.push({ kind: 'Event', title: e.title, tab: 'Calendar' }));
    return results;
  }, [snapshot, globalSearchQuery]);

  if (!snapshot) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingState />
      </ScreenContainer>
    );
  }

  const today = todayIsoDate();
  const thisMonth = currentMonthIso();
  const activeTasks = snapshot.tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress');
  const overdueCount = activeTasks.filter((t) => isTaskOverdue(t.dueDate, t.status)).length;
  const habitsToday = snapshot.habits.filter((h) => h.completedDates.includes(today)).length;
  const monthSpending = snapshot.transactions
    .filter((tx) => tx.type === 'expense' && tx.occurredOn.startsWith(thisMonth))
    .reduce((sum, tx) => sum + tx.amountCents, 0);

  const score = computeProductivityScore(snapshot.tasks, snapshot.habits, snapshot.focusSessions);
  const achievements = computeAchievements(snapshot.tasks, snapshot.habits, snapshot.focusSessions);

  const mins = String(Math.floor(focusSeconds / 60)).padStart(2, '0');
  const secs = String(focusSeconds % 60).padStart(2, '0');

  return (
    <ScreenContainer scroll={false} padded={false}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={() => {
              void dispatch(runOutboxSync());
              void dispatch(refreshWorkspace());
            }}
          />
        }
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text variant="headlineSmall" style={{ fontWeight: '700', color: theme.colors.onSurface }}>
              Hello, {snapshot.user.fullName.split(' ')[0]}
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {isConnected ? 'Synced online' : 'Offline mode active'}
              {pendingCount > 0 ? ` · ${pendingCount} queued sync` : ''}
            </Text>
          </View>
          <Button mode="contained-tonal" onPress={() => onNavigateTab('Assistant')}>
            AI Plan
          </Button>
        </View>

        <Searchbar
          placeholder="Global search tasks, notes, events..."
          value={globalSearchQuery}
          onChangeText={(q) => dispatch(setGlobalSearchQuery(q))}
          style={styles.searchbar}
        />

        {searchMatches.length > 0 ? (
          <SectionCard title="Search Results">
            {searchMatches.map((item, idx) => (
              <Button
                key={`${item.kind}_${idx}`}
                mode="text"
                onPress={() => {
                  dispatch(setGlobalSearchQuery(''));
                  onNavigateTab(item.tab);
                }}
                contentStyle={{ justifyContent: 'flex-start' }}
              >
                [{item.kind}] {item.title}
              </Button>
            ))}
          </SectionCard>
        ) : null}

        <View style={styles.statGrid}>
          <StatTile
            label="Productivity Score"
            value={`${score}%`}
            hint="Daily composite"
            onPress={() => onNavigateTab('Analytics')}
          />
          <StatTile
            label="Active Tasks"
            value={activeTasks.length}
            hint={overdueCount > 0 ? `${overdueCount} overdue` : 'On schedule'}
            onPress={() => onNavigateTab('Tasks')}
          />
        </View>

        <View style={[styles.statGrid, { marginTop: spacing.md, marginBottom: spacing.md }]}>
          <StatTile
            label="Habits Today"
            value={`${habitsToday}/${snapshot.habits.length}`}
            hint="Check in daily"
            onPress={() => onNavigateTab('Habits')}
          />
          <StatTile
            label="Month Spending"
            value={formatCurrency(monthSpending, snapshot.preferences.currency)}
            hint="Budget tracker"
            onPress={() => onNavigateTab('Finance')}
          />
        </View>

        <SectionCard
          title="Pomodoro Focus Timer"
          subtitle="Tracks deep work sprints and updates your productivity score."
        >
          <View style={styles.focusRow}>
            <Text variant="displaySmall" style={{ fontWeight: '700', color: theme.colors.primary }}>
              {mins}:{secs}
            </Text>
            <View style={styles.focusActions}>
              <Button mode="contained" onPress={() => setFocusRunning((r) => !r)}>
                {focusRunning ? 'Pause' : 'Start 25m'}
              </Button>
              <Button
                mode="outlined"
                onPress={() => {
                  setFocusRunning(false);
                  setFocusSeconds(25 * 60);
                }}
              >
                Reset
              </Button>
            </View>
          </View>
        </SectionCard>

        <SectionCard
          title="Priority Queue"
          right={<Button onPress={() => onNavigateTab('Tasks')}>All Tasks</Button>}
        >
          {activeTasks.slice(0, 4).map((task) => (
            <View key={task.id} style={styles.listRow}>
              <IconButton
                icon={task.status === 'completed' ? 'check-circle' : 'circle-outline'}
                onPress={() =>
                  dispatch(
                    updateTaskStatusOfflineSafe({
                      id: task.id,
                      status: task.status === 'completed' ? 'pending' : 'completed',
                    })
                  )
                }
              />
              <View style={{ flex: 1 }}>
                <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                  {task.title}
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {task.category} · {task.priority.toUpperCase()}
                  {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                </Text>
              </View>
            </View>
          ))}
        </SectionCard>

        <SectionCard
          title="Daily Habits"
          right={<Button onPress={() => onNavigateTab('Habits')}>Tracker</Button>}
        >
          <View style={styles.chipWrap}>
            {snapshot.habits.map((habit) => {
              const done = habit.completedDates.includes(today);
              return (
                <Chip
                  key={habit.id}
                  selected={done}
                  onPress={() => dispatch(toggleHabitOfflineSafe({ habitId: habit.id }))}
                  style={{ marginRight: spacing.sm, marginBottom: spacing.sm }}
                >
                  {habit.name} ({habit.currentStreak}d)
                </Chip>
              );
            })}
          </View>
        </SectionCard>

        <SectionCard title="Achievement Badges" subtitle="Earned from tasks, habits, and deep work">
          {achievements.map((badge) => (
            <View key={badge.id} style={styles.badgeItem}>
              <View style={styles.badgeHeader}>
                <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                  {badge.title} {badge.unlocked ? '★' : ''}
                </Text>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {badge.progress}/{badge.target}
                </Text>
              </View>
              <ProgressBar
                progress={badge.target > 0 ? badge.progress / badge.target : 0}
                style={{ height: 6, borderRadius: 4, marginTop: 4 }}
              />
            </View>
          ))}
        </SectionCard>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  searchbar: {
    marginBottom: spacing.md,
  },
  statGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  focusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  focusActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  badgeItem: {
    marginBottom: spacing.md,
  },
  badgeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
