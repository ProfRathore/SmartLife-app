import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { SectionCard, StatTile } from '../components/ui/DesignSystem';
import { useAppSelector } from '../store';
import { computeProductivityScore, pastNDaysIso } from '../utils/format';
import { spacing } from '../theme/tokens';

export const AnalyticsScreen: React.FC = () => {
  const theme = useTheme();
  const snapshot = useAppSelector((s) => s.workspace.snapshot);
  if (!snapshot) return null;

  const days = pastNDaysIso(7);
  const series = days.map((day) => {
    const done = snapshot.habits.filter((h) => h.completedDates.includes(day)).length;
    const pct = snapshot.habits.length > 0 ? Math.round((done / snapshot.habits.length) * 100) : 0;
    return { day: day.slice(8), pct };
  });

  const completedTasks = snapshot.tasks.filter((t) => t.status === 'completed').length;
  const focusMinutes = snapshot.focusSessions.reduce((s, f) => s + f.durationMinutes, 0);
  const score = computeProductivityScore(snapshot.tasks, snapshot.habits, snapshot.focusSessions);

  return (
    <ScreenContainer scroll={false} padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.statRow}>
          <StatTile label="Productivity" value={`${score}%`} />
          <StatTile label="Done Tasks" value={completedTasks} />
          <StatTile label="Focus Mins" value={focusMinutes} />
        </View>

        <SectionCard title="7-Day Habit Consistency (%)" style={{ marginTop: spacing.md }}>
          <Svg width="100%" height={160} viewBox="0 0 320 160">
            {series.map((bar, idx) => {
              const barHeight = Math.max(8, (bar.pct / 100) * 110);
              const x = idx * 44 + 14;
              const y = 128 - barHeight;
              return (
                <React.Fragment key={bar.day}>
                  <Rect
                    x={x}
                    y={y}
                    width={24}
                    height={barHeight}
                    rx={4}
                    fill={theme.colors.primary}
                  />
                  <SvgText
                    x={x + 12}
                    y={148}
                    fontSize={11}
                    fill={theme.colors.onSurfaceVariant}
                    textAnchor="middle"
                  >
                    {bar.day}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        </SectionCard>

        <SectionCard title="Recent Activity History">
          {snapshot.activityLogs.length === 0 ? (
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Activity events appear automatically as you complete tasks, focus sessions, and syncs.
            </Text>
          ) : (
            snapshot.activityLogs.slice(0, 10).map((log) => (
              <View key={log.id} style={styles.logRow}>
                <Text variant="bodySmall" style={{ fontWeight: '600' }}>
                  {log.summary}
                </Text>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {log.createdAt.slice(0, 16).replace('T', ' ')}
                </Text>
              </View>
            ))
          )}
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
    gap: spacing.sm,
  },
  logRow: {
    paddingVertical: spacing.xs,
  },
});
