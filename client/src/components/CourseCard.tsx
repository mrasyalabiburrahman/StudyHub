import { BookOpen, CalendarDays, Clock, Pencil, Trash2, UserRound } from 'lucide-react';
import type { Course } from '../services/api';

function timeLabel(course: Course): string {
  if (course.start_time && course.end_time) return `${course.start_time}–${course.end_time}`;
  if (course.start_time) return course.start_time;
  return 'Belum diatur';
}

export function CourseCard({
  course,
  onEdit,
  onDelete,
}: {
  course: Course;
  onEdit: (course: Course) => void;
  onDelete: (course: Course) => void;
}) {
  const color = course.color_code ?? '#6366F1';

  return (
    <article className="card group relative overflow-hidden p-4 transition hover:border-slate-300 dark:hover:border-slate-700">
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: color }} />
      <div className="flex items-start justify-between gap-3 pl-1.5">
        <div className="min-w-0">
          <h3 className="break-words text-sm font-semibold">{course.course_name}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <UserRound size={12} aria-hidden /> {course.lecturer_name || 'Dosen belum diisi'}
          </p>
        </div>
        <div className="flex shrink-0 gap-0.5">
          <button
            type="button"
            onClick={() => onEdit(course)}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-300"
            aria-label={`Edit ${course.course_name}`}
            title="Edit mata kuliah"
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(course)}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
            aria-label={`Hapus ${course.course_name}`}
            title="Hapus mata kuliah"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-1.5 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1">
          <CalendarDays size={13} aria-hidden /> {course.day_of_week || 'Hari belum diisi'}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock size={13} aria-hidden /> {timeLabel(course)}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 pl-1.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="inline-flex items-center gap-1">
          <BookOpen size={12} aria-hidden /> {course._count?.tasks ?? 0} tugas terkait
        </span>
        <span
          className="h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-slate-900"
          style={{ backgroundColor: color }}
          title={`Warna ${color}`}
        />
      </div>
    </article>
  );
}
