const wholeRupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const rupeesWithPaise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "₹2,499" for whole rupees, "₹499.50" when paise matter. */
export const formatCurrency = (amount: number): string =>
  Number.isInteger(amount) ? wholeRupees.format(amount) : rupeesWithPaise.format(amount);

export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-IN', { dateStyle: 'medium' });

export const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

const startOfDay = (date: Date): number =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** Short "how far away" label used on the event cards. */
export function startLabel(startsAt: string, now = new Date()): string {
  const start = new Date(startsAt);
  if (start.getTime() <= now.getTime()) return 'Started';

  const days = Math.round((startOfDay(start) - startOfDay(now)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

/** ISO instant -> value for <input type="datetime-local">, in local time. */
export function toLocalInputValue(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export const fromLocalInputValue = (value: string): string => new Date(value).toISOString();
