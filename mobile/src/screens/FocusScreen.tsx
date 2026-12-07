import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import Svg, { Circle } from 'react-native-svg';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { SectionCard, StatTile } from '../components/ui/DesignSystem';
import { useAppDispatch, useAppSelector } from '../store';
import { recordFocusSessionLocally } from '../store/workspaceSlice';
import { mobileApi } from '../services/apiClient';
import { scheduleLocalReminder } from '../services/notifications';
import { spacing } from '../theme/tokens';

const PRESETS = [
  { value: '25', label: '25m Focus' },
  { value: '5', label: '5m Break' },
  { value: '45', label: '45m Deep' },
];

export const FocusScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const snapshot = useAppSelector((s) => s.workspace.snapshot);

  const [minutesStr, setMinutesStr] = useState('25');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const totalMinutes = Number.parseInt(minutesStr, 10) || 25;
  const totalSeconds = totalMinutes * 60;

  const completeSession = async () => {
    const taskTitle = snapshot?.tasks.find((t) => t.id === selectedTaskId)?.title;
    const label = taskTitle ? `Focus: ${taskTitle}` : `${totalMinutes}m Deep Sprint`;
    const completedAt = new Date().toISOString();
    dispatch(
      recordFocusSessionLocally({
        id: `focus_${Date.now()}`,
        taskId: selectedTaskId,
        label,
        durationMinutes: totalMinutes,
        completedAt,
      })
    );
    try {
      await mobileApi.logFocusSession({
        taskId: selectedTaskId,
        label,
        durationMinutes: totalMinutes,
        completedAt,
      });
    } catch {
      // locally recorded
    }
    void scheduleLocalReminder('Focus Sprint Complete', `Logged ${totalMinutes}m: ${label}`, new Date(Date.now() + 1000));
  };

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          void completeSession();
          return totalSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, totalSeconds]);

  if (!snapshot) return null;

  const progress = (totalSeconds - secondsLeft) / totalSeconds;
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const totalLoggedMinutes = snapshot.focusSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const activeTasks = snapshot.tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress');

  return (
    <ScreenContainer scroll={false} padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.statRow}>
          <StatTile label="Total Focus Time" value={`${totalLoggedMinutes}m`} />
          <StatTile label="Completed Sprints" value={snapshot.focusSessions.length} />
        </View>

        <SectionCard title="Pomodoro & Time Tracker" style={{ marginTop: spacing.md }}>
          <SegmentedButtons
            value={minutesStr}
            onValueChange={(next) => {
              setRunning(false);
              setMinutesStr(next);
              setSecondsLeft(Number.parseInt(next, 10) * 60);
            }}
            buttons={PRESETS}
            style={{ marginBottom: spacing.lg }}
          />

          <View style={styles.ringWrap}>
            <Svg width={150} height={150} viewBox="0 0 150 150">
              <Circle
                cx={75}
                cy={75}
                r={radius}
                stroke={theme.colors.surfaceVariant}
                strokeWidth={10}
                fill="none"
              />
              <Circle
                cx={75}
                cy={75}
                r={radius}
                stroke={theme.colors.primary}
                strokeWidth={10}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="none"
                rotation="-90"
                origin="75, 75"
              />
            </Svg>
            <Text variant="displaySmall" style={{ fontWeight: '800', marginTop: -94, marginBottom: 56 }}>
              {mins}:{secs}
            </Text>
          </View>

          <View style={styles.btnRow}>
            <Button mode="contained" onPress={() => setRunning((r) => !r)}>
              {running ? 'Pause' : 'Start Timer'}
            </Button>
            <Button mode="outlined" onPress={() => void completeSession()}>
              Log +{totalMinutes}m
            </Button>
            <Button
              mode="text"
              onPress={() => {
                setRunning(false);
                setSecondsLeft(totalSeconds);
              }}
            >
              Reset
            </Button>
          </View>
        </SectionCard>

        <SectionCard title="Link Active Task">
          <View style={styles.chipWrap}>
            <Chip
              selected={selectedTaskId === null}
              onPress={() => setSelectedTaskId(null)}
              style={{ marginRight: spacing.xs, marginBottom: spacing.xs }}
            >
              General Focus
            </Chip>
            {activeTasks.slice(0, 6).map((t) => (
              <Chip
                key={t.id}
                selected={selectedTaskId === t.id}
                onPress={() => setSelectedTaskId(t.id)}
                style={{ marginRight: spacing.xs, marginBottom: spacing.xs }}
              >
                {t.title}
              </Chip>
            ))}
          </View>
        </SectionCard>

        <SectionCard title="Focus Session History">
          {snapshot.focusSessions.slice(0, 10).map((s) => (
            <View key={s.id} style={styles.historyRow}>
              <Text variant="bodyMedium" style={{ flex: 1, fontWeight: '600' }}>
                {s.label}
              </Text>
              <Text variant="labelMedium" style={{ color: theme.colors.primary }}>
                {s.durationMinutes}m
              </Text>
            </View>
          ))}
        </SectionCard>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  ringWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
});
