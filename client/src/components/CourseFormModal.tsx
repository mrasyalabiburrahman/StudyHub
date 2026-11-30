import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { DAYS } from '../lib/constants';
import { getErrorMessage } from '../lib/errors';
import { courseApi, type Course, type CourseInput } from '../services/api';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';

interface CourseFormModalProps {
  course: Course | null;
  onClose: () => void;
}

const COLORS = ['#6366F1', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6'];

export function CourseFormModal({ course, onClose }: CourseFormModalProps) {
  const qc = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState(course?.course_name ?? '');
  const [lecturer, setLecturer] = useState(course?.lecturer_name ?? '');
  const [day, setDay] = useState(course?.day_of_week ?? 'Senin');
  const [start, setStart] = useState(course?.start_time ?? '');
  const [end, setEnd] = useState(course?.end_time ?? '');
  const [color, setColor] = useState(course?.color_code ?? '#6366F1');
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: (data: CourseInput) =>
      course ? courseApi.update(course.id, data) : courseApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['courses'] });
      toast.success(course ? 'Mata kuliah diperbarui.' : 'Mata kuliah ditambahkan.');
      onClose();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Nama mata kuliah wajib diisi.');
      return;
    }
    if (start && end && end <= start) {
      setError('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }

    save.mutate({
      course_name: name.trim(),
      lecturer_name: lecturer.trim() || null,
      day_of_week: day || null,
      start_time: start || null,
      end_time: end || null,
      color_code: color,
    });
  };

  return (
    <Modal
      title={course ? 'Edit mata kuliah' : 'Tambah mata kuliah'}
      description="Isi jadwal kuliah rutin mingguan. Jam bersifat opsional."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Batal
          </Button>
          <Button type="submit" form="course-form" loading={save.isPending}>
            {course ? 'Simpan perubahan' : 'Tambah mata kuliah'}
          </Button>
        </>
      }
    >
      <form id="course-form" onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="course-name" className="label">
            Nama mata kuliah <span className="text-rose-500">*</span>
          </label>
          <input
            id="course-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="cth: Pemrograman Web 1"
            className="input mt-1.5"
            autoFocus
            maxLength={120}
            required
          />
        </div>

        <div>
          <label htmlFor="course-lecturer" className="label">
            Nama dosen
          </label>
          <input
            id="course-lecturer"
            value={lecturer}
            onChange={(event) => setLecturer(event.target.value)}
            placeholder="cth: Dr. Budi Santoso"
            className="input mt-1.5"
            maxLength={120}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="course-day" className="label">
              Hari
            </label>
            <select
              id="course-day"
              value={day}
              onChange={(event) => setDay(event.target.value)}
              className="input mt-1.5"
            >
              {DAYS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="course-start" className="label">
              Jam mulai
            </label>
            <input
              id="course-start"
              type="time"
              value={start}
              onChange={(event) => setStart(event.target.value)}
              className="input mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="course-end" className="label">
              Jam selesai
            </label>
            <input
              id="course-end"
              type="time"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
              className="input mt-1.5"
            />
          </div>
        </div>

        <div>
          <span className="label">Warna label</span>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {COLORS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setColor(item)}
                className={`h-8 w-8 rounded-full ring-offset-2 transition dark:ring-offset-slate-900 ${
                  color.toLowerCase() === item.toLowerCase()
                    ? 'ring-2 ring-slate-900 dark:ring-white'
                    : 'ring-1 ring-slate-200 hover:scale-110 dark:ring-slate-700'
                }`}
                style={{ backgroundColor: item }}
                aria-label={`Pilih warna ${item}`}
                aria-pressed={color.toLowerCase() === item.toLowerCase()}
              />
            ))}
            <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <input
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
              />
              Kustom
            </label>
          </div>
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
