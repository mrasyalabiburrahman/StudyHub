import type { Course, Task } from '@prisma/client';
import { getZonedParts, zonedDateTimeToUtc } from '../lib/time.js';

const DAY_TO_RRULE: Record<string, string> = {
  Senin: 'MO',
  Selasa: 'TU',
  Rabu: 'WE',
  Kamis: 'TH',
  Jumat: 'FR',
  Sabtu: 'SA',
  Minggu: 'SU',
};

const DAY_TO_INDEX: Record<string, number> = {
  Minggu: 0,
  Senin: 1,
  Selasa: 2,
  Rabu: 3,
  Kamis: 4,
  Jumat: 5,
  Sabtu: 6,
};

const PRIORITY_TO_ICS: Record<string, number> = { high: 1, medium: 5, low: 9 };

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldLine(line: string): string {
  if (Buffer.byteLength(line, 'utf8') <= 75) return line;
  let remaining = line;
  let first = true;
  let output = '';
  while (Buffer.byteLength(remaining, 'utf8') > (first ? 75 : 74)) {
    const limit = first ? 75 : 74;
    let chunk = '';
    for (const char of remaining) {
      if (Buffer.byteLength(chunk + char, 'utf8') > limit) break;
      chunk += char;
    }
    if (!chunk) break;
    output += `${first ? '' : '\r\n '}${chunk}`;
    remaining = remaining.slice(chunk.length);
    first = false;
  }
  output += `${first ? '' : '\r\n '}${remaining}`;
  return output;
}

function icsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function parseTime(value: string | null): { hour: number; minute: number } | null {
  if (!value) return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

function addDays(year: number, month: number, day: number, days: number) {
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

/** Event kuliah berulang mingguan, dimulai dari kemunculan berikutnya. */
function courseEvent(course: Course, now: Date, timeZone: string): string[] | null {
  const rruleDay = course.day_of_week ? DAY_TO_RRULE[course.day_of_week] : undefined;
  const targetDay = course.day_of_week ? DAY_TO_INDEX[course.day_of_week] : undefined;
  const start = parseTime(course.start_time);
  if (!rruleDay || targetDay === undefined || !start) return null;

  const zoned = getZonedParts(now, timeZone);
  let delta = (targetDay - zoned.weekday + 7) % 7;
  let date = addDays(zoned.year, zoned.month, zoned.day, delta);
  let startUtc = zonedDateTimeToUtc(
    date.year,
    date.month,
    date.day,
    start.hour,
    start.minute,
    timeZone,
  );
  if (startUtc.getTime() <= now.getTime()) {
    delta += 7;
    date = addDays(zoned.year, zoned.month, zoned.day, delta);
    startUtc = zonedDateTimeToUtc(
      date.year,
      date.month,
      date.day,
      start.hour,
      start.minute,
      timeZone,
    );
  }

  const end = parseTime(course.end_time);
  const endUtc = end
    ? zonedDateTimeToUtc(date.year, date.month, date.day, end.hour, end.minute, timeZone)
    : new Date(startUtc.getTime() + 90 * 60 * 1000);
  const safeEnd = endUtc.getTime() > startUtc.getTime() ? endUtc : new Date(startUtc.getTime() + 90 * 60 * 1000);

  const description = [
    course.lecturer_name ? `Dosen: ${course.lecturer_name}` : '',
    course.day_of_week ? `Jadwal: ${course.day_of_week} ${course.start_time ?? ''}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    'BEGIN:VEVENT',
    `UID:course-${course.id}@studyhub`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(startUtc)}`,
    `DTEND:${icsDate(safeEnd)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${rruleDay}`,
    `SUMMARY:📚 ${escapeIcsText(course.course_name)}`,
    ...(description ? [`DESCRIPTION:${escapeIcsText(description)}`] : []),
    'CATEGORIES:Kuliah',
    'STATUS:CONFIRMED',
    'END:VEVENT',
  ];
}

function taskEvent(task: Task, course: Course | null | undefined, now: Date): string[] {
  const end = new Date(task.due_date.getTime() + 30 * 60 * 1000);
  const details = [
    task.description ?? '',
    course?.course_name ? `Mata kuliah: ${course.course_name}` : '',
    `Prioritas: ${task.priority}`,
    task.is_completed ? 'Status: Selesai' : 'Status: Belum selesai',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    'BEGIN:VEVENT',
    `UID:task-${task.id}@studyhub`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(task.due_date)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:📝 ${escapeIcsText(task.title)}`,
    `DESCRIPTION:${escapeIcsText(details)}`,
    `PRIORITY:${PRIORITY_TO_ICS[task.priority] ?? 5}`,
    `STATUS:${task.is_completed ? 'COMPLETED' : 'CONFIRMED'}`,
    'CATEGORIES:Tugas',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Deadline: ${task.title}`)}`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

export interface CalendarData {
  tasks: Task[];
  courses: Course[];
  timeZone?: string;
  now?: Date;
}

/** Generator iCalendar 2.0 untuk tugas + jadwal kuliah. */
export function buildCalendar({
  tasks,
  courses,
  timeZone = 'Asia/Jakarta',
  now = new Date(),
}: CalendarData): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudyHub//StudyHub Calendar//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:StudyHub',
    `X-WR-TIMEZONE:${timeZone}`,
  ];

  for (const course of courses) {
    const event = courseEvent(course, now, timeZone);
    if (event) lines.push(...event);
  }
  for (const task of tasks) {
    lines.push(...taskEvent(task, task.course_id ? courses.find((c) => c.id === task.course_id) : null, now));
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}

/** Alias kompatibilitas untuk pemakaian lama. */
export function tasksToICS(tasks: Task[], courses: Course[] = [], timeZone = 'Asia/Jakarta'): string {
  return buildCalendar({ tasks, courses, timeZone });
}
