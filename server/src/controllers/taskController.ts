import type { Response } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../config/db.js';
import { HttpError, parseId } from '../lib/http.js';
import type { AuthRequest } from '../middlewares/auth.js';
import { taskCreateSchema, taskQuerySchema, taskUpdateSchema } from '../validation/schemas.js';

async function assertCourseOwner(courseId: number, userId: number) {
  const course = await prisma.course.findFirst({ where: { id: courseId, user_id: userId } });
  if (!course) throw new HttpError(400, 'course_id tidak valid');
}

export async function listTasks(req: AuthRequest, res: Response) {
  const query = taskQuerySchema.parse(req.query);
  const where: Prisma.TaskWhereInput = { user_id: req.userId! };

  if (query.completed === 'true') where.is_completed = true;
  if (query.completed === 'false') where.is_completed = false;
  if (query.due_soon === 'true') {
    where.due_date = { lte: new Date(Date.now() + 48 * 3600 * 1000) };
    where.is_completed = false;
  }
  if (query.course_id) where.course_id = query.course_id;
  if (query.priority) where.priority = query.priority;
  if (query.search) {
    where.OR = [
      { title: { contains: query.search } },
      { description: { contains: query.search } },
    ];
  }

  const orderBy: Prisma.TaskOrderByWithRelationInput =
    query.sort === 'due_desc'
      ? { due_date: 'desc' }
      : query.sort === 'created_desc'
        ? { created_at: 'desc' }
        : query.sort === 'title_asc'
          ? { title: 'asc' }
          : { due_date: 'asc' };

  const tasks = await prisma.task.findMany({
    where,
    orderBy,
    include: { course: true },
    take: 500,
  });
  res.json(tasks);
}

export async function createTask(req: AuthRequest, res: Response) {
  const data = taskCreateSchema.parse(req.body);
  if (data.course_id) await assertCourseOwner(data.course_id, req.userId!);

  const task = await prisma.task.create({
    data: {
      user_id: req.userId!,
      title: data.title,
      description: data.description ?? null,
      due_date: data.due_date,
      priority: data.priority,
      course_id: data.course_id ?? null,
    },
    include: { course: true },
  });
  res.status(201).json(task);
}

export async function updateTask(req: AuthRequest, res: Response) {
  const id = parseId(req.params.id);
  const existing = await prisma.task.findFirst({ where: { id, user_id: req.userId! } });
  if (!existing) throw new HttpError(404, 'Task tidak ditemukan');

  const patch = taskUpdateSchema.parse(req.body);
  if (patch.course_id) await assertCourseOwner(patch.course_id, req.userId!);

  const data: Prisma.TaskUncheckedUpdateInput = {};
  if (patch.title !== undefined) data.title = patch.title;
  if (patch.description !== undefined) data.description = patch.description;
  if (patch.due_date !== undefined) data.due_date = patch.due_date;
  if (patch.priority !== undefined) data.priority = patch.priority;
  if (patch.course_id !== undefined) data.course_id = patch.course_id;
  if (patch.is_completed !== undefined) data.is_completed = patch.is_completed;

  const dueChanged =
    patch.due_date !== undefined && patch.due_date.getTime() !== existing.due_date.getTime();
  const reopened = patch.is_completed === false && existing.is_completed === true;
  if (dueChanged || reopened) {
    // Jadwal berubah / tugas dibuka lagi → mulai ulang eskalasi dari tahap 0.
    data.reminder_stage = 0;
    data.reminder_sent = false;
    data.last_reminded_at = null;
  }

  const task = await prisma.task.update({
    where: { id },
    data,
    include: { course: true },
  });
  res.json(task);
}

export async function completeTask(req: AuthRequest, res: Response) {
  const id = parseId(req.params.id);
  const existing = await prisma.task.findFirst({ where: { id, user_id: req.userId! } });
  if (!existing) throw new HttpError(404, 'Task tidak ditemukan');
  const task = await prisma.task.update({
    where: { id },
    data: { is_completed: true },
    include: { course: true },
  });
  res.json(task);
}

export async function reopenTask(req: AuthRequest, res: Response) {
  const id = parseId(req.params.id);
  const existing = await prisma.task.findFirst({ where: { id, user_id: req.userId! } });
  if (!existing) throw new HttpError(404, 'Task tidak ditemukan');
  const task = await prisma.task.update({
    where: { id },
    data: {
      is_completed: false,
      reminder_stage: 0,
      reminder_sent: false,
      last_reminded_at: null,
    },
    include: { course: true },
  });
  res.json(task);
}

export async function deleteTask(req: AuthRequest, res: Response) {
  const id = parseId(req.params.id);
  const existing = await prisma.task.findFirst({ where: { id, user_id: req.userId! } });
  if (!existing) throw new HttpError(404, 'Task tidak ditemukan');
  await prisma.task.delete({ where: { id } });
  res.status(204).send();
}
