import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Task } from '../services/api';
import { TaskList } from './TaskList';

const baseTask: Task = {
  id: 7,
  title: 'Menyelesaikan laporan',
  description: 'Bab 1 sampai 3',
  due_date: new Date(Date.now() + 86_400_000).toISOString(),
  priority: 'high',
  is_completed: false,
  reminder_sent: false,
  reminder_stage: 2,
  course_id: 3,
  course: {
    id: 3,
    course_name: 'Pemrograman Web',
    color_code: '#6366F1',
  },
  created_at: new Date().toISOString(),
};

describe('TaskList', () => {
  it('menampilkan detail tugas dan memanggil aksi yang sesuai', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    render(
      <TaskList
        tasks={[baseTask]}
        onToggle={onToggle}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    expect(screen.getByText('Menyelesaikan laporan')).toBeInTheDocument();
    expect(screen.getByText('Pemrograman Web')).toBeInTheDocument();
    expect(screen.getByText('Tinggi')).toBeInTheDocument();
    expect(screen.getByText('Pengingat 2/10')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tandai selesai' }));
    expect(onToggle).toHaveBeenCalledWith(baseTask);

    await user.click(screen.getByRole('button', { name: 'Edit Menyelesaikan laporan' }));
    expect(onEdit).toHaveBeenCalledWith(baseTask);

    await user.click(screen.getByRole('button', { name: 'Hapus Menyelesaikan laporan' }));
    expect(onDelete).toHaveBeenCalledWith(baseTask);
  });

  it('menampilkan empty state saat tidak ada tugas', () => {
    render(
      <TaskList tasks={[]} onToggle={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(screen.getByText('Belum ada tugas di filter ini')).toBeInTheDocument();
  });

  it('menandai tugas selesai dengan tombol buka kembali', () => {
    render(
      <TaskList
        tasks={[{ ...baseTask, is_completed: true }]}
        onToggle={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Buka kembali tugas' })).toBeInTheDocument();
    expect(screen.getByText('Selesai')).toBeInTheDocument();
  });
});
