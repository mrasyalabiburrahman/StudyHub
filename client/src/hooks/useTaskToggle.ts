import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../lib/errors';
import { taskApi, type Task } from '../services/api';

/** Toggle selesai/buka tugas dengan update cache optimistis. */
export function useTaskToggle() {
  const qc = useQueryClient();
  const toast = useToast();
  const [busyId, setBusyId] = useState<number | null>(null);

  const toggle = useMutation({
    mutationFn: (task: Task) =>
      task.is_completed ? taskApi.reopen(task.id) : taskApi.complete(task.id),
    onMutate: (task) => setBusyId(task.id),
    onSuccess: (updated) => {
      qc.setQueryData<Task[]>(['tasks'], (current) =>
        current?.map((task) => (task.id === updated.id ? updated : task)),
      );
      toast.success(updated.is_completed ? 'Tugas ditandai selesai. 🎉' : 'Tugas dibuka kembali.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () => {
      setBusyId(null);
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['courses'] });
    },
  });

  return { toggle, busyId };
}
