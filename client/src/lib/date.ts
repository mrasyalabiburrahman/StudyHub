import { addDays, format, isSameDay, isToday, isTomorrow, parseISO, startOfWeek } from 'date-fns';
import { id as localeId } from 'date-fns/locale/id';

export function toDate(value: string | Date): Date {
  return value instanceof Date ? value : parseISO(value);
}

export function formatDateTime(value: string | Date): string {
  return format(toDate(value), 'dd MMM yyyy, HH:mm', { locale: localeId });
}

export function formatDate(value: string | Date): string {
  return format(toDate(value), 'dd MMM yyyy', { locale: localeId });
}

export function formatTime(value: string | Date): string {
  return format(toDate(value), 'HH:mm', { locale: localeId });
}

export function formatDayDate(value: string | Date): string {
  return format(toDate(value), 'EEEE, dd MMM', { locale: localeId });
}

export function isOverdue(value: string | Date): boolean {
  return toDate(value).getTime() < Date.now();
}

export function dueLabel(value: string | Date): string {
  const date = toDate(value);
  const time = format(date, 'HH:mm', { locale: localeId });
  if (isToday(date)) return `Hari ini, ${time}`;
  if (isTomorrow(date)) return `Besok, ${time}`;
  return format(date, 'dd MMM yyyy, HH:mm', { locale: localeId });
}

export function relativeDueLabel(value: string | Date): string {
  const date = toDate(value);
  const diffMinutes = Math.round((date.getTime() - Date.now()) / 60_000);
  if (diffMinutes < 0) {
    const overdue = Math.abs(diffMinutes);
    if (overdue < 60) return `Terlambat ${overdue} menit`;
    if (overdue < 1440) return `Terlambat ${Math.floor(overdue / 60)} jam`;
    return `Terlambat ${Math.floor(overdue / 1440)} hari`;
  }
  if (diffMinutes < 60) return `${Math.max(1, diffMinutes)} menit lagi`;
  if (diffMinutes < 1440) return `${Math.floor(diffMinutes / 60)} jam lagi`;
  return `${Math.floor(diffMinutes / 1440)} hari lagi`;
}

export function weekDays(reference = new Date()): Date[] {
  const monday = startOfWeek(reference, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function sameDay(a: string | Date, b: string | Date): boolean {
  return isSameDay(toDate(a), toDate(b));
}
