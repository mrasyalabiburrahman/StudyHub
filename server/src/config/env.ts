import dotenv from 'dotenv';
import path from 'node:path';

// Direktori server/ — valid untuk tsx (src/) maupun hasil build (dist/).
export const serverDir = path.resolve(__dirname, '../..');

// Muat .env dari cwd (mis. root project / platform hosting) lalu lengkapi
// dari server/.env. Variabel yang sudah ada tidak ditimpa.
dotenv.config();
dotenv.config({ path: path.join(serverDir, '.env') });

function required(key: string, fallback?: string): string {
  const v = process.env[key] ?? fallback;
  if (!v) throw new Error(`Missing env ${key}`);
  return v;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';
const jwtSecret = required('JWT_SECRET');
if (nodeEnv === 'production' && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET minimal 32 karakter di production');
}

// Produksi yang menyajikan frontend dari origin yang sama tidak butuh CORS.
// Isi CORS_ORIGIN (dipisah koma) hanya jika frontend di-host terpisah.
const defaultCorsOrigin = nodeEnv === 'production' ? '' : 'http://localhost:5173';
const corsOrigins = (process.env.CORS_ORIGIN ?? defaultCorsOrigin)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number(process.env.PORT ?? 4000),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  corsOrigins,
  botToken: process.env.BOT_TOKEN ?? '',
  botUsername: process.env.BOT_USERNAME ?? 'StudyHubBot',
  cronSecret: process.env.CRON_SECRET ?? '',
  defaultTimeZone: process.env.DEFAULT_TIMEZONE ?? 'Asia/Jakarta',
};
