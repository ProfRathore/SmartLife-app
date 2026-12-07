import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Chip, FAB, Modal, Portal, SegmentedButtons, Switch, Text, useTheme } from 'react-native-paper';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { AppInput, EmptyState, SectionCard } from '../components/ui/DesignSystem';
import { eventFormSchema, type EventFormValues } from '../validation/schemas';
import { useAppDispatch, useAppSelector } from '../store';
import { addLocalEvent } from '../store/workspaceSlice';
import { mobileApi } from '../services/apiClient';
import { todayIsoDate } from '../utils/format';
import { spacing } from '../theme/tokens';

export const CalendarScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const events = useAppSelector((s) => s.workspace.snapshot?.events || []);
  const tasks = useAppSelector((s) => s.workspace.snapshot?.tasks || []);

  const [mode, setMode] = useState<'day' | 'week' | 'month' | 'agenda'>('agenda');
  const [syncTaskDeadlines, setSyncTaskDeadlines] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const today = todayIsoDate();

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'Work',
      location: '',
      startTime: `${today}T09:00:00.000Z`,
      endTime: `${today}T10:00:00.000Z`,
      recurrence: 'none',
      reminderMinutes: 15,
    },
  });

  const timelineItems = useMemo(() => {
    const merged: Array<{ id: string; title: string; subtitle: string; badge: string; sortKey: string }> =
      events.map((e) => ({
        id: e.id,
        title: e.title,
        subtitle: `${e.startTime.slice(0, 16).replace('T', ' ')}${e.location ? ` · ${e.location}` : ''}`,
        badge: e.category,
        sortKey: e.startTime,
      }));

    if (syncTaskDeadlines) {
      tasks
        .filter((t) => t.dueDate && t.status !== 'archived')
        .forEach((t) => {
          merged.push({
            id: `task_due_${t.id}`,
            title: `Due: ${t.title}`,
            subtitle: `${t.dueDate} · ${t.priority.toUpperCase()}`,
            badge: 'Task Sync',
            sortKey: `${t.dueDate}T23:59:00Z`,
          });
        });
    }

    return merged
      .filter((item) => {
        if (mode === 'day') return item.sortKey.startsWith(today);
        if (mode === 'month') return item.sortKey.startsWith(today.slice(0, 7));
        return true;
      })
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [events, tasks, syncTaskDeadlines, mode, today]);

  const onSaveEvent = form.handleSubmit(async (values) => {
    try {
      const created = await mobileApi.createEvent(values);
      dispatch(addLocalEvent(created));
    } catch {
      const now = new Date().toISOString();
      dispatch(
        addLocalEvent({
          id: `local_evt_${Date.now()}`,
          title: values.title,
          description: values.description,
          category: values.category,
          location: values.location,
          startTime: values.startTime,
          endTime: values.endTime,
          allDay: false,
          recurrence: values.recurrence,
          reminderMinutes: values.reminderMinutes,
          createdAt: now,
          updatedAt: now,
        })
      );
    }
    form.reset();
    setModalOpen(false);
  });

  return (
    <ScreenContainer scroll={false}>
      <SegmentedButtons
        value={mode}
        onValueChange={(v) => setMode(v as 'day' | 'week' | 'month' | 'agenda')}
        buttons={[
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'agenda', label: 'Agenda' },
        ]}
        style={{ marginBottom: spacing.md }}
      />

      <View style={styles.syncRow}>
        <Text variant="bodyMedium">Sync Task Deadlines</Text>
        <Switch value={syncTaskDeadlines} onValueChange={setSyncTaskDeadlines} />
      </View>

      <FlatList
        data={timelineItems}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <SectionCard
            title={item.title}
            subtitle={item.subtitle}
            right={<Chip compact>{item.badge}</Chip>}
          >
            <View />
          </SectionCard>
        )}
        ListEmptyComponent={
          <EmptyState
            title="Schedule clear"
            description="No events or deadlines match the selected calendar range."
            actionLabel="Add Event"
            onAction={() => setModalOpen(true)}
          />
        }
        contentContainerStyle={{ paddingBottom: 88 }}
      />

      <FAB
        icon="calendar-plus"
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
            New Calendar Event
          </Text>
          <Controller
            control={form.control}
            name="title"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Event Title"
                value={value}
                onChangeText={onChange}
                error={form.formState.errors.title?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="location"
            render={({ field: { onChange, value } }) => (
              <AppInput label="Location" value={value} onChangeText={onChange} />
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
            <Button mode="contained" onPress={onSaveEvent}>
              Save Event
            </Button>
          </View>
        </Modal>
      </Portal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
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
