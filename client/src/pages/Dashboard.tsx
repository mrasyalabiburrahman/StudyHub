import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale/id';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Flame,
  ListChecks,
  Plus,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Calendar } from '../components/Calendar';
import { Button } from '../components/ui/Button';
import { ErrorState, Skeleton } from '../components/ui/States';
import { useAuth } from '../hooks/useAuth';
import { useTaskToggle } from '../hooks/useTaskToggle';
import { priorityMeta } from '../lib/constants';
import { dueLabel, isOverdue, relativeDueLabel, toDate } from '../lib/date';
import { getErrorMessage } from '../lib/errors';
import { courseApi, taskApi, type Course, type Task } from '../services/api';

const EMPTY_COURSES: Course[] = [];
const EMPTY_TASKS: Task[] = [];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

export function Dashboard() {
  const { user } = useAuth();
  const { toggle, busyId } = useTaskToggle();
  const coursesQuery = useQuery({ queryKey: ['courses'], queryFn: courseApi.list });
  const tasksQuery = useQuery({ queryKey: ['tasks'], queryFn: () => taskApi.list() });
  const courses = coursesQuery.data ?? EMPTY_COURSES;
  const tasks = tasksQuery.data ?? EMPTY_TASKS;

  const summary = useMemo(() => {
    const active = tasks.filter((task) => !task.is_completed);
    const completed = tasks.length - active.length;
    const overdue = active.filter((task) => isOverdue(task.due_date));
    const today = active.filter((task) => {
      const due = toDate(task.due_date);
      const now = new Date();
      return due.toDateString() === now.toDateString();
    });
    const upcoming = [...active].sort(
      (a, b) => toDate(a.due_date).getTime() - toDate(b.due_date).getTime(),
    );
    const progress = tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100);
    return { active, completed, overdue, today, upcoming, progress };
  }, [tasks]);

  const loading = coursesQuery.isLoading || tasksQuery.isLoading;
  const hasError = coursesQuery.isError || tasksQuery.isError;
  const error = coursesQuery.error ?? tasksQuery.error;

  if (loading) {
    return (
      <div className="space-y-5">
        <div>
          <Skeleton className="h-7 w-56" />
          <Skeleton className="mt-2 h-4 w-40" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card p-4">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-3 h-7 w-12" />
            </div>
          ))}
        </div>
        <Skeleton className="h-[320px] w-full rounded-2xl" />
      </div>
    );
  }

  if (hasError) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          coursesQuery.refetch();
          tasksQuery.refetch();
        }}
      />
    );
  }

  const todayLabel = format(new Date(), 'EEEE, d MMMM yyyy', { locale: localeId });

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
            {todayLabel}
          </p>
          <h1 className="mt-1 text-xl font-bold sm:text-2xl">
            {greeting()}, {user?.name.split(' ')[0] ?? 'mahasiswa'} 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {summary.overdue.length > 0
              ? `Ada ${summary.overdue.length} tugas terlambat dan ${summary.today.length} tugas jatuh tempo hari ini.`
              : summary.today.length > 0
                ? `${summary.today.length} tugas jatuh tempo hari ini. Semangat!`
                : 'Tidak ada deadline mendesak hari ini. Gunakan waktu untuk belajar lebih awal.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/tasks">
            <Button variant="secondary" icon={<ListChecks size={16} />}>
              Semua tugas
            </Button>
          </Link>
          <Link to="/tasks">
            <Button icon={<Plus size={16} />}>Tambah tugas</Button>
          </Link>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Ringkasan">
        <Link to="/tasks" className="card group p-4 transition hover:border-indigo-300 dark:hover:border-indigo-500/40">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tugas aktif</p>
            <span className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
              <ListChecks size={16} aria-hidden />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold">{summary.active.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">belum selesai</p>
        </Link>

        <Link to="/tasks" className="card group p-4 transition hover:border-rose-300 dark:hover:border-rose-500/40">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Terlambat</p>
            <span className="rounded-lg bg-rose-50 p-1.5 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
              <Flame size={16} aria-hidden />
            </span>
          </div>
          <p className={`mt-2 text-2xl font-bold ${summary.overdue.length > 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>
            {summary.overdue.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">perlu perhatian</p>
        </Link>

        <Link to="/tasks" className="card group p-4 transition hover:border-amber-300 dark:hover:border-amber-500/40">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Hari ini</p>
            <span className="rounded-lg bg-amber-50 p-1.5 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <Clock3 size={16} aria-hidden />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold">{summary.today.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">jatuh tempo</p>
        </Link>

        <Link to="/courses" className="card group p-4 transition hover:border-emerald-300 dark:hover:border-emerald-500/40">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Mata kuliah</p>
            <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <BookOpen size={16} aria-hidden />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold">{courses.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">semester ini</p>
        </Link>
      </section>

      <Calendar courses={courses} tasks={tasks} />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold">Deadline terdekat</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Diurutkan dari yang paling mendesak
              </p>
            </div>
            <Link
              to="/tasks"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Lihat semua <ArrowRight size={13} />
            </Link>
          </div>
          {summary.upcoming.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <CheckCircle2 size={28} className="text-emerald-500" aria-hidden />
              <p className="text-sm font-medium">Semua tugas beres!</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada tugas aktif. Tambahkan tugas baru jika ada deadline berikutnya.
              </p>
              <Link to="/tasks">
                <Button variant="secondary" size="sm" icon={<Plus size={14} />}>
                  Tambah tugas
                </Button>
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.upcoming.slice(0, 6).map((task) => {
                const priority = priorityMeta(task.priority);
                const overdue = isOverdue(task.due_date);
                return (
                  <li key={task.id} className="flex items-start gap-3 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggle.mutate(task)}
                      disabled={busyId === task.id}
                      className="mt-0.5 rounded-full text-slate-400 transition hover:text-emerald-600 dark:hover:text-emerald-400"
                      aria-label={`Selesaikan ${task.title}`}
                    >
                      <CheckCircle2 size={19} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{task.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className={overdue ? 'font-medium text-rose-600 dark:text-rose-400' : ''}>
                          {dueLabel(task.due_date)} · {relativeDueLabel(task.due_date)}
                        </span>
                        {task.course?.course_name && (
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: task.course.color_code ?? '#6366F1' }}
                            />
                            {task.course.course_name}
                          </span>
                        )}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${priority.badge}`}>
                      {priority.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card p-4">
          <h2 className="text-sm font-semibold">Progres belajar</h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Perbandingan tugas selesai dan total tugas
          </p>
          <div className="mt-4 flex items-center gap-4">
            <div
              className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(#4F46E5 ${summary.progress}%, rgba(148, 163, 184, 0.25) 0)`,
              }}
              role="img"
              aria-label={`Progres ${summary.progress}%`}
            >
              <div className="flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full bg-white dark:bg-slate-900">
                <span className="text-xl font-bold">{summary.progress}%</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">selesai</span>
              </div>
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-6">
                <dt className="text-slate-500 dark:text-slate-400">Selesai</dt>
                <dd className="font-semibold text-emerald-600 dark:text-emerald-400">{summary.completed}</dd>
              </div>
              <div className="flex items-center justify-between gap-6">
                <dt className="text-slate-500 dark:text-slate-400">Aktif</dt>
                <dd className="font-semibold text-indigo-600 dark:text-indigo-400">{summary.active.length}</dd>
              </div>
              <div className="flex items-center justify-between gap-6">
                <dt className="text-slate-500 dark:text-slate-400">Total</dt>
                <dd className="font-semibold">{tasks.length}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Link
              to="/courses"
              className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span className="inline-flex items-center gap-2">
                <CalendarDays size={15} className="text-slate-400" aria-hidden /> Kelola jadwal kuliah
              </span>
              <ArrowRight size={14} className="text-slate-400" />
            </Link>
            <Link
              to="/settings"
              className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span className="inline-flex items-center gap-2">
                <ListChecks size={15} className="text-slate-400" aria-hidden /> Atur pengingat Telegram
              </span>
              <ArrowRight size={14} className="text-slate-400" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
