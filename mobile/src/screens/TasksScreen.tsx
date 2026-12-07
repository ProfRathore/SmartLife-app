import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Chip,
  FAB,
  IconButton,
  Modal,
  Portal,
  Searchbar,
  SegmentedButtons,
  Text,
  useTheme,
} from 'react-native-paper';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { AppInput, EmptyState, SectionCard } from '../components/ui/DesignSystem';
import { taskFormSchema, type TaskFormValues } from '../validation/schemas';
import { useAppDispatch, useAppSelector } from '../store';
import { createTaskOfflineSafe, updateTaskStatusOfflineSafe } from '../store/workspaceSlice';
import type { TaskItem, TaskStatus } from '../types/models';
import { spacing } from '../theme/tokens';

const KANBAN_COLUMNS: Array<{ key: TaskStatus; label: string }> = [
  { key: 'pending', label: 'Pending' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'archived', label: 'Archived' },
];

export const TasksScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const tasks = useAppSelector((s) => s.workspace.snapshot?.tasks || []);

  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [modalVisible, setModalVisible] = useState(false);

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'Work',
      priority: 'medium',
      status: 'pending',
      dueDate: null,
      recurrence: 'none',
    },
  });

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [tasks, query, statusFilter]);

  const handleCreateTask = form.handleSubmit(async (values) => {
    await dispatch(createTaskOfflineSafe(values));
    form.reset();
    setModalVisible(false);
  });

  const renderTaskCard = (item: TaskItem) => (
    <SectionCard
      key={item.id}
      title={item.title}
      subtitle={`${item.category} · ${item.priority.toUpperCase()}${item.dueDate ? ` · Due ${item.dueDate}` : ''}`}
      right={
        <IconButton
          icon={item.status === 'completed' ? 'check-circle' : 'checkbox-blank-circle-outline'}
          onPress={() =>
            dispatch(
              updateTaskStatusOfflineSafe({
                id: item.id,
                status: item.status === 'completed' ? 'pending' : 'completed',
              })
            )
          }
        />
      }
    >
      {item.description ? (
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginBottom: spacing.sm }}>
          {item.description}
        </Text>
      ) : null}
      <View style={styles.chipRow}>
        {(['pending', 'in_progress', 'completed'] as TaskStatus[]).map((st) => (
          <Chip
            key={st}
            selected={item.status === st}
            compact
            onPress={() => dispatch(updateTaskStatusOfflineSafe({ id: item.id, status: st }))}
            style={{ marginRight: spacing.xs }}
          >
            {st.replace('_', ' ')}
          </Chip>
        ))}
      </View>
    </SectionCard>
  );

  return (
    <ScreenContainer scroll={false}>
      <View style={styles.topControls}>
        <SegmentedButtons
          value={viewMode}
          onValueChange={(v) => setViewMode(v as 'list' | 'kanban')}
          buttons={[
            { value: 'list', label: 'List View' },
            { value: 'kanban', label: 'Kanban Board' },
          ]}
          style={{ marginBottom: spacing.md }}
        />
        <Searchbar placeholder="Search tasks..." value={query} onChangeText={setQuery} />
        {viewMode === 'list' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.sm }}>
            {(['all', 'pending', 'in_progress', 'completed', 'archived'] as const).map((st) => (
              <Chip
                key={st}
                selected={statusFilter === st}
                onPress={() => setStatusFilter(st)}
                style={{ marginRight: spacing.xs }}
              >
                {st.replace('_', ' ')}
              </Chip>
            ))}
          </ScrollView>
        ) : null}
      </View>

      {viewMode === 'list' ? (
        <FlatList
          data={filteredTasks}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => renderTaskCard(item)}
          ListEmptyComponent={
            <EmptyState
              title="No matching tasks"
              description="Tap the + button below to create an offline-safe task."
              actionLabel="New Task"
              onAction={() => setModalVisible(true)}
            />
          }
          contentContainerStyle={{ paddingBottom: 88 }}
        />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
          {KANBAN_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.key);
            return (
              <View key={col.key} style={[styles.kanbanCol, { borderColor: theme.colors.outline }]}>
                <Text variant="titleSmall" style={{ fontWeight: '700', marginBottom: spacing.sm }}>
                  {col.label} ({colTasks.length})
                </Text>
                <ScrollView>
                  {colTasks.map((t) => renderTaskCard(t))}
                </ScrollView>
              </View>
            );
          })}
        </ScrollView>
      )}

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color={theme.colors.onPrimary}
        onPress={() => setModalVisible(true)}
      />

      <Portal>
        <Modal
          visible={modalVisible}
          onDismiss={() => setModalVisible(false)}
          contentContainerStyle={[styles.modalBox, { backgroundColor: theme.colors.surface }]}
        >
          <Text variant="titleLarge" style={{ fontWeight: '700', marginBottom: spacing.md }}>
            New Task
          </Text>
          <Controller
            control={form.control}
            name="title"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Title"
                value={value}
                onChangeText={onChange}
                error={form.formState.errors.title?.message}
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
          <Controller
            control={form.control}
            name="description"
            render={({ field: { onChange, value } }) => (
              <AppInput label="Description" value={value} onChangeText={onChange} multiline />
            )}
          />
          <View style={styles.modalActions}>
            <Button onPress={() => setModalVisible(false)}>Cancel</Button>
            <Button mode="contained" onPress={handleCreateTask}>
              Save Task
            </Button>
          </View>
        </Modal>
      </Portal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  topControls: {
    marginBottom: spacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  kanbanCol: {
    width: 290,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    marginRight: spacing.md,
    marginBottom: spacing.xl,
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
