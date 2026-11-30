import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isToday } from 'date-fns';
import { AlertTriangle, CheckCircle2, ListChecks, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { TaskFormModal } from '../components/TaskFormModal';
import { TaskList } from '../components/TaskList';
import { Button } from '../components/ui/Button';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { ErrorState, Skeleton } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { useTaskToggle } from '../hooks/useTaskToggle';
import { PRIORITIES, priorityMeta } from '../lib/constants';
import { toDate } from '../lib/date';
import { getErrorMessage } from '../lib/errors';
import { courseApi, taskApi, type Course, type Priority, type Task } from '../services/api';

type StatusFilter = 'all' | 'active' | 'overdue' | 'completed';
type SortMode = 'due_asc' | 'due_desc' | 'priority' | 'created_desc';

const STATUS_TABS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'active', label: 'Aktif' },
  { value: 'overdue', label: 'Terlambat' },
  { value: 'completed', label: 'Selesai' },
];

const EMPTY_TASKS: Task[] = [];
const EMPTY_COURSES: Course[] = [];

export function Tasks() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [sort, setSort] = useState<SortMode>('due_asc');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const { toggle, busyId } = useTaskToggle();

  const tasksQuery = useQuery({ queryKey: ['tasks'], queryFn: () => taskApi.list() });
  const coursesQuery = useQuery({ queryKey: ['courses'], queryFn: courseApi.list });
  const tasks = tasksQuery.data ?? EMPTY_TASKS;
  const courses = coursesQuery.data ?? EMPTY_COURSES;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const counts = useMemo(() => {
    const active = tasks.filter((task) => !task.is_completed);
    return {
      all: tasks.length,
      active: active.length,
      overdue: active.filter((task) => toDate(task.due_date).getTime() < now).length,
      completed: tasks.length - active.length,
      today: active.filter((task) => isToday(toDate(task.due_date))).length,
    };
  }, [tasks, now]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const result = tasks.filter((task) => {
      if (status === 'active' && task.is_completed) return false;
      if (status === 'completed' && !task.is_completed) return false;
      if (status === 'overdue') {
        if (task.is_completed || toDate(task.due_date).getTime() >= now) return false;
      }
      if (courseFilter !== 'all') {
        if (courseFilter === 'none' && task.course_id) return false;
        if (courseFilter !== 'none' && task.course_id !== Number(courseFilter)) return false;
      }
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (needle) {
        const haystack = `${task.title} ${task.description ?? ''} ${task.course?.course_name ?? ''}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });

    return result.sort((a, b) => {
      if (sort === 'due_desc') return toDate(b.due_date).getTime() - toDate(a.due_date).getTime();
      if (sort === 'created_desc') {
        return toDate(b.created_at ?? b.due_date).getTime() - toDate(a.created_at ?? a.due_date).getTime();
      }
      if (sort === 'priority') {
        const diff = priorityMeta(b.priority).order - priorityMeta(a.priority).order;
        if (diff !== 0) return diff;
      }
      return toDate(a.due_date).getTime() - toDate(b.due_date).getTime();
    });
  }, [tasks, search, status, courseFilter, priorityFilter, sort, now]);

  const remove = useMutation({
    mutationFn: (id: number) => taskApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['courses'] });
      toast.success('Tugas dihapus.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditing(task);
    setFormOpen(true);
  };

  const handleDelete = async (task: Task) => {
    const ok = await confirm({
      title: `Hapus "${task.title}"?`,
      message: 'Tugas akan dihapus permanen beserta riwayat pengingatnya.',
      confirmLabel: 'Hapus tugas',
      danger: true,
    });
    if (ok) remove.mutate(task.id);
  };

  const filtersActive =
    status !== 'all' || courseFilter !== 'all' || priorityFilter !== 'all' || !!search.trim();

  const resetFilters = () => {
    setStatus('all');
    setCourseFilter('all');
    setPriorityFilter('all');
    setSearch('');
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Tugas &amp; Deadline</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {counts.active} aktif · {counts.today} jatuh tempo hari ini · {counts.overdue} terlambat
          </p>
        </div>
        <Button icon={<Plus size={16} />} onClick={openCreate}>
          Tambah tugas
        </Button>
      </header>

      {counts.overdue > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
          <AlertTriangle size={16} aria-hidden />
          <span className="flex-1">
            {counts.overdue} tugas sudah melewati deadline. Segera selesaikan atau perbarui tanggalnya.
          </span>
          <button
            type="button"
            onClick={() => setStatus('overdue')}
            className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500"
          >
            Lihat
          </button>
        </div>
      )}

      <div className="card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari judul, deskripsi, atau mata kuliah…"
              className="input pl-9"
              aria-label="Cari tugas"
            />
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatus(tab.value)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  status === tab.value
                    ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
                <span className="ml-1 opacity-60">{counts[tab.value]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
            <SlidersHorizontal size={12} aria-hidden /> Filter
          </span>
          <select
            value={courseFilter}
            onChange={(event) => setCourseFilter(event.target.value)}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            aria-label="Filter mata kuliah"
          >
            <option value="all">Semua mata kuliah</option>
            <option value="none">Tanpa mata kuliah</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.course_name}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value as 'all' | Priority)}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            aria-label="Filter prioritas"
          >
            <option value="all">Semua prioritas</option>
            {PRIORITIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortMode)}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            aria-label="Urutkan tugas"
          >
            <option value="due_asc">Deadline terdekat</option>
            <option value="due_desc">Deadline terjauh</option>
            <option value="priority">Prioritas tertinggi</option>
            <option value="created_desc">Terbaru dibuat</option>
          </select>
          {filtersActive && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Reset filter
            </button>
          )}
          <span className="ml-auto text-[11px] text-slate-500 dark:text-slate-400">
            Menampilkan {filtered.length} dari {tasks.length} tugas
          </span>
        </div>
      </div>

      {tasksQuery.isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card p-3.5">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="mt-2 h-3 w-2/3" />
            </div>
          ))}
        </div>
      ) : tasksQuery.isError ? (
        <ErrorState message={getErrorMessage(tasksQuery.error)} onRetry={() => tasksQuery.refetch()} />
      ) : (
        <TaskList
          tasks={filtered}
          onToggle={(task) => toggle.mutate(task)}
          onEdit={openEdit}
          onDelete={handleDelete}
          busyId={busyId}
          emptyAction={
            filtersActive ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset filter
              </Button>
            ) : (
              <Button icon={<Plus size={16} />} onClick={openCreate}>
                Tambah tugas
              </Button>
            )
          }
        />
      )}

      {counts.completed > 0 && status !== 'completed' && (
        <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <CheckCircle2 size={14} className="text-emerald-500" aria-hidden />
          {counts.completed} tugas sudah selesai. Pilih tab “Selesai” untuk melihatnya.
        </p>
      )}

      {tasks.length === 0 && !tasksQuery.isLoading && !tasksQuery.isError && (
        <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <ListChecks size={14} aria-hidden /> Mulai dengan menambahkan tugas pertamamu.
        </p>
      )}

      {formOpen && (
        <TaskFormModal
          key={editing?.id ?? 'new'}
          task={editing}
          courses={courses}
          onClose={() => setFormOpen(false)}
        />
      )}
    </div>
  );
}
