import type { WorkspaceSnapshot } from '../types/models';
import { computeProductivityScore, formatCurrency } from '../utils/format';

export function buildMonthlySummaryMarkdown(snapshot: WorkspaceSnapshot, month: string): string {
  const currency = snapshot.preferences.currency;
  const completedTasks = snapshot.tasks.filter((t) => t.status === 'completed').length;
  const activeTasks = snapshot.tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress').length;
  const focusMinutes = snapshot.focusSessions.reduce((s, f) => s + f.durationMinutes, 0);
  const score = computeProductivityScore(snapshot.tasks, snapshot.habits, snapshot.focusSessions);

  const monthIncome = snapshot.transactions
    .filter((tx) => tx.type === 'income' && tx.occurredOn.startsWith(month))
    .reduce((sum, tx) => sum + tx.amountCents, 0);
  const monthExpense = snapshot.transactions
    .filter((tx) => tx.type === 'expense' && tx.occurredOn.startsWith(month))
    .reduce((sum, tx) => sum + tx.amountCents, 0);

  return [
    `# SmartLife Workspace Summary (${month})`,
    `Owner: ${snapshot.user.fullName} (${snapshot.user.email})`,
    `Generated: ${new Date().toISOString()}`,
    '',
    '## Productivity & Focus',
    `- Composite Productivity Score: ${score}%`,
    `- Completed Tasks: ${completedTasks}`,
    `- Active Tasks: ${activeTasks}`,
    `- Focus Minutes Logged: ${focusMinutes} minutes`,
    '',
    '## Financial Summary',
    `- Month Income: ${formatCurrency(monthIncome, currency)}`,
    `- Month Expenses: ${formatCurrency(monthExpense, currency)}`,
    `- Net Cashflow: ${formatCurrency(monthIncome - monthExpense, currency)}`,
    `- Active Savings Goals: ${snapshot.savingsGoals.length}`,
  ].join('\n');
}
