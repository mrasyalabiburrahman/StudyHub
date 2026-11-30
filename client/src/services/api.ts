import axios from 'axios';

export type Priority = 'low' | 'medium' | 'high';
export type TaskSort = 'due_asc' | 'due_desc' | 'created_desc' | 'title_asc';

export interface User {
  id: number;
  name: string;
  email: string;
  telegram_chat_id: string | null;
  reminder_enabled: boolean;
  timezone: string;
  created_at?: string;
  has_custom_bot?: boolean;
  bot_username?: string | null;
}

export interface Course {
  id: number;
  course_name: string;
  lecturer_name?: string | null;
  day_of_week?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  color_code?: string | null;
  _count?: { tasks: number };
}

export interface Task {
  id: number;
  title: string;
  description?: string | null;
  due_date: string;
  priority: string;
  is_completed: boolean;
  reminder_sent: boolean;
  reminder_stage: number;
  last_reminded_at?: string | null;
  course_id?: number | null;
  course?: Course | null;
  created_at?: string;
}

export interface CourseInput {
  course_name: string;
  lecturer_name?: string | null;
  day_of_week?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  color_code?: string | null;
}

export interface TaskInput {
  title: string;
  description?: string | null;
  due_date: string;
  priority?: Priority;
  course_id?: number | null;
  is_completed?: boolean;
}

export interface TelegramStatus {
  linked: boolean;
  telegram_chat_id: string | null;
  bot_username: string;
  bot_configured: boolean;
  has_custom_bot: boolean;
  custom_bot_username: string | null;
  using_fallback: boolean;
  pending_token: {
    link_token: string;
    url: string;
    expires_at: string | null;
  } | null;
}

export interface CalendarStatus {
  enabled: boolean;
  token: string | null;
  url: string | null;
  updated_at: string | null;
}

// Dev (vite): pakai VITE_API_URL (default localhost:4000).
// Prod (di-serve backend yang sama): same-origin agar tak perlu config tambahan.
// Deploy frontend terpisah: isi VITE_API_URL saat build.
const API_BASE =
  import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:4000' : window.location.origin);

export const api = axios.create({ baseURL: `${API_BASE}/api`, timeout: 20_000 });

export const TOKEN_KEY = 'studyhub_token';

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url ?? '';
      const isCredentialRequest = url.includes('/auth/login') || url.includes('/auth/register');
      if (!isCredentialRequest && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub:unauthorized'));
      }
    }
    return Promise.reject(error);
  },
);

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ token: string; user: User }>('/auth/login', { email, password }).then((r) => r.data),
  register: (name: string, email: string, password: string) =>
    api.post<{ token: string; user: User }>('/auth/register', { name, email, password }).then((r) => r.data),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
  updateProfile: (name: string) => api.put<User>('/auth/profile', { name }).then((r) => r.data),
  updateSettings: (data: { reminder_enabled: boolean; timezone: string }) =>
    api.put<User>('/auth/settings', data).then((r) => r.data),
  changePassword: (current_password: string, new_password: string) =>
    api.put<{ ok: boolean }>('/auth/password', { current_password, new_password }).then((r) => r.data),
  deleteAccount: (password: string) => api.delete('/auth/account', { data: { password } }),
};

export const courseApi = {
  list: () => api.get<Course[]>('/courses').then((r) => r.data),
  create: (data: CourseInput) => api.post<Course>('/courses', data).then((r) => r.data),
  update: (id: number, data: Partial<CourseInput>) =>
    api.put<Course>(`/courses/${id}`, data).then((r) => r.data),
  remove: (id: number) => api.delete(`/courses/${id}`),
};

export const taskApi = {
  list: (params?: {
    completed?: boolean;
    due_soon?: boolean;
    course_id?: number;
    priority?: Priority;
    search?: string;
    sort?: TaskSort;
  }) => api.get<Task[]>('/tasks', { params }).then((r) => r.data),
  create: (data: TaskInput) => api.post<Task>('/tasks', data).then((r) => r.data),
  update: (id: number, data: Partial<TaskInput>) =>
    api.put<Task>(`/tasks/${id}`, data).then((r) => r.data),
  complete: (id: number) => api.patch<Task>(`/tasks/${id}/complete`).then((r) => r.data),
  reopen: (id: number) => api.patch<Task>(`/tasks/${id}/reopen`).then((r) => r.data),
  remove: (id: number) => api.delete(`/tasks/${id}`),
};

export const telegramApi = {
  status: () => api.get<TelegramStatus>('/telegram/status').then((r) => r.data),
  linkToken: () =>
    api
      .get<{ link_token: string; url: string; bot_username: string; expires_at: string }>(
        '/telegram/link-token',
      )
      .then((r) => r.data),
  unlink: () => api.post<{ ok: boolean }>('/telegram/unlink').then((r) => r.data),
  saveBot: (bot_token: string, bot_username?: string) =>
    api
      .post<{ ok: boolean; bot_username: string; needs_relink: boolean }>('/telegram/bot', {
        bot_token,
        ...(bot_username ? { bot_username } : {}),
      })
      .then((r) => r.data),
  removeBot: () =>
    api
      .delete<{ ok: boolean; bot_username: string; needs_relink: boolean }>('/telegram/bot')
      .then((r) => r.data),
  testBot: () => api.post<{ ok: boolean; via: string }>('/telegram/bot/test').then((r) => r.data),
};

export const calendarApi = {
  status: () => api.get<CalendarStatus>('/calendar/status').then((r) => r.data),
  create: () => api.post<CalendarStatus>('/calendar/token').then((r) => r.data),
  revoke: () => api.delete<{ ok: boolean }>('/calendar/token').then((r) => r.data),
};
