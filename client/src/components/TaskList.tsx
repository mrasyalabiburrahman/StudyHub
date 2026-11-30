import { BellRing, CheckCircle2, Circle, ListChecks, Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { priorityMeta, TOTAL_REMINDER_STAGES } from '../lib/constants';
import { dueLabel, isOverdue, relativeDueLabel, toDate } from '../lib/date';
import type { Task } from '../services/api';
import { EmptyState } from './ui/States';

interface TaskListProps {
  tasks: Task[];
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  busyId?: number | null;
  emptyAction?: ReactNode;
}

export function TaskList({ tasks, onToggle, onEdit, onDelete, busyId, emptyAction }: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={<ListChecks size={24} aria-hidden />}
        title="Belum ada tugas di filter ini"
        description="Tambahkan tugas baru atau ubah filter untuk melihat tugas lainnya."
        action={emptyAction}
      />
    );
  }

  return (
    <ul className="space-y-2.5">
      {tasks.map((task) => {
        const priority = priorityMeta(task.priority);
        const overdue = !task.is_completed && isOverdue(task.due_date);
        const busy = busyId === task.id;
        const stage = Math.min(Math.max(task.reminder_stage ?? 0, 0), TOTAL_REMINDER_STAGES);

        return (
          <li
            key={task.id}
            className={`card group flex items-start gap-3 p-3.5 transition hover:border-slate-300 dark:hover:border-slate-700 ${
              task.is_completed ? 'opacity-70' : ''
            } ${busy ? 'animate-pulse' : ''}`}
          >
            <button
              type="button"
              onClick={() => onToggle(task)}
              disabled={busy}
              className={`mt-0.5 shrink-0 rounded-full transition ${
                task.is_completed
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-400 hover:text-emerald-600 dark:text-slate-500 dark:hover:text-emerald-400'
              }`}
              aria-label={task.is_completed ? 'Buka kembali tugas' : 'Tandai selesai'}
              title={task.is_completed ? 'Buka kembali' : 'Tandai selesai'}
            >
              {task.is_completed ? <CheckCircle2 size={22} /> : <Circle size={22} />}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p
                  className={`min-w-0 break-words text-sm font-semibold ${
                    task.is_completed ? 'line-through' : ''
                  }`}
                >
                  {task.title}
                </p>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${priority.badge}`}>
                  {priority.label}
                </span>
                {task.is_completed && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Selesai
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span className={overdue ? 'font-medium text-rose-600 dark:text-rose-400' : ''}>
                  {overdue ? 'Terlambat · ' : ''}
                  {dueLabel(task.due_date)}
                  {!task.is_completed && (
                    <span className="opacity-75"> ({relativeDueLabel(task.due_date)})</span>
                  )}
                </span>
                {task.course?.course_name ? (
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: task.course.color_code ?? '#6366F1' }}
                    />
                    {task.course.course_name}
                  </span>
                ) : (
                  <span className="opacity-60">Tanpa mata kuliah</span>
                )}
                {!task.is_completed && stage > 0 && (
                  <span className="inline-flex items-center gap-1" title={`Pengingat ke-${stage} dari ${TOTAL_REMINDER_STAGES}`}>
                    <BellRing size={11} aria-hidden /> Pengingat {stage}/{TOTAL_REMINDER_STAGES}
                  </span>
                )}
              </div>

              {task.description && (
                <p className="mt-1.5 line-clamp-2 whitespace-pre-line text-xs text-slate-600 dark:text-slate-300">
                  {task.description}
                </p>
              )}
              <p className="mt-1 text-[10px] text-slate-400 dark:text-slate-500">
                Dibuat {toDate(task.created_at ?? task.due_date).toLocaleDateString('id-ID')}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => onEdit(task)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-300"
                aria-label={`Edit ${task.title}`}
                title="Edit tugas"
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                onClick={() => onDelete(task)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                aria-label={`Hapus ${task.title}`}
                title="Hapus tugas"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
