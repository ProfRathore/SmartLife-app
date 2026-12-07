import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressBar, Text, useTheme } from 'react-native-paper';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { SectionCard } from './DesignSystem';
import { spacing } from '../../theme/tokens';

export interface BarDatum {
  label: string;
  value: number;
  maxValue?: number;
}

export const BarChartCard: React.FC<{
  title: string;
  subtitle?: string;
  data: BarDatum[];
  unitSuffix?: string;
}> = ({ title, subtitle, data, unitSuffix = '' }) => {
  const theme = useTheme();
  const maxVal = Math.max(1, ...data.map((d) => d.maxValue ?? d.value));

  return (
    <SectionCard title={title} subtitle={subtitle}>
      <Svg width="100%" height={175} viewBox="0 0 340 175">
        <Line x1="20" y1="138" x2="326" y2="138" stroke={theme.colors.outline} strokeWidth={1} />
        <Line x1="20" y1="78" x2="326" y2="78" stroke={theme.colors.surfaceVariant} strokeWidth={1} />
        {data.map((pt, index) => {
          const colWidth = 300 / Math.max(1, data.length);
          const barW = Math.min(28, colWidth * 0.58);
          const x = 24 + index * colWidth + (colWidth - barW) / 2;
          const barH = Math.max(6, (pt.value / maxVal) * 106);
          const y = 138 - barH;
          return (
            <React.Fragment key={`${pt.label}_${index}`}>
              <Rect x={x} y={y} width={barW} height={barH} rx={5} fill={theme.colors.primary} />
              <SvgText
                x={x + barW / 2}
                y={y - 6}
                fontSize={10}
                fill={theme.colors.onSurfaceVariant}
                textAnchor="middle"
              >
                {pt.value}
                {unitSuffix}
              </SvgText>
              <SvgText
                x={x + barW / 2}
                y={158}
                fontSize={10}
                fill={theme.colors.onSurfaceVariant}
                textAnchor="middle"
              >
                {pt.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </SectionCard>
  );
};

export const CategoryBreakdownCard: React.FC<{
  title: string;
  subtitle?: string;
  rows: Array<{ label: string; valueText: string; ratio: number }>;
}> = ({ title, subtitle, rows }) => {
  const theme = useTheme();
  return (
    <SectionCard title={title} subtitle={subtitle}>
      {rows.length === 0 ? (
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          No entries recorded yet.
        </Text>
      ) : (
        rows.map((row) => (
          <View key={row.label} style={styles.breakdownRow}>
            <View style={styles.breakdownHeader}>
              <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                {row.label}
              </Text>
              <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                {row.valueText}
              </Text>
            </View>
            <ProgressBar
              progress={Math.max(0, Math.min(1, row.ratio))}
              style={{ height: 7, borderRadius: 4, marginTop: 4 }}
            />
          </View>
        ))
      )}
    </SectionCard>
  );
};

const styles = StyleSheet.create({
  breakdownRow: {
    marginBottom: spacing.md,
  },
  breakdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
