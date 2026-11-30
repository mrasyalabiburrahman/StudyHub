import { addDays, addWeeks, format, isSameDay, isSameWeek, startOfWeek } from 'date-fns';
import { id as localeId } from 'date-fns/locale/id';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Dot } from 'lucide-react';
import { useMemo, useState } from 'react';
import { priorityMeta } from '../lib/constants';
import { toDate } from '../lib/date';
import type { Course, Task } from '../services/api';

const DAY_LABELS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

function timeRange(course: Course): string {
  if (course.start_time && course.end_time) return `${course.start_time}–${course.end_time}`;
  if (course.start_time) return course.start_time;
  return 'Waktu belum diisi';
}

export function Calendar({ courses, tasks }: { courses: Course[]; tasks: Task[] }) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)),
    [weekStart],
  );

  const coursesByDay = useMemo(() => {
    const map = new Map<string, Course[]>();
    for (const label of DAY_LABELS) map.set(label, []);
    for (const course of courses) {
      if (course.day_of_week && map.has(course.day_of_week)) {
        map.get(course.day_of_week)!.push(course);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.start_time ?? '99:99').localeCompare(b.start_time ?? '99:99'));
    }
    return map;
  }, [courses]);

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const day of days) {
      const key = format(day, 'yyyy-MM-dd');
      map.set(
        key,
        tasks
          .filter((task) => isSameDay(toDate(task.due_date), day))
          .sort((a, b) => {
            if (a.is_completed !== b.is_completed) return a.is_completed ? 1 : -1;
            return toDate(a.due_date).getTime() - toDate(b.due_date).getTime();
          }),
      );
    }
    return map;
  }, [days, tasks]);

  const today = new Date();
  const currentWeek = isSameWeek(weekStart, today, { weekStartsOn: 1 });
  const end = addDays(weekStart, 6);
  const rangeLabel = `${format(weekStart, 'd MMM', { locale: localeId })} – ${format(end, 'd MMM yyyy', { locale: localeId })}`;

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
            <CalendarDays size={17} aria-hidden />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Kalender mingguan</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{rangeLabel}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWeekStart((current) => addWeeks(current, -1))}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Minggu sebelumnya"
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(startOfWeek(today, { weekStartsOn: 1 }))}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              currentWeek
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            Minggu ini
          </button>
          <button
            type="button"
            onClick={() => setWeekStart((current) => addWeeks(current, 1))}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Minggu berikutnya"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="grid min-w-[840px] grid-cols-7 divide-x divide-slate-200 dark:divide-slate-800">
          {days.map((day, index) => {
            const dayTasks = tasksByDay.get(format(day, 'yyyy-MM-dd')) ?? [];
            const isToday = isSameDay(day, today);
            const visibleTasks = dayTasks.slice(0, 3);
            return (
              <div
                key={day.toISOString()}
                className={`min-h-[230px] p-2 ${isToday ? 'bg-indigo-50/60 dark:bg-indigo-500/[0.06]' : ''}`}
              >
                <div className="mb-2 flex items-baseline justify-between px-1">
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-wide ${
                      isToday ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {DAY_LABELS[index]}
                  </span>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {format(day, 'd')}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {(coursesByDay.get(DAY_LABELS[index]) ?? []).map((course) => {
                    const color = course.color_code ?? '#6366F1';
                    return (
                      <div
                        key={course.id}
                        className="rounded-md border-l-[3px] px-1.5 py-1 text-[11px] leading-snug"
                        style={{ borderLeftColor: color, backgroundColor: `${color}14` }}
                        title={`${course.course_name} • ${timeRange(course)}`}
                      >
                        <p className="line-clamp-2 font-medium text-slate-800 dark:text-slate-100">
                          {course.course_name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          <Clock size={9} aria-hidden /> {timeRange(course)}
                        </p>
                      </div>
                    );
                  })}

                  {visibleTasks.map((task) => {
                    const priority = priorityMeta(task.priority);
                    return (
                      <div
                        key={task.id}
                        className={`flex items-start gap-1 rounded-md px-1 py-0.5 text-[10px] leading-snug ${
                          task.is_completed
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                        title={`${task.title} • ${priority.label}`}
                      >
                        <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${priority.dot}`} />
                        <span className="line-clamp-2">{task.title}</span>
                      </div>
                    );
                  })}

                  {dayTasks.length > 3 && (
                    <p className="px-1 text-[10px] text-slate-500 dark:text-slate-400">
                      +{dayTasks.length - 3} tugas lain
                    </p>
                  )}

                  {(coursesByDay.get(DAY_LABELS[index]) ?? []).length === 0 && dayTasks.length === 0 && (
                    <p className="px-1 pt-2 text-[10px] text-slate-400 dark:text-slate-500">Kosong</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-indigo-500" /> Jadwal kuliah
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-rose-500" /> Deadline tugas
        </span>
        <span className="ml-auto flex items-center gap-0.5">
          <Dot size={14} /> Geser ke samping untuk melihat semua hari
        </span>
      </div>
    </section>
  );
}
