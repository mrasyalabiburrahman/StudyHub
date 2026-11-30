import type { Request, Response } from 'express';
import crypto from 'crypto';
import { prisma } from '../config/db.js';
import { HttpError } from '../lib/http.js';
import type { AuthRequest } from '../middlewares/auth.js';
import { buildCalendar } from '../services/icalService.js';
import { calendarTokenParamSchema } from '../validation/schemas.js';

function newCalendarToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

function calendarUrl(req: Request, token: string): string {
  return `${req.protocol}://${req.get('host')}/api/calendar/${token}.ics`;
}

export async function getCalendarStatus(req: AuthRequest, res: Response) {
  const sync = await prisma.calendarSync.findUnique({ where: { user_id: req.userId! } });
  if (!sync) {
    return res.json({ enabled: false, token: null, url: null, updated_at: null });
  }
  return res.json({
    enabled: true,
    token: sync.ical_token,
    url: calendarUrl(req, sync.ical_token),
    updated_at: sync.updated_at.toISOString(),
  });
}

export async function createOrRotateCalendarToken(req: AuthRequest, res: Response) {
  const token = newCalendarToken();
  const sync = await prisma.calendarSync.upsert({
    where: { user_id: req.userId! },
    create: { user_id: req.userId!, ical_token: token },
    update: { ical_token: token },
  });
  return res.json({
    enabled: true,
    token: sync.ical_token,
    url: calendarUrl(req, sync.ical_token),
    updated_at: sync.updated_at.toISOString(),
  });
}

export async function revokeCalendarToken(req: AuthRequest, res: Response) {
  await prisma.calendarSync.deleteMany({ where: { user_id: req.userId! } });
  return res.json({ ok: true });
}

/** Endpoint publik — hanya bisa diakses dengan token acak 48 karakter. */
export async function getPublicCalendar(req: Request, res: Response) {
  const parsed = calendarTokenParamSchema.safeParse(req.params);
  if (!parsed.success) throw new HttpError(404, 'Kalender tidak ditemukan');
  const { token } = parsed.data;
  const sync = await prisma.calendarSync.findUnique({
    where: { ical_token: token },
    include: {
      user: {
        select: {
          timezone: true,
          courses: { orderBy: [{ day_of_week: 'asc' }, { start_time: 'asc' }] },
          tasks: { orderBy: { due_date: 'asc' }, include: { course: true } },
        },
      },
    },
  });
  if (!sync) throw new HttpError(404, 'Kalender tidak ditemukan');

  const ics = buildCalendar({
    tasks: sync.user.tasks,
    courses: sync.user.courses,
    timeZone: sync.user.timezone,
  });

  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="studyhub.ics"');
  res.setHeader('Cache-Control', 'private, max-age=300');
  return res.send(ics);
}
