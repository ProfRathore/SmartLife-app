import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Chip, FAB, Modal, Portal, ProgressBar, Text, useTheme } from 'react-native-paper';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { AppInput, EmptyState, SectionCard } from '../components/ui/DesignSystem';
import { habitFormSchema, type HabitFormValues } from '../validation/schemas';
import { useAppDispatch, useAppSelector } from '../store';
import { toggleHabitInState, toggleHabitOfflineSafe } from '../store/workspaceSlice';
import { mobileApi } from '../services/apiClient';
import { pastNDaysIso, todayIsoDate } from '../utils/format';
import { spacing } from '../theme/tokens';

export const HabitsScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const habits = useAppSelector((s) => s.workspace.snapshot?.habits || []);
  const [modalOpen, setModalOpen] = useState(false);

  const last7 = pastNDaysIso(7);
  const today = todayIsoDate();

  const form = useForm<HabitFormValues>({
    resolver: zodResolver(habitFormSchema),
    defaultValues: { name: '', category: 'Health', targetPerWeek: 5, reminderTime: '08:00' },
  });

  const onSaveHabit = form.handleSubmit(async (values) => {
    try {
      const created = await mobileApi.createHabit(values);
      dispatch(toggleHabitInState(created));
    } catch {
      dispatch(
        toggleHabitInState({
          id: `local_habit_${Date.now()}`,
          name: values.name,
          category: values.category,
          targetPerWeek: values.targetPerWeek,
          reminderTime: values.reminderTime ?? null,
          createdAt: new Date().toISOString(),
          completedDates: [],
          currentStreak: 0,
          bestStreak: 0,
        })
      );
    }
    form.reset();
    setModalOpen(false);
  });

  return (
    <ScreenContainer scroll={false}>
      <FlatList
        data={habits}
        keyExtractor={(h) => h.id}
        renderItem={({ item }) => {
          const weekDone = last7.filter((d) => item.completedDates.includes(d)).length;
          const pct = Math.min(1, weekDone / Math.max(1, item.targetPerWeek));
          const doneToday = item.completedDates.includes(today);
          return (
            <SectionCard
              title={item.name}
              subtitle={`${item.category} · Streak ${item.currentStreak}d (Best ${item.bestStreak}d)`}
              right={
                <Button
                  mode={doneToday ? 'contained' : 'outlined'}
                  compact
                  onPress={() => dispatch(toggleHabitOfflineSafe({ habitId: item.id, date: today }))}
                >
                  {doneToday ? 'Done' : 'Check In'}
                </Button>
              }
            >
              <View style={styles.daysRow}>
                {last7.map((d) => {
                  const checked = item.completedDates.includes(d);
                  return (
                    <Chip
                      key={d}
                      compact
                      selected={checked}
                      onPress={() => dispatch(toggleHabitOfflineSafe({ habitId: item.id, date: d }))}
                    >
                      {d.slice(8)}
                    </Chip>
                  );
                })}
              </View>
              <ProgressBar progress={pct} style={{ height: 6, borderRadius: 4, marginTop: spacing.md }} />
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
                {weekDone}/{item.targetPerWeek} target this week
              </Text>
            </SectionCard>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            title="No habits tracked"
            description="Create a daily or weekly habit to track streaks offline and online."
            actionLabel="Add Habit"
            onAction={() => setModalOpen(true)}
          />
        }
        contentContainerStyle={{ paddingBottom: 88 }}
      />

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color={theme.colors.onPrimary}
        onPress={() => setModalOpen(true)}
      />

      <Portal>
        <Modal
          visible={modalOpen}
          onDismiss={() => setModalOpen(false)}
          contentContainerStyle={[styles.modalBox, { backgroundColor: theme.colors.surface }]}
        >
          <Text variant="titleLarge" style={{ fontWeight: '700', marginBottom: spacing.md }}>
            New Habit
          </Text>
          <Controller
            control={form.control}
            name="name"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Habit Name"
                value={value}
                onChangeText={onChange}
                error={form.formState.errors.name?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="category"
            render={({ field: { onChange, value } }) => (
              <AppInput label="Category" value={value} onChangeText={onChange} />
            )}
          />
          <View style={styles.modalActions}>
            <Button onPress={() => setModalOpen(false)}>Cancel</Button>
            <Button mode="contained" onPress={onSaveHabit}>
              Save Habit
            </Button>
          </View>
        </Modal>
      </Portal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
  },
  modalBox: {
    margin: spacing.lg,
    padding: spacing.xl,
    borderRadius: 16,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
});
