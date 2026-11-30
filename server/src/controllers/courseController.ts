import type { Response } from 'express';
import { prisma } from '../config/db.js';
import { HttpError, parseId } from '../lib/http.js';
import type { AuthRequest } from '../middlewares/auth.js';
import { courseCreateSchema, courseUpdateSchema } from '../validation/schemas.js';

export async function listCourses(req: AuthRequest, res: Response) {
  const courses = await prisma.course.findMany({
    where: { user_id: req.userId! },
    orderBy: [{ day_of_week: 'asc' }, { start_time: 'asc' }, { id: 'desc' }],
    include: { _count: { select: { tasks: true } } },
  });
  res.json(courses);
}

export async function createCourse(req: AuthRequest, res: Response) {
  const data = courseCreateSchema.parse(req.body);
  const course = await prisma.course.create({
    data: { ...data, user_id: req.userId! },
  });
  res.status(201).json(course);
}

export async function updateCourse(req: AuthRequest, res: Response) {
  const id = parseId(req.params.id);
  const existing = await prisma.course.findFirst({ where: { id, user_id: req.userId! } });
  if (!existing) throw new HttpError(404, 'Course tidak ditemukan');

  const patch = courseUpdateSchema.parse(req.body);
  const nextStart = patch.start_time !== undefined ? patch.start_time : existing.start_time;
  const nextEnd = patch.end_time !== undefined ? patch.end_time : existing.end_time;
  if (nextStart && nextEnd && nextEnd <= nextStart) {
    throw new HttpError(422, 'Jam selesai harus lebih besar dari jam mulai');
  }

  const course = await prisma.course.update({
    where: { id },
    data: patch,
  });
  res.json(course);
}

export async function deleteCourse(req: AuthRequest, res: Response) {
  const id = parseId(req.params.id);
  const existing = await prisma.course.findFirst({ where: { id, user_id: req.userId! } });
  if (!existing) throw new HttpError(404, 'Course tidak ditemukan');
  await prisma.course.delete({ where: { id } });
  res.status(204).send();
}
