import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import DatePicker, { registerLocale } from 'react-datepicker';
import { id as localeId } from 'date-fns/locale/id';
import 'react-datepicker/dist/react-datepicker.css';
import { PRIORITIES } from '../lib/constants';
import { getErrorMessage } from '../lib/errors';
import { taskApi, type Course, type Priority, type Task, type TaskInput } from '../services/api';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';

registerLocale('id', localeId);

interface TaskFormModalProps {
  task: Task | null;
  courses: Course[];
  onClose: () => void;
}

export function TaskFormModal({ task, courses, onClose }: TaskFormModalProps) {
  const qc = useQueryClient();
  const toast = useToast();
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [due, setDue] = useState<Date | null>(task ? new Date(task.due_date) : null);
  const [priority, setPriority] = useState<Priority>(
    (task?.priority as Priority | undefined) ?? 'medium',
  );
  const [courseId, setCourseId] = useState(task?.course_id ? String(task.course_id) : '');
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: (data: TaskInput) =>
      task ? taskApi.update(task.id, data) : taskApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['courses'] });
      toast.success(task ? 'Tugas diperbarui.' : 'Tugas berhasil ditambahkan.');
      onClose();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Judul tugas wajib diisi.');
      return;
    }
    if (!due) {
      setError('Tanggal dan jam deadline wajib diisi.');
      return;
    }

    save.mutate({
      title: title.trim(),
      description: description.trim() || null,
      due_date: due.toISOString(),
      priority,
      course_id: courseId ? Number(courseId) : null,
    });
  };

  return (
    <Modal
      title={task ? 'Edit tugas' : 'Tambah tugas'}
      description="Atur deadline dengan tepat agar pengingat Telegram berjalan sesuai jadwal."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Batal
          </Button>
          <Button type="submit" form="task-form" loading={save.isPending}>
            {task ? 'Simpan perubahan' : 'Tambah tugas'}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="task-title" className="label">
            Judul tugas <span className="text-rose-500">*</span>
          </label>
          <input
            id="task-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="cth: Menyelesaikan latihan React"
            className="input mt-1.5"
            autoFocus
            maxLength={160}
            required
          />
        </div>

        <div>
          <label htmlFor="task-description" className="label">
            Deskripsi
          </label>
          <textarea
            id="task-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Detail tugas, link, atau catatan tambahan (opsional)"
            className="input mt-1.5 min-h-[88px] resize-y"
            maxLength={2000}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="task-due" className="label">
              Deadline <span className="text-rose-500">*</span>
            </label>
            <DatePicker
              id="task-due"
              selected={due}
              onChange={(date: Date | null) => setDue(date)}
              locale="id"
              showTimeSelect
              timeFormat="HH:mm"
              timeIntervals={15}
              dateFormat="dd MMM yyyy HH:mm"
              placeholderText="Pilih tanggal & jam"
              showMonthDropdown
              showYearDropdown
              dropdownMode="select"
              isClearable
              className="input mt-1.5"
              wrapperClassName="w-full"
              calendarClassName="studyhub-datepicker"
            />
          </div>
          <div>
            <label htmlFor="task-priority" className="label">
              Prioritas
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as Priority)}
              className="input mt-1.5"
            >
              {PRIORITIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="task-course" className="label">
            Mata kuliah
          </label>
          <select
            id="task-course"
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
            className="input mt-1.5"
          >
            <option value="">Tanpa mata kuliah</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.course_name}
              </option>
            ))}
          </select>
          {courses.length === 0 && (
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Belum ada mata kuliah. Tambahkan dulu di halaman Kuliah agar tugas bisa dikelompokkan.
            </p>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
