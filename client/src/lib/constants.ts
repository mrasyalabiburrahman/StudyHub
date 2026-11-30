export const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const;

export type DayName = (typeof DAYS)[number];

export const PRIORITIES = [
  {
    value: 'low',
    label: 'Rendah',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    order: 1,
  },
  {
    value: 'medium',
    label: 'Sedang',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    dot: 'bg-amber-500',
    order: 2,
  },
  {
    value: 'high',
    label: 'Tinggi',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    dot: 'bg-rose-500',
    order: 3,
  },
] as const;

export type Priority = (typeof PRIORITIES)[number]['value'];

export const TOTAL_REMINDER_STAGES = 10;

export const REMINDER_STAGE_LABELS = [
  'H-24 jam',
  'H-12 jam',
  'H-6 jam',
  'H-3 jam',
  'H-90 menit',
  'H-45 menit',
  'H-22 menit',
  'H-11 menit',
  'H-5 menit',
  'Tenggat',
] as const;

export const TIMEZONES = [
  'Asia/Jakarta',
  'Asia/Pontianak',
  'Asia/Makassar',
  'Asia/Jayapura',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Kolkata',
  'Australia/Sydney',
  'Europe/London',
  'Europe/Amsterdam',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
] as const;

export function priorityMeta(value: string | null | undefined) {
  return PRIORITIES.find((item) => item.value === value) ?? PRIORITIES[1];
}

export function dayIndex(day: string | null | undefined): number {
  const index = DAYS.indexOf((day ?? '') as DayName);
  return index >= 0 ? index : -1;
}
