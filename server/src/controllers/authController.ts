import type { Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/db.js';
import { signToken, type AuthRequest } from '../middlewares/auth.js';
import { HttpError } from '../lib/http.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  loginSchema,
  registerSchema,
  settingsSchema,
  updateProfileSchema,
} from '../validation/schemas.js';

const BCRYPT_ROUNDS = 12;

function userId(req: AuthRequest): number {
  if (!req.userId) throw new HttpError(401, 'Unauthorized');
  return req.userId;
}

function publicUser(user: {
  id: number;
  name: string;
  email: string;
  telegram_chat_id?: string | null;
  reminder_enabled?: boolean;
  timezone?: string;
  created_at?: Date;
  bot_username?: string | null;
  bot_token?: string | null;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    telegram_chat_id: user.telegram_chat_id ?? null,
    reminder_enabled: user.reminder_enabled ?? true,
    timezone: user.timezone ?? 'Asia/Jakarta',
    created_at: user.created_at,
    has_custom_bot: !!user.bot_token,
    bot_username: user.bot_username ?? null,
  };
}

export async function register(req: AuthRequest, res: Response) {
  const { name, email, password } = registerSchema.parse(req.body);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new HttpError(409, 'Email sudah terdaftar');

  const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({ data: { name, email, password_hash } });
  const token = signToken(user.id);
  return res.status(201).json({ token, user: publicUser(user) });
}

export async function login(req: AuthRequest, res: Response) {
  const { email, password } = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new HttpError(401, 'Email/password salah');

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw new HttpError(401, 'Email/password salah');

  const token = signToken(user.id);
  return res.json({ token, user: publicUser(user) });
}

export async function me(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: userId(req) },
    select: {
      id: true,
      name: true,
      email: true,
      telegram_chat_id: true,
      reminder_enabled: true,
      timezone: true,
      created_at: true,
      bot_username: true,
      bot_token: true,
    },
  });
  if (!user) throw new HttpError(404, 'User tidak ditemukan');
  return res.json(publicUser(user));
}

export async function updateProfile(req: AuthRequest, res: Response) {
  const { name } = updateProfileSchema.parse(req.body);
  const user = await prisma.user.update({
    where: { id: userId(req) },
    data: { name },
    select: {
      id: true,
      name: true,
      email: true,
      telegram_chat_id: true,
      reminder_enabled: true,
      timezone: true,
      created_at: true,
      bot_username: true,
      bot_token: true,
    },
  });
  return res.json(publicUser(user));
}

export async function updateSettings(req: AuthRequest, res: Response) {
  const data = settingsSchema.parse(req.body);
  const user = await prisma.user.update({
    where: { id: userId(req) },
    data,
    select: {
      id: true,
      name: true,
      email: true,
      telegram_chat_id: true,
      reminder_enabled: true,
      timezone: true,
      created_at: true,
      bot_username: true,
      bot_token: true,
    },
  });
  return res.json(publicUser(user));
}

export async function changePassword(req: AuthRequest, res: Response) {
  const { current_password, new_password } = changePasswordSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { id: userId(req) } });
  if (!user) throw new HttpError(404, 'User tidak ditemukan');

  const ok = await bcrypt.compare(current_password, user.password_hash);
  if (!ok) throw new HttpError(400, 'Password saat ini salah');
  if (current_password === new_password) {
    throw new HttpError(400, 'Password baru harus berbeda dari password lama');
  }

  const password_hash = await bcrypt.hash(new_password, BCRYPT_ROUNDS);
  await prisma.user.update({ where: { id: user.id }, data: { password_hash } });
  return res.json({ ok: true });
}

export async function deleteAccount(req: AuthRequest, res: Response) {
  const { password } = deleteAccountSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { id: userId(req) } });
  if (!user) throw new HttpError(404, 'User tidak ditemukan');

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw new HttpError(400, 'Password salah');

  await prisma.user.delete({ where: { id: user.id } });
  return res.status(204).send();
}
