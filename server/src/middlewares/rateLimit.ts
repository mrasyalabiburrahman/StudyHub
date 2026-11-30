import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const skip = () => env.nodeEnv === 'test';

const json = (message: string) => ({ message });

export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: json('Terlalu banyak permintaan. Coba lagi sebentar lagi.'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: json('Terlalu banyak percobaan login. Coba lagi dalam 15 menit.'),
});

export const sensitiveLimiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: json('Terlalu banyak permintaan. Coba lagi beberapa menit lagi.'),
});
