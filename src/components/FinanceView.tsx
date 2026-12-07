import React, { useMemo, useState } from 'react';
import { Download, PiggyBank, Plus, Search, Trash2, X } from 'lucide-react';
import type { BudgetItem, FinanceAccount, RecurrenceRule, SavingsGoal, TransactionItem, UserPreferences } from '../types/smartlife';
import { currentMonthIso, formatCurrency, formatDateShort, todayIsoDate } from '../utils/format';

interface FinanceViewProps {
  preferences: UserPreferences;
  accounts: FinanceAccount[];
  transactions: TransactionItem[];
  budgets: BudgetItem[];
  savingsGoals: SavingsGoal[];
  onCreateAccount: (payload: { name: string; accountType: FinanceAccount['accountType']; balanceCents: number }) => Promise<void>;
  onCreateTransaction: (payload: {
    accountId: string;
    type: 'income' | 'expense';
    amountCents: number;
    category: string;
    description: string;
    occurredOn: string;
    recurrence: RecurrenceRule;
  }) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onSetBudget: (payload: { category: string; month: string; limitCents: number }) => Promise<void>;
  onCreateSavingsGoal: (payload: {
    name: string;
    targetCents: number;
    currentCents: number;
    targetDate: string | null;
    category: string;
  }) => Promise<void>;
  onContributeGoal: (goalId: string, amountCents: number) => Promise<void>;
  onDeleteSavingsGoal: (goalId: string) => Promise<void>;
  onDownloadCsv: () => void;
}

const EXPENSE_CATEGORIES = ['Housing', 'Groceries', 'Dining', 'Utilities', 'Transport', 'Health', 'Subscriptions', 'Personal'];
const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investments', 'Refund', 'Other'];

