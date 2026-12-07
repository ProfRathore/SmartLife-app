import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Text, TextInput, useTheme } from 'react-native-paper';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { SectionCard } from '../components/ui/DesignSystem';
import { useAppDispatch, useAppSelector } from '../store';
import { refreshWorkspace, updateTaskStatusOfflineSafe } from '../store/workspaceSlice';
import { mobileApi } from '../services/apiClient';
import { scheduleLocalReminder } from '../services/notifications';
import type { TaskPriority, TaskStatus } from '../types/models';
import { spacing } from '../theme/tokens';

export const TaskDetailScreen: React.FC<{ taskId: string; onClose: () => void }> = ({ taskId, onClose }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const tasks = useAppSelector((s) => s.workspace.snapshot?.tasks || []);
  const task = tasks.find((t) => t.id === taskId);

  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority || 'medium');
  const [dependsOnTaskId, setDependsOnTaskId] = useState<string | null>(task?.dependsOnTaskId ?? null);
  const [saving, setSaving] = useState(false);

  if (!task) {
    return (
      <ScreenContainer>
        <Text>Task not found.</Text>
        <Button onPress={onClose}>Back</Button>
      </ScreenContainer>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      await mobileApi.updateTask(task.id, {
        title: title.trim() || task.title,
        description,
        priority,
        dependsOnTaskId,
      });
      await dispatch(refreshWorkspace());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleReminderIn1Hour = async () => {
    await scheduleLocalReminder(
      `Task Reminder: ${task.title}`,
      task.description || 'Scheduled follow-up from SmartLife Tasks.',
      new Date(Date.now() + 60 * 60 * 1000)
    );
  };

  const blockingTask = tasks.find((t) => t.id === dependsOnTaskId);
  const blockerIncomplete = Boolean(blockingTask && blockingTask.status !== 'completed');

  return (
    <ScreenContainer scroll={false} keyboardAware padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <IconButton icon="arrow-left" onPress={onClose} />
          <Text variant="titleLarge" style={{ fontWeight: '700', flex: 1 }}>
            Edit Task & Dependencies
          </Text>
          <Button mode="contained" loading={saving} onPress={() => void handleSave()}>
            Save
          </Button>
        </View>

        <SectionCard title="Task Details">
          <TextInput mode="outlined" label="Title" value={title} onChangeText={setTitle} style={styles.gap} />
          <TextInput
            mode="outlined"
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            style={styles.gap}
          />
          <Text variant="labelLarge" style={{ marginBottom: spacing.xs }}>
            Priority
          </Text>
          <View style={styles.chipWrap}>
            {(['low', 'medium', 'high', 'urgent'] as TaskPriority[]).map((p) => (
              <Chip
                key={p}
                selected={priority === p}
                onPress={() => setPriority(p)}
                style={{ marginRight: spacing.xs, marginBottom: spacing.xs }}
              >
                {p.toUpperCase()}
              </Chip>
            ))}
          </View>
          <Text variant="labelLarge" style={{ marginTop: spacing.sm, marginBottom: spacing.xs }}>
            Workflow Status
          </Text>
          <View style={styles.chipWrap}>
            {(['pending', 'in_progress', 'completed', 'archived'] as TaskStatus[]).map((st) => (
              <Chip
                key={st}
                selected={task.status === st}
                disabled={st === 'completed' && blockerIncomplete}
                onPress={() => dispatch(updateTaskStatusOfflineSafe({ id: task.id, status: st }))}
                style={{ marginRight: spacing.xs, marginBottom: spacing.xs }}
              >
                {st.replace('_', ' ')}
              </Chip>
            ))}
          </View>
          {blockerIncomplete ? (
            <Text variant="labelSmall" style={{ color: theme.colors.error, marginTop: 4 }}>
              Blocked by incomplete prerequisite: {blockingTask?.title}
            </Text>
          ) : null}
        </SectionCard>

        <SectionCard title="Prerequisite Dependency" subtitle="Optional blocker task that must finish first">
          <View style={styles.chipWrap}>
            <Chip
              selected={dependsOnTaskId === null}
              onPress={() => setDependsOnTaskId(null)}
              style={{ marginRight: spacing.xs, marginBottom: spacing.xs }}
            >
              No Dependency
            </Chip>
            {tasks
              .filter((other) => other.id !== task.id)
              .slice(0, 6)
              .map((other) => (
                <Chip
                  key={other.id}
                  selected={dependsOnTaskId === other.id}
                  onPress={() => setDependsOnTaskId(other.id)}
                  style={{ marginRight: spacing.xs, marginBottom: spacing.xs }}
                >
                  {other.title}
                </Chip>
              ))}
          </View>
        </SectionCard>

        <SectionCard title="Reminders & Subtasks">
          <Button mode="outlined" onPress={() => void handleReminderIn1Hour()} style={styles.gap}>
            Schedule Android Reminder (+1 hour)
          </Button>
          {task.subtasks.length === 0 ? (
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              No subtasks attached.
            </Text>
          ) : (
            task.subtasks.map((sub) => (
              <Text key={sub.id} variant="bodyMedium" style={{ paddingVertical: 4 }}>
                {sub.completed ? '[x]' : '[ ]'} {sub.title}
              </Text>
            ))
          )}
        </SectionCard>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  topBar: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  gap: { marginBottom: spacing.md },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
