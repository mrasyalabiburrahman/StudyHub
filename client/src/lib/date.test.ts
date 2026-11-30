import { afterEach, describe, expect, it, vi } from 'vitest';
import { dueLabel, relativeDueLabel, weekDays } from './date';

afterEach(() => {
  vi.useRealTimers();
});

describe('date helpers', () => {
  it('memberi label hari ini dan besok', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T08:00:00+07:00'));
    expect(dueLabel('2026-11-27T10:00:00+07:00')).toContain('Hari ini');
    expect(dueLabel('2026-11-28T10:00:00+07:00')).toContain('Besok');
  });

  it('menghitung sisa waktu dan keterlambatan', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T08:00:00+07:00'));
    expect(relativeDueLabel('2026-11-27T09:30:00+07:00')).toBe('1 jam lagi');
    expect(relativeDueLabel('2026-11-27T09:45:00+07:00')).toBe('1 jam lagi');
    expect(relativeDueLabel('2026-11-27T07:30:00+07:00')).toBe('Terlambat 30 menit');
    expect(relativeDueLabel('2026-11-29T08:00:00+07:00')).toBe('2 hari lagi');
  });

  it('mengembalikan tujuh hari mulai Senin', () => {
    const days = weekDays(new Date('2026-11-27T08:00:00+07:00'));
    expect(days).toHaveLength(7);
    expect(days[0].getDay()).toBe(1);
    expect(days[6].getDay()).toBe(0);
  });
});