export const FinanceView: React.FC<FinanceViewProps> = ({
  preferences,
  accounts,
  transactions,
  budgets,
  savingsGoals,
  onCreateAccount,
  onCreateTransaction,
  onDeleteTransaction,
  onSetBudget,
  onCreateSavingsGoal,
  onContributeGoal,
  onDeleteSavingsGoal,
  onDownloadCsv,
}) => {
  const thisMonth = currentMonthIso();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [showTxForm, setShowTxForm] = useState(false);
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);

  // Transaction form
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [description, setDescription] = useState('');
  const [occurredOn, setOccurredOn] = useState(todayIsoDate());

  // Account form
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<FinanceAccount['accountType']>('checking');
  const [accBalance, setAccBalance] = useState('');

  // Budget form
  const [budgetCategory, setBudgetCategory] = useState('Groceries');
  const [budgetLimit, setBudgetLimit] = useState('');

  // Savings goal form
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('0');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [goalCategory, setGoalCategory] = useState('Savings');

  const netWorthCents = accounts.reduce((sum, a) => sum + a.balanceCents, 0);
  const monthIncomeCents = transactions
    .filter((t) => t.type === 'income' && t.occurredOn.startsWith(thisMonth))
    .reduce((sum, t) => sum + t.amountCents, 0);
  const monthExpenseCents = transactions
    .filter((t) => t.type === 'expense' && t.occurredOn.startsWith(thisMonth))
    .reduce((sum, t) => sum + t.amountCents, 0);
  const savingsRate =
    monthIncomeCents > 0 ? Math.max(0, Math.round(((monthIncomeCents - monthExpenseCents) / monthIncomeCents) * 100)) : 0;

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const categorySpendMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.occurredOn.startsWith(thisMonth)) {
        map.set(tx.category, (map.get(tx.category) || 0) + tx.amountCents);
      }
    }
    return map;
  }, [transactions, thisMonth]);

  const monthBudgets = budgets.filter((b) => b.month === thisMonth);

  const filteredTx = useMemo(() => {
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!tx.description.toLowerCase().includes(q) && !tx.category.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, search]);

  const handleTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.round(Number(amountInput) * 100);
    if (!Number.isFinite(parsed) || parsed <= 0 || !(accountId || accounts[0]?.id)) return;
    await onCreateTransaction({
      accountId: accountId || accounts[0].id,
      type: txType,
      amountCents: parsed,
      category,
      description: description.trim(),
      occurredOn,
      recurrence: 'none',
    });
    setAmountInput('');
    setDescription('');
    setShowTxForm(false);
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const cents = Math.round((Number(accBalance) || 0) * 100);
    await onCreateAccount({ name: accName.trim(), accountType: accType, balanceCents: cents });
    setAccName('');
    setAccBalance('');
    setShowAccountForm(false);
  };

  const handleBudgetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = Math.round(Number(budgetLimit) * 100);
    if (!Number.isFinite(cents) || cents <= 0) return;
    await onSetBudget({ category: budgetCategory, month: thisMonth, limitCents: cents });
    setBudgetLimit('');
    setShowBudgetForm(false);
  };

  const handleGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCents = Math.round(Number(goalTarget) * 100);
    const currentCents = Math.max(0, Math.round((Number(goalCurrent) || 0) * 100));
    if (!goalName.trim() || !Number.isFinite(targetCents) || targetCents <= 0) return;
    await onCreateSavingsGoal({
      name: goalName.trim(),
      targetCents,
      currentCents,
      targetDate: goalTargetDate || null,
      category: goalCategory.trim() || 'Savings',
    });
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('0');
    setGoalTargetDate('');
    setShowGoalForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Personal Finance</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Multi-account balances, exact cent ledger, monthly budgets, savings goals, and CSV export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onDownloadCsv}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowGoalForm((v) => !v)}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium whitespace-nowrap shrink-0"
          >
            New Goal
          </button>
          <button
            type="button"
            onClick={() => setShowBudgetForm((v) => !v)}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium whitespace-nowrap shrink-0"
          >
            Set Budget
          </button>
          <button
            type="button"
            onClick={() => setShowAccountForm((v) => !v)}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium whitespace-nowrap shrink-0"
          >
            Add Account
          </button>
          <button
            type="button"
            onClick={() => setShowTxForm((v) => !v)}
            className="px-4 py-2 rounded-lg sl-btn-primary text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {showTxForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showTxForm ? 'Close' : 'Log Transaction'}</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sl-surface border rounded-xl sl-card-pad">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Net Balances</div>
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--sl-chart-1)' }} />
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatCurrency(netWorthCents, preferences.currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{accounts.length} active accounts</div>
        </div>
        <div className="sl-surface border rounded-xl sl-card-pad">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">This Month Income</div>
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--sl-chart-4)' }} />
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            +{formatCurrency(monthIncomeCents, preferences.currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Recorded inflows</div>
        </div>
        <div className="sl-surface border rounded-xl sl-card-pad">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">This Month Expenses</div>
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--sl-chart-2)' }} />
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            -{formatCurrency(monthExpenseCents, preferences.currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Net cashflow: {formatCurrency(monthIncomeCents - monthExpenseCents, preferences.currency)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly Savings Rate</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {savingsRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{savingsGoals.length} active goals</div>
        </div>
      </div>

      {/* Inline Forms */}
      {showTxForm && (
        <form onSubmit={handleTxSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold">Record Transaction</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Type</label>
              <select
                value={txType}
                onChange={(e) => {
                  const next = e.target.value as 'income' | 'expense';
                  setTxType(next);
                  setCategory(next === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Account</label>
              <select
                value={accountId || accounts[0]?.id || ''}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Amount</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="45.50"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Date</label>
              <input
                type="date"
                required
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Merchant or note"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowTxForm(false)} className="px-4 py-2 text-sm text-slate-500">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium">Save Transaction</button>
          </div>
        </form>
      )}

      {showAccountForm && (
        <form onSubmit={handleAccountSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold">Add Financial Account</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              placeholder="Account name (e.g., Travel Checking)"
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <select
              value={accType}
              onChange={(e) => setAccType(e.target.value as FinanceAccount['accountType'])}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="checking">Checking</option>
              <option value="savings">Savings</option>
              <option value="credit">Credit Card</option>
              <option value="cash">Cash</option>
            </select>
            <input
              type="number"
              step="0.01"
              required
              value={accBalance}
              onChange={(e) => setAccBalance(e.target.value)}
              placeholder="Starting balance (e.g., 1200.00)"
              className="px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowAccountForm(false)} className="px-4 py-2 text-sm text-slate-500">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium">Create Account</button>
          </div>
        </form>
      )}

      {showBudgetForm && (
        <form onSubmit={handleBudgetSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold">Monthly Category Budget ({thisMonth})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <select
              value={budgetCategory}
              onChange={(e) => setBudgetCategory(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              step="1"
              min="1"
              required
              value={budgetLimit}
              onChange={(e) => setBudgetLimit(e.target.value)}
              placeholder="Monthly limit (e.g., 400)"
              className="px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowBudgetForm(false)} className="px-4 py-2 text-sm text-slate-500">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium">Save Budget</button>
          </div>
        </form>
      )}

      {showGoalForm && (
        <form onSubmit={handleGoalSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold">Create Savings Goal</h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <input
              type="text"
              required
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="Goal name (e.g., Japan Trip)"
              className="md:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <input
              type="number"
              step="1"
              min="1"
              required
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="Target amount"
              className="px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <input
              type="number"
              step="1"
              min="0"
              value={goalCurrent}
              onChange={(e) => setGoalCurrent(e.target.value)}
              placeholder="Saved so far"
              className="px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <input
              type="date"
              value={goalTargetDate}
              onChange={(e) => setGoalTargetDate(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <input
              type="text"
              value={goalCategory}
              onChange={(e) => setGoalCategory(e.target.value)}
              placeholder="Category (e.g., Travel)"
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 w-48"
            />
            <div className="flex gap-3">
              <button type="button" onClick={() => setShowGoalForm(false)} className="px-4 py-2 text-sm text-slate-500">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium">Create Goal</button>
            </div>
          </div>
        </form>
      )}

      {/* Savings Goals Grid */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PiggyBank className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Savings Goals</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowGoalForm(true)}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
          >
            Add goal
          </button>
        </div>

        {savingsGoals.length === 0 ? (
          <p className="text-sm text-slate-500">No savings goals configured yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savingsGoals.map((goal) => {
              const pct = Math.min(100, Math.round((goal.currentCents / goal.targetCents) * 100));
              const remaining = Math.max(0, goal.targetCents - goal.currentCents);
              return (
                <div key={goal.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{goal.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {goal.category}
                        {goal.targetDate ? ` · Target ${formatDateShort(goal.targetDate)}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete goal ${goal.name}`}
                      onClick={() => onDeleteSavingsGoal(goal.id)}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between text-xs font-mono tabular-nums mb-1.5">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {formatCurrency(goal.currentCents, preferences.currency)} / {formatCurrency(goal.targetCents, preferences.currency)}
                      </span>
                      <span className="text-slate-500">{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-emerald-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {remaining > 0 ? `${formatCurrency(remaining, preferences.currency)} to go` : 'Goal reached'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onContributeGoal(goal.id, 5000)}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-xs font-mono"
                      >
                        +50
                      </button>
                      <button
                        type="button"
                        onClick={() => onContributeGoal(goal.id, 25000)}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-xs font-mono"
                      >
                        +250
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Accounts & Budgets Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">Accounts</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {accounts.map((acc) => (
                <div key={acc.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{acc.name}</div>
                    <div className="text-xs text-slate-500 capitalize">{acc.accountType}</div>
                  </div>
                  <div className="text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {formatCurrency(acc.balanceCents, preferences.currency)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">Monthly Budgets</h2>
            {monthBudgets.length === 0 ? (
              <p className="text-sm text-slate-500">No monthly budgets configured.</p>
            ) : (
              <div className="space-y-4">
                {monthBudgets.map((b) => {
                  const spent = categorySpendMap.get(b.category) || 0;
                  const pct = Math.min(100, Math.round((spent / b.limitCents) * 100));
                  const over = spent > b.limitCents;
                  const near = !over && pct >= 80;
                  return (
                    <div key={b.id}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {b.category} {over ? '(Exceeded)' : near ? '(Near limit)' : ''}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {formatCurrency(spent, preferences.currency)} / {formatCurrency(b.limitCents, preferences.currency)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            over ? 'bg-red-600' : near ? 'bg-amber-500' : 'bg-blue-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Transactions Ledger */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Transactions Ledger</h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter..."
                  className="pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <select
                aria-label="Filter transaction type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | 'income' | 'expense')}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="all">All</option>
                <option value="expense">Expenses</option>
                <option value="income">Income</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 font-medium">Date</th>
                  <th className="py-2.5 font-medium">Details</th>
                  <th className="py-2.5 font-medium text-right">Amount</th>
                  <th className="py-2.5 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredTx.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-500">
                      No transactions match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredTx.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 pr-3 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatDateShort(tx.occurredOn)}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{tx.description || tx.category}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {tx.category} · {accountMap.get(tx.accountId) || 'Account'}
                        </div>
                      </td>
                      <td
                        className={`py-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amountCents, preferences.currency)}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <button
                          type="button"
                          aria-label={`Delete transaction ${tx.description}`}
                          onClick={() => onDeleteTransaction(tx.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
