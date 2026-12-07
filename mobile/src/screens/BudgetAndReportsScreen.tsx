import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, ProgressBar, Text, useTheme } from 'react-native-paper';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { AppInput, SectionCard, StatTile } from '../components/ui/DesignSystem';
import { CategoryBreakdownCard } from '../components/ui/BarChartCard';
import { transactionFormSchema, type TransactionFormValues } from '../validation/schemas';
import { useAppDispatch, useAppSelector } from '../store';
import { refreshWorkspace } from '../store/workspaceSlice';
import { mobileApi } from '../services/apiClient';
import { buildMonthlySummaryMarkdown } from '../services/reportExport';
import { currentMonthIso, dollarsToCents, formatCurrency, todayIsoDate } from '../utils/format';
import { spacing } from '../theme/tokens';

export const BudgetAndReportsScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const snapshot = useAppSelector((s) => s.workspace.snapshot);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: {
      accountId: snapshot?.accounts[0]?.id || '',
      type: 'expense',
      amountDollars: '',
      category: 'Food',
      description: '',
      occurredOn: todayIsoDate(),
      recurrence: 'none',
    },
  });

  const thisMonth = currentMonthIso();

  const budgetRows = useMemo(() => {
    if (!snapshot) return [];
    const monthBudgets = snapshot.budgets.filter((b) => b.month === thisMonth);
    return monthBudgets.map((b) => {
      const spent = snapshot.transactions
        .filter((tx) => tx.type === 'expense' && tx.occurredOn.startsWith(thisMonth) && tx.category === b.category)
        .reduce((acc, tx) => acc + tx.amountCents, 0);
      return {
        id: b.id,
        category: b.category,
        spentCents: spent,
        limitCents: b.limitCents,
        ratio: b.limitCents > 0 ? spent / b.limitCents : 0,
      };
    });
  }, [snapshot, thisMonth]);

  const spendingByCategory = useMemo(() => {
    if (!snapshot) return [];
    const map = new Map<string, number>();
    let total = 0;
    for (const tx of snapshot.transactions) {
      if (tx.type === 'expense' && tx.occurredOn.startsWith(thisMonth)) {
        map.set(tx.category, (map.get(tx.category) || 0) + tx.amountCents);
        total += tx.amountCents;
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, cents]) => ({
        label,
        valueText: formatCurrency(cents, snapshot.preferences.currency),
        ratio: total > 0 ? cents / total : 0,
      }));
  }, [snapshot, thisMonth]);

  if (!snapshot) return null;

  const currency = snapshot.preferences.currency;
  const totalBudget = budgetRows.reduce((s, b) => s + b.limitCents, 0);
  const totalSpent = budgetRows.reduce((s, b) => s + b.spentCents, 0);

  const onRecordTransaction = form.handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      await mobileApi.createTransaction({
        accountId: values.accountId || snapshot.accounts[0]?.id,
        type: values.type,
        amountCents: dollarsToCents(values.amountDollars),
        category: values.category,
        description: values.description,
        occurredOn: values.occurredOn,
        recurrence: values.recurrence,
      });
      await dispatch(refreshWorkspace());
      form.reset({
        accountId: snapshot.accounts[0]?.id || '',
        type: 'expense',
        amountDollars: '',
        category: 'Food',
        description: '',
        occurredOn: todayIsoDate(),
        recurrence: 'none',
      });
    } finally {
      setSubmitting(false);
    }
  });

  const handleShareMonthlyReport = async () => {
    const md = buildMonthlySummaryMarkdown(snapshot, thisMonth);
    const uri = `${FileSystem.cacheDirectory}smartlife-report-${thisMonth}.md`;
    await FileSystem.writeAsStringAsync(uri, md);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
  };

  return (
    <ScreenContainer scroll={false} keyboardAware padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.statRow}>
          <StatTile label="Month Budget" value={formatCurrency(totalBudget, currency)} />
          <StatTile label="Budgeted Spend" value={formatCurrency(totalSpent, currency)} />
        </View>

        <SectionCard
          title={`Monthly Budgets (${thisMonth})`}
          right={<Button onPress={() => void handleShareMonthlyReport()}>Share Report</Button>}
          style={{ marginTop: spacing.md }}
        >
          {budgetRows.length === 0 ? (
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              No category budgets defined for {thisMonth}.
            </Text>
          ) : (
            budgetRows.map((b) => {
              const over = b.spentCents > b.limitCents;
              return (
                <View key={b.id} style={styles.budgetRow}>
                  <View style={styles.rowBetween}>
                    <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                      {b.category} {over ? '· Over Limit' : ''}
                    </Text>
                    <Text variant="labelMedium" style={{ color: over ? theme.colors.error : theme.colors.onSurfaceVariant }}>
                      {formatCurrency(b.spentCents, currency)} / {formatCurrency(b.limitCents, currency)}
                    </Text>
                  </View>
                  <ProgressBar
                    progress={Math.min(1, b.ratio)}
                    color={over ? theme.colors.error : theme.colors.primary}
                    style={{ height: 7, borderRadius: 4, marginTop: 4 }}
                  />
                </View>
              );
            })
          )}
        </SectionCard>

        <CategoryBreakdownCard
          title="Spending Analytics"
          subtitle={`Breakdown for ${thisMonth}`}
          rows={spendingByCategory}
        />

        <SectionCard title="Record Transaction">
          <View style={styles.chipRow}>
            {(['expense', 'income'] as const).map((kind) => (
              <Chip
                key={kind}
                selected={form.watch('type') === kind}
                onPress={() => form.setValue('type', kind)}
                style={{ marginRight: spacing.xs }}
              >
                {kind.toUpperCase()}
              </Chip>
            ))}
          </View>
          <Controller
            control={form.control}
            name="amountDollars"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Amount"
                value={value}
                onChangeText={onChange}
                keyboardType="decimal-pad"
                error={form.formState.errors.amountDollars?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="category"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Category"
                value={value}
                onChangeText={onChange}
                error={form.formState.errors.category?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="description"
            render={({ field: { onChange, value } }) => (
              <AppInput label="Description" value={value} onChangeText={onChange} />
            )}
          />
          <Button mode="contained" loading={submitting} onPress={onRecordTransaction}>
            Save Transaction
          </Button>
        </SectionCard>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  statRow: { flexDirection: 'row', gap: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  budgetRow: { marginBottom: spacing.md },
  chipRow: { flexDirection: 'row', marginBottom: spacing.md },
});
