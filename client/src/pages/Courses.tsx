import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CourseCard } from '../components/CourseCard';
import { CourseFormModal } from '../components/CourseFormModal';
import { Button } from '../components/ui/Button';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { DAYS } from '../lib/constants';
import { getErrorMessage } from '../lib/errors';
import { courseApi, type Course } from '../services/api';

const EMPTY_COURSES: Course[] = [];

function sortCourses(courses: Course[]): Course[] {
  return [...courses].sort((a, b) => {
    const dayA = DAYS.indexOf((a.day_of_week ?? '') as (typeof DAYS)[number]);
    const dayB = DAYS.indexOf((b.day_of_week ?? '') as (typeof DAYS)[number]);
    if (dayA !== dayB) return (dayA < 0 ? 99 : dayA) - (dayB < 0 ? 99 : dayB);
    return (a.start_time ?? '99:99').localeCompare(b.start_time ?? '99:99');
  });
}

export function Courses() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);

  const coursesQuery = useQuery({ queryKey: ['courses'], queryFn: courseApi.list });
  const courses = coursesQuery.data ?? EMPTY_COURSES;

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const base = needle
      ? courses.filter(
          (course) =>
            course.course_name.toLowerCase().includes(needle) ||
            (course.lecturer_name ?? '').toLowerCase().includes(needle) ||
            (course.day_of_week ?? '').toLowerCase().includes(needle),
        )
      : courses;
    return sortCourses(base);
  }, [courses, search]);

  const remove = useMutation({
    mutationFn: (id: number) => courseApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['courses'] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
      toast.success('Mata kuliah dihapus.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (course: Course) => {
    setEditing(course);
    setFormOpen(true);
  };

  const handleDelete = async (course: Course) => {
    const taskCount = course._count?.tasks ?? 0;
    const ok = await confirm({
      title: `Hapus "${course.course_name}"?`,
      message:
        taskCount > 0
          ? `Ada ${taskCount} tugas yang terkait. Tugas tidak ikut terhapus, tetapi akan menjadi "Tanpa mata kuliah".`
          : 'Mata kuliah ini akan dihapus permanen.',
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (ok) remove.mutate(course.id);
  };

  const totalTasks = courses.reduce((sum, course) => sum + (course._count?.tasks ?? 0), 0);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Mata Kuliah</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {courses.length} mata kuliah · {totalTasks} tugas terkait
          </p>
        </div>
        <Button icon={<Plus size={16} />} onClick={openCreate}>
          Tambah mata kuliah
        </Button>
      </header>

      <div className="relative max-w-sm">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari nama, dosen, atau hari…"
          className="input pl-9"
          aria-label="Cari mata kuliah"
        />
      </div>

      {coursesQuery.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card p-4">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="mt-2 h-3 w-1/2" />
              <Skeleton className="mt-4 h-3 w-3/4" />
            </div>
          ))}
        </div>
      ) : coursesQuery.isError ? (
        <ErrorState
          message={getErrorMessage(coursesQuery.error)}
          onRetry={() => coursesQuery.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={24} aria-hidden />}
          title={courses.length === 0 ? 'Belum ada mata kuliah' : 'Mata kuliah tidak ditemukan'}
          description={
            courses.length === 0
              ? 'Tambahkan jadwal kuliah pertamamu agar tugas bisa dikelompokkan dan tampil di kalender.'
              : 'Coba kata kunci lain atau hapus filter pencarian.'
          }
          action={
            courses.length === 0 ? (
              <Button icon={<Plus size={16} />} onClick={openCreate}>
                Tambah mata kuliah
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setSearch('')}>
                Hapus pencarian
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              onEdit={openEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {formOpen && (
        <CourseFormModal
          key={editing?.id ?? 'new'}
          course={editing}
          onClose={() => setFormOpen(false)}
        />
      )}
    </div>
  );
}
