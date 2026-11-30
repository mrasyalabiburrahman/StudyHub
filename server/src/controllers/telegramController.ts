import type { Response } from 'express';
import crypto from 'crypto';
import { prisma } from '../config/db.js';
import type { AuthRequest } from '../middlewares/auth.js';
import {
  buildDeepLink,
  getEffectiveBotUsername,
  hasCustomBot,
  reloadUserBot,
  sendTelegramMessageToUser,
  stopUserBot,
  validateBotToken,
} from '../services/botService.js';
import { env } from '../config/env.js';
import { HttpError } from '../lib/http.js';
import { escapeHtml } from '../lib/html.js';
import { saveBotSchema } from '../validation/schemas.js';

const LINK_TOKEN_TTL_MS = 15 * 60 * 1000;

function newLinkToken(): string {
  return `LINK_${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
}

function stripAt(name: string): string {
  return name.trim().replace(/^@/, '');
}

// GET /api/telegram/link-token — buat token sekali pakai + deep link via bot efektif
export async function getLinkToken(req: AuthRequest, res: Response) {
  const link_token = newLinkToken();
  const expires_at = new Date(Date.now() + LINK_TOKEN_TTL_MS);
  const user = await prisma.user.update({
    where: { id: req.userId! },
    data: { link_token, link_token_expires_at: expires_at },
    select: { bot_token: true, bot_username: true },
  });
  const bot_username = getEffectiveBotUsername(user);
  res.json({
    link_token,
    url: buildDeepLink(link_token, bot_username),
    bot_username,
    expires_at: expires_at.toISOString(),
  });
}

// GET /api/telegram/status — cek status linking + bot efektif
export async function getStatus(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.userId! },
    select: {
      telegram_chat_id: true,
      link_token: true,
      link_token_expires_at: true,
      bot_token: true,
      bot_username: true,
    },
  });
  if (!user) throw new HttpError(404, 'User tidak ditemukan');

  const expired =
    !!user.link_token &&
    (!user.link_token_expires_at || user.link_token_expires_at.getTime() < Date.now());
  if (expired) {
    await prisma.user.update({
      where: { id: req.userId! },
      data: { link_token: null, link_token_expires_at: null },
    });
    user.link_token = null;
    user.link_token_expires_at = null;
  }

  const custom = hasCustomBot(user);
  const effective = getEffectiveBotUsername(user);
  res.json({
    linked: !!user.telegram_chat_id,
    telegram_chat_id: user.telegram_chat_id,
    bot_username: effective,
    bot_configured: custom || !!env.botToken,
    has_custom_bot: custom,
    custom_bot_username: user.bot_username ?? null,
    using_fallback: !custom,
    pending_token: user.link_token
      ? {
          link_token: user.link_token,
          url: buildDeepLink(user.link_token, effective),
          expires_at: user.link_token_expires_at?.toISOString() ?? null,
        }
      : null,
  });
}

// POST /api/telegram/unlink — lepas telegram_chat_id (config bot dipertahankan)
export async function unlink(req: AuthRequest, res: Response) {
  await prisma.user.update({
    where: { id: req.userId! },
    data: {
      telegram_chat_id: null,
      link_token: null,
      link_token_expires_at: null,
    },
  });
  res.json({ ok: true });
}

// POST /api/telegram/bot — pasang bot sendiri { bot_token, bot_username? }
export async function saveBot(req: AuthRequest, res: Response) {
  const { bot_token, bot_username: rawUsername } = saveBotSchema.parse(req.body);
  const userId = req.userId!;

  const usedByOther = await prisma.user.findFirst({
    where: { bot_token, NOT: { id: userId } },
    select: { id: true },
  });
  if (usedByOther) {
    throw new HttpError(409, 'Token bot ini sudah dipakai akun StudyHub lain');
  }

  let official: string;
  try {
    ({ username: official } = await validateBotToken(bot_token));
  } catch (error) {
    console.error('[telegram] validasi token gagal:', error);
    throw new HttpError(
      400,
      'Token tidak valid / bot tidak terjangkau. Cek token dari @BotFather.',
    );
  }

  if (rawUsername && stripAt(rawUsername).toLowerCase() !== official.toLowerCase()) {
    throw new HttpError(
      400,
      `Username tidak cocok dengan token (token milik @${official}). Kosongkan username agar terisi otomatis.`,
    );
  }

  await stopUserBot(userId);
  await prisma.user.update({
    where: { id: userId },
    data: {
      bot_token,
      bot_username: official,
      bot_added_at: new Date(),
      // Chat lama terikat ke bot lama. Paksa relink agar pengingat tidak dikirim
      // lewat bot yang salah.
      telegram_chat_id: null,
      link_token: null,
      link_token_expires_at: null,
    },
  });
  await reloadUserBot(userId);

  res.json({ ok: true, bot_username: official, needs_relink: true });
}

// DELETE /api/telegram/bot — hapus bot sendiri → kembali ke fallback global
export async function removeBot(req: AuthRequest, res: Response) {
  const userId = req.userId!;
  await stopUserBot(userId);
  await prisma.user.update({
    where: { id: userId },
    data: {
      bot_token: null,
      bot_username: null,
      bot_added_at: null,
      // Chat terhubung ke bot lama; lepas agar user melakukan linking ulang
      // melalui bot global.
      telegram_chat_id: null,
      link_token: null,
      link_token_expires_at: null,
    },
  });
  res.json({ ok: true, bot_username: stripAt(env.botUsername), needs_relink: true });
}

// POST /api/telegram/bot/test — kirim pesan tes via bot efektif akun ini
export async function testBot(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.userId! },
    select: { id: true, bot_token: true, bot_username: true, telegram_chat_id: true },
  });
  if (!user) throw new HttpError(404, 'User tidak ditemukan');
  if (!user.telegram_chat_id) {
    throw new HttpError(400, 'Hubungkan Telegram dulu (Buat Link → /start), baru tes kirim.');
  }
  const via = getEffectiveBotUsername(user);
  const ok = await sendTelegramMessageToUser(
    user,
    user.telegram_chat_id,
    `✅ <b>Bot @${escapeHtml(via)} terhubung!</b>\nPengingat deadline StudyHub akan masuk lewat bot ini.`,
  );
  if (!ok) {
    throw new HttpError(502, 'Gagal mengirim via bot ini. Cek token / blokir bot / coba lagi.');
  }
  res.json({ ok: true, via });
}
