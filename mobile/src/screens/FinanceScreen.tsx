import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Modal, Portal, ProgressBar, Text, useTheme } from 'react-native-paper';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ScreenContainer } from '../components/ui/ScreenContainer';
import { AppInput, SectionCard, StatTile } from '../components/ui/DesignSystem';
import { savingsGoalFormSchema, type SavingsGoalFormValues } from '../validation/schemas';
import { useAppDispatch, useAppSelector } from '../store';
import { addLocalGoal, updateGoalBalance } from '../store/workspaceSlice';
import { mobileApi } from '../services/apiClient';
import { buildTransactionsCsv, currentMonthIso, dollarsToCents, formatCurrency } from '../utils/format';
import { spacing } from '../theme/tokens';

export const FinanceScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const snapshot = useAppSelector((s) => s.workspace.snapshot);
  const [goalModalOpen, setGoalModalOpen] = useState(false);

  const form = useForm<SavingsGoalFormValues>({
    resolver: zodResolver(savingsGoalFormSchema),
    defaultValues: { name: '', targetDollars: '1000.00', category: 'Savings', targetDate: null },
  });

  if (!snapshot) return null;

  const currency = snapshot.preferences.currency;
  const thisMonth = currentMonthIso();
  const netWorthCents = snapshot.accounts.reduce((sum, a) => sum + a.balanceCents, 0);
  const monthIncome = snapshot.transactions
    .filter((tx) => tx.type === 'income' && tx.occurredOn.startsWith(thisMonth))
    .reduce((sum, tx) => sum + tx.amountCents, 0);
  const monthExpense = snapshot.transactions
    .filter((tx) => tx.type === 'expense' && tx.occurredOn.startsWith(thisMonth))
    .reduce((sum, tx) => sum + tx.amountCents, 0);

  const onCreateGoal = form.handleSubmit(async (values) => {
    const targetCents = dollarsToCents(values.targetDollars);
    try {
      const created = await mobileApi.createSavingsGoal({
        name: values.name,
        targetCents,
        currentCents: 0,
        category: values.category,
        targetDate: values.targetDate ?? null,
      });
      dispatch(addLocalGoal(created));
    } catch {
      dispatch(
        addLocalGoal({
          id: `local_goal_${Date.now()}`,
          name: values.name,
          targetCents,
          currentCents: 0,
          category: values.category,
          targetDate: values.targetDate ?? null,
          createdAt: new Date().toISOString(),
        })
      );
    }
    form.reset();
    setGoalModalOpen(false);
  });

  const handleContribute = async (goalId: string, currentCents: number, deltaCents: number) => {
    dispatch(updateGoalBalance({ id: goalId, currentCents: currentCents + deltaCents }));
    try {
      await mobileApi.contributeGoal(goalId, deltaCents);
    } catch {
      // optimistic balance preserved until sync
    }
  };

  const handleExportCsv = async () => {
    const csv = buildTransactionsCsv(snapshot.transactions);
    const uri = `${FileSystem.cacheDirectory}smartlife-transactions.csv`;
    await FileSystem.writeAsStringAsync(uri, csv);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
  };

  return (
    <ScreenContainer scroll={false} padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.statRow}>
          <StatTile label="Net Worth" value={formatCurrency(netWorthCents, currency)} />
          <StatTile label="Month Cashflow" value={formatCurrency(monthIncome - monthExpense, currency)} />
        </View>

        <SectionCard
          title="Accounts"
          right={<Button onPress={() => void handleExportCsv()}>Export CSV</Button>}
          style={{ marginTop: spacing.md }}
        >
          {snapshot.accounts.map((acc) => (
            <View key={acc.id} style={styles.rowBetween}>
              <View>
                <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                  {acc.name}
                </Text>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {acc.accountType.toUpperCase()}
                </Text>
              </View>
              <Text variant="titleMedium" style={{ fontWeight: '700' }}>
                {formatCurrency(acc.balanceCents, currency)}
              </Text>
            </View>
          ))}
        </SectionCard>

        <SectionCard
          title="Savings Goals"
          right={<Button onPress={() => setGoalModalOpen(true)}>Add Goal</Button>}
        >
          {snapshot.savingsGoals.map((goal) => {
            const pct = Math.min(1, goal.currentCents / Math.max(1, goal.targetCents));
            return (
              <View key={goal.id} style={styles.goalBox}>
                <View style={styles.rowBetween}>
                  <Text variant="bodyMedium" style={{ fontWeight: '700' }}>
                    {goal.name}
                  </Text>
                  <Text variant="labelMedium">
                    {formatCurrency(goal.currentCents, currency)} / {formatCurrency(goal.targetCents, currency)}
                  </Text>
                </View>
                <ProgressBar progress={pct} style={{ height: 8, borderRadius: 4, marginVertical: spacing.sm }} />
                <View style={styles.contribRow}>
                  <Button compact mode="outlined" onPress={() => void handleContribute(goal.id, goal.currentCents, 2500)}>
                    +25
                  </Button>
                  <Button compact mode="outlined" onPress={() => void handleContribute(goal.id, goal.currentCents, 10000)}>
                    +100
                  </Button>
                </View>
              </View>
            );
          })}
        </SectionCard>

        <SectionCard title="Recent Transactions">
          {snapshot.transactions.slice(0, 8).map((tx) => (
            <View key={tx.id} style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                  {tx.category}
                </Text>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {tx.occurredOn} · {tx.description || 'Entry'}
                </Text>
              </View>
              <Text
                variant="bodyMedium"
                style={{
                  fontWeight: '700',
                  color: tx.type === 'income' ? theme.colors.secondary : theme.colors.error,
                }}
              >
                {tx.type === 'income' ? '+' : '-'}
                {formatCurrency(tx.amountCents, currency)}
              </Text>
            </View>
          ))}
        </SectionCard>
      </ScrollView>

      <Portal>
        <Modal
          visible={goalModalOpen}
          onDismiss={() => setGoalModalOpen(false)}
          contentContainerStyle={[styles.modalBox, { backgroundColor: theme.colors.surface }]}
        >
          <Text variant="titleLarge" style={{ fontWeight: '700', marginBottom: spacing.md }}>
            New Savings Goal
          </Text>
          <Controller
            control={form.control}
            name="name"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Goal Name"
                value={value}
                onChangeText={onChange}
                error={form.formState.errors.name?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="targetDollars"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Target Amount"
                value={value}
                onChangeText={onChange}
                keyboardType="decimal-pad"
                error={form.formState.errors.targetDollars?.message}
              />
            )}
          />
          <View style={styles.modalActions}>
            <Button onPress={() => setGoalModalOpen(false)}>Cancel</Button>
            <Button mode="contained" onPress={onCreateGoal}>
              Create Goal
            </Button>
          </View>
        </Modal>
      </Portal>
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
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  goalBox: {
    marginBottom: spacing.md,
  },
  contribRow: {
    flexDirection: 'row',
    gap: spacing.sm,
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
