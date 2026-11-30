import { z } from 'zod';
import { isValidTimeZone } from '../lib/time.js';

export const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const;
export const PRIORITIES = ['low', 'medium', 'high'] as const;
export const TASK_SORTS = ['due_asc', 'due_desc', 'created_desc', 'title_asc'] as const;

const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Format jam harus HH:mm (contoh 08:30)');

const colorCode = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Warna harus format hex, contoh #6366F1');

const nullableText = (max: number) =>
  z
    .union([z.string().trim().max(max), z.null()])
    .optional()
    .transform((value) => (value === '' ? null : value));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Format email tidak valid').max(254));

export const passwordSchema = z
  .string()
  .min(8, 'Password minimal 8 karakter')
  .max(72, 'Password maksimal 72 karakter');

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80),
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Password wajib diisi').max(72),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'Password saat ini wajib diisi').max(72),
    new_password: passwordSchema,
  })
  .strict();

export const deleteAccountSchema = z
  .object({
    password: z.string().min(1, 'Password wajib diisi').max(72),
  })
  .strict();

export const settingsSchema = z
  .object({
    reminder_enabled: z.boolean(),
    timezone: z.string().trim().min(1).refine(isValidTimeZone, 'Timezone tidak valid'),
  })
  .strict();

const courseFields = {
  course_name: z.string().trim().min(1, 'Nama mata kuliah wajib diisi').max(120),
  lecturer_name: nullableText(120),
  day_of_week: z.enum(DAYS).nullable().optional(),
  start_time: timeString.nullable().optional(),
  end_time: timeString.nullable().optional(),
  color_code: colorCode.nullable().optional(),
};

export const courseCreateSchema = z
  .object(courseFields)
  .strict()
  .refine(
    (value) => !value.start_time || !value.end_time || value.end_time > value.start_time,
    { message: 'Jam selesai harus lebih besar dari jam mulai', path: ['end_time'] },
  );

export const courseUpdateSchema = z.object(courseFields).partial().strict();

export const taskCreateSchema = z
  .object({
    title: z.string().trim().min(1, 'Judul tugas wajib diisi').max(160),
    description: nullableText(2000),
    due_date: z.coerce.date({ message: 'Tanggal deadline tidak valid' }),
    priority: z.enum(PRIORITIES).optional().default('medium'),
    course_id: z.coerce.number().int().positive().nullable().optional(),
  })
  .strict();

export const taskUpdateSchema = z
  .object({
    title: z.string().trim().min(1, 'Judul tugas wajib diisi').max(160).optional(),
    description: nullableText(2000),
    due_date: z.coerce.date({ message: 'Tanggal deadline tidak valid' }).optional(),
    priority: z.enum(PRIORITIES).optional(),
    course_id: z.coerce.number().int().positive().nullable().optional(),
    is_completed: z.boolean().optional(),
  })
  .strict();

export const taskQuerySchema = z
  .object({
    completed: z.enum(['true', 'false']).optional(),
    due_soon: z.enum(['true', 'false']).optional(),
    course_id: z.coerce.number().int().positive().optional(),
    priority: z.enum(PRIORITIES).optional(),
    search: z.string().trim().max(100).optional(),
    sort: z.enum(TASK_SORTS).optional(),
  })
  .strict();

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID tidak valid'),
});

export const saveBotSchema = z
  .object({
    bot_token: z
      .string()
      .trim()
      .min(20, 'Token bot terlalu pendek')
      .max(200)
      .regex(/^\d+:[A-Za-z0-9_-]+$/, 'Format token bot tidak valid'),
    bot_username: z.string().trim().max(64).optional(),
  })
  .strict();

export const calendarTokenParamSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{32,64}$/i, 'Token kalender tidak valid'),
});
