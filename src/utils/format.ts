import type { UserPreferences } from '../types/smartlife';

const CURRENCY_SYMBOLS: Record<UserPreferences['currency'], string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  CAD: 'CA$',
};

export function formatCurrency(cents: number, currency: UserPreferences['currency'] = 'USD'): string {
  const negative = cents < 0;
  const abs = Math.abs(cents) / 100;
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sym = CURRENCY_SYMBOLS[currency] || '$';
  return `${negative ? '-' : ''}${sym}${formatted}`;
}

export function formatDateShort(iso: string | null): string {
  if (!iso) return 'No date';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function currentMonthIso(): string {
  return new Date().toISOString().slice(0, 7);
}

export function isOverdue(dueDate: string | null, status: string): boolean {
  if (!dueDate || status === 'completed' || status === 'archived') return false;
  return dueDate < todayIsoDate();
}

export function pastNDaysIso(n: number): string[] {
  const list: string[] = [];
  const base = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    list.push(d.toISOString().slice(0, 10));
  }
  return list;
}
