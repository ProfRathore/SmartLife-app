import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { EmptyState, SectionCard } from '../components/ui/DesignSystem';
import { useAppDispatch, useAppSelector } from '../store';
import { addLocalEvent } from '../store/workspaceSlice';
import { mobileApi } from '../services/apiClient';
import { pastNDaysIso, todayIsoDate } from '../utils/format';
import { spacing } from '../theme/tokens';

const TIME_BLOCKS = ['08:00', '10:00', '13:00', '15:00', '17:00', '19:00'];

export const PlannerScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const snapshot = useAppSelector((s) => s.workspace.snapshot);
  const [scope, setScope] = useState<'daily' | 'weekly'>('daily');
  const [selectedDay, setSelectedDay] = useState(todayIsoDate());

  const weekDays = useMemo(() => {
    const base = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return {
        iso: d.toISOString().slice(0, 10),
        shortLabel: d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }),
      };
    });
  }, []);

  if (!snapshot) return null;

  const dayEvents = snapshot.events.filter((e) => e.startTime.startsWith(selectedDay));
  const pendingTasks = snapshot.tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress');
  const dueSelectedDay = pendingTasks.filter((t) => t.dueDate === selectedDay);

  const scheduleTaskIntoSlot = async (taskId: string, title: string, hhmm: string) => {
    const [hh, mm] = hhmm.split(':').map(Number);
    const start = new Date(`${selectedDay}T${hhmm}:00.000Z`);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const payload = {
      title: `Focus: ${title}`,
      description: `Scheduled time-block for task ${taskId}`,
      category: 'Focus',
      location: 'Planner Block',
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      recurrence: 'none' as const,
      reminderMinutes: 10,
    };

    try {
      const created = await mobileApi.createEvent(payload);
      dispatch(addLocalEvent(created));
    } catch {
      const now = new Date().toISOString();
      dispatch(
        addLocalEvent({
          ...payload,
          id: `plan_${Date.now()}_${hh}${mm}`,
          allDay: false,
          createdAt: now,
          updatedAt: now,
        })
      );
    }
  };

  const recentDates = pastNDaysIso(7);
  const weeklyDoneCount = snapshot.tasks.filter(
    (t) => t.status === 'completed' && recentDates.includes(t.updatedAt.slice(0, 10))
  ).length;

  return (
    <ScreenContainer scroll={false} padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <SegmentedButtons
          value={scope}
          onValueChange={(v) => setScope(v as 'daily' | 'weekly')}
          buttons={[
            { value: 'daily', label: 'Daily Planner' },
            { value: 'weekly', label: 'Weekly Planner' },
          ]}
          style={{ marginBottom: spacing.md }}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
          {weekDays.map((d) => (
            <Chip
              key={d.iso}
              selected={selectedDay === d.iso}
              onPress={() => setSelectedDay(d.iso)}
              style={{ marginRight: spacing.xs }}
            >
              {d.shortLabel}
            </Chip>
          ))}
        </ScrollView>

        {scope === 'daily' ? (
          <>
            <SectionCard
              title={`Time Blocks · ${selectedDay}`}
              subtitle={`${dayEvents.length} scheduled block(s) · ${dueSelectedDay.length} task(s) due`}
            >
              {TIME_BLOCKS.map((slot) => {
                const slotEvent = dayEvents.find((e) => e.startTime.slice(11, 16) === slot);
                const nextTask = pendingTasks[0];
                return (
                  <View key={slot} style={[styles.slotRow, { borderColor: theme.colors.outline }]}>
                    <Text variant="labelLarge" style={styles.slotLabel}>
                      {slot}
                    </Text>
                    <View style={{ flex: 1 }}>
                      {slotEvent ? (
                        <Text variant="bodyMedium" style={{ fontWeight: '600', color: theme.colors.primary }}>
                          {slotEvent.title}
                        </Text>
                      ) : (
                        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                          Open block
                        </Text>
                      )}
                    </View>
                    {!slotEvent && nextTask ? (
                      <Button
                        compact
                        mode="outlined"
                        onPress={() => void scheduleTaskIntoSlot(nextTask.id, nextTask.title, slot)}
                      >
                        Assign Top Task
                      </Button>
                    ) : null}
                  </View>
                );
              })}
            </SectionCard>

            <SectionCard title="Unscheduled Backlog" subtitle="Tap any slot above or inspect due dates">
              {pendingTasks.length === 0 ? (
                <EmptyState title="Backlog clear" description="All pending tasks have been completed." />
              ) : (
                pendingTasks.slice(0, 6).map((t) => (
                  <View key={t.id} style={styles.backlogItem}>
                    <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                      {t.title}
                    </Text>
                    <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {t.category} · {t.priority.toUpperCase()} {t.dueDate ? `· Due ${t.dueDate}` : ''}
                    </Text>
                  </View>
                ))
              )}
            </SectionCard>
          </>
        ) : (
          <SectionCard
            title="7-Day Weekly Planner Summary"
            subtitle={`${weeklyDoneCount} task(s) completed this week`}
          >
            {weekDays.map((d) => {
              const countEvents = snapshot.events.filter((e) => e.startTime.startsWith(d.iso)).length;
              const countDue = pendingTasks.filter((t) => t.dueDate === d.iso).length;
              return (
                <View key={d.iso} style={[styles.slotRow, { borderColor: theme.colors.outline }]}>
                  <Text variant="bodyMedium" style={{ fontWeight: '600', flex: 1 }}>
                    {d.shortLabel} ({d.iso})
                  </Text>
                  <Chip compact style={{ marginRight: spacing.xs }}>
                    {countEvents} events
                  </Chip>
                  <Chip compact>{countDue} due</Chip>
                </View>
              );
            })}
          </SectionCard>
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  slotLabel: {
    width: 58,
    fontWeight: '700',
  },
  backlogItem: {
    paddingVertical: spacing.xs,
  },
});
