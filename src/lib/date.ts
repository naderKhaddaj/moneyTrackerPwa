import { endOfMonth, format, subMonths, parseISO } from "date-fns";

export function getMonthKey(date: Date) {
  return format(date, "yyyy-MM");
}

export function monthKeyToDate(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

export function previousMonthKey(monthKey: string) {
  const date = monthKeyToDate(monthKey);
  return format(subMonths(date, 1), "yyyy-MM");
}

export function finalDayFromMonthKey(monthKey: string) {
  return endOfMonth(monthKeyToDate(monthKey));
}

export function ensureMonthKey(value?: string) {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    return value;
  }
  return getMonthKey(new Date());
}

export function parseDateInput(input?: string) {
  return input ? parseISO(input) : new Date();
}
