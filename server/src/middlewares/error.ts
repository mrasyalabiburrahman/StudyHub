import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { HttpError } from '../lib/http.js';

export function notFoundHandler(req: Request, res: Response) {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ message: 'Endpoint tidak ditemukan' });
  }
  return res.status(404).send('Not found');
}

function zodDetails(error: ZodError) {
  return error.issues.map((issue) => ({
    path: issue.path.join('.') || '(root)',
    message: issue.message,
  }));
}

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err);

  if (err instanceof ZodError) {
    return res.status(422).json({
      message: 'Data yang dikirim tidak valid',
      errors: zodDetails(err),
    });
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({
      message: err.message,
      ...(err.code ? { code: err.code } : {}),
      ...(err.details ? { errors: err.details } : {}),
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const rawTarget = err.meta?.target;
      const target = Array.isArray(rawTarget)
        ? rawTarget.join(', ')
        : typeof rawTarget === 'string'
          ? rawTarget
          : 'data';
      return res.status(409).json({ message: `Data sudah digunakan (${target})` });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ message: 'Data tidak ditemukan' });
    }
    if (err.code === 'P2003') {
      return res.status(400).json({ message: 'Relasi data tidak valid' });
    }
    console.error('[api] prisma error:', err.code, err.message);
    return res.status(400).json({ message: 'Permintaan tidak dapat diproses' });
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ message: 'Body JSON tidak valid' });
  }

  console.error(`[api] ${req.method} ${req.originalUrl} gagal:`, err);
  return res.status(500).json({
    message: env.isProduction ? 'Terjadi kesalahan pada server' : 'Terjadi kesalahan pada server (lihat log)',
  });
}
