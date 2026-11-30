import { describe, expect, it } from 'vitest';
import type { Course, Task } from '@prisma/client';
import { buildCalendar } from '../services/icalService.js';

const now = new Date('2026-11-27T00:00:00Z');

const course: Course = {
  id: 1,
  user_id: 1,
  course_name: 'Pemrograman Web',
  lecturer_name: 'Dr. Budi',
  day_of_week: 'Senin',
  start_time: '08:00',
  end_time: '10:00',
  color_code: '#6366F1',
};

const task: Task = {
  id: 2,
  user_id: 1,
  course_id: 1,
  title: 'Tugas, besar; selesai\\besok',
  description: 'Baris satu\nBaris dua',
  due_date: new Date('2026-11-28T10:00:00Z'),
  priority: 'high',
  is_completed: false,
  reminder_sent: false,
  reminder_stage: 0,
  last_reminded_at: null,
  created_at: new Date('2026-11-20T00:00:00Z'),
};

describe('iCal generator', () => {
  it('menghasilkan VCALENDAR dengan event kuliah dan tugas', () => {
    const ics = buildCalendar({ tasks: [task], courses: [course], now, timeZone: 'Asia/Jakarta' });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('UID:course-1@studyhub');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO');
    expect(ics).toContain('DTSTART:20261130T010000Z');
    expect(ics).toContain('UID:task-2@studyhub');
    expect(ics).toContain('DTSTART:20261128T100000Z');
    expect(ics).toContain('PRIORITY:1');
    expect(ics).toContain('STATUS:CONFIRMED');
    expect(ics).toContain('SUMMARY:📝 Tugas\\, besar\\; selesai\\\\besok');
    expect(ics).toContain('DESCRIPTION:Baris satu\\nBaris dua');
    expect(ics).toContain('BEGIN:VALARM');
  });

  it('menandai tugas selesai dan menjaga panjang baris ICS', () => {
    const ics = buildCalendar({
      tasks: [{ ...task, is_completed: true }],
      courses: [],
      now,
      timeZone: 'Asia/Jakarta',
    });
    expect(ics).toContain('STATUS:COMPLETED');

    const lines = ics.split('\r\n');
    for (const line of lines) {
      expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75);
    }
  });

  it('menghasilkan CRLF dan tidak error tanpa course', () => {
    const ics = buildCalendar({ tasks: [task], courses: [], now, timeZone: 'Asia/Jakarta' });
    expect(ics.includes('\r\n')).toBe(true);
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics).toContain('CATEGORIES:Tugas');
  });
});
