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

function newLinkToken(): string {
  return `LINK_${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
}

function stripAt(name: string): string {
  return name.trim().replace(/^@/, '');
}

// GET /api/telegram/link-token — buat token sekali pakai + deep link via bot efektif
export async function getLinkToken(req: AuthRequest, res: Response) {
  const link_token = newLinkToken();
  const user = await prisma.user.update({
    where: { id: req.userId! },
    data: { link_token },
    select: { bot_token: true, bot_username: true },
  });
  const bot_username = getEffectiveBotUsername(user);
  res.json({ link_token, url: buildDeepLink(link_token, bot_username), bot_username });
}

// GET /api/telegram/status — cek status linking + bot efektif
export async function getStatus(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.userId! },
    select: { telegram_chat_id: true, link_token: true, bot_token: true, bot_username: true },
  });
  if (!user) return res.status(404).json({ message: 'User tidak ditemukan' });
  const custom = hasCustomBot(user);
  const effective = getEffectiveBotUsername(user);
  res.json({
    linked: !!user.telegram_chat_id,
    telegram_chat_id: user.telegram_chat_id,
    // Bot yang dipakai akun ini (custom atau fallback global)
    bot_username: effective,
    bot_configured: custom || !!env.botToken,
    // Info bot custom (token TIDAK dikembalikan ke frontend)
    has_custom_bot: custom,
    custom_bot_username: user.bot_username ?? null,
    using_fallback: !custom,
    pending_token: user.link_token
      ? { link_token: user.link_token, url: buildDeepLink(user.link_token, effective) }
      : null,
  });
}

// POST /api/telegram/unlink — lepas telegram_chat_id (config bot dipertahankan)
export async function unlink(req: AuthRequest, res: Response) {
  await prisma.user.update({
    where: { id: req.userId! },
    data: { telegram_chat_id: null, link_token: null },
  });
  res.json({ ok: true });
}

// POST /api/telegram/bot — pasang bot sendiri { bot_token, bot_username? }
export async function saveBot(req: AuthRequest, res: Response) {
  const rawToken = String(req.body?.bot_token ?? '').trim();
  const rawUsername = String(req.body?.bot_username ?? '').trim();
  if (!rawToken) return res.status(400).json({ message: 'bot_token wajib diisi (dari @BotFather)' });

  let official: string;
  try {
    ({ username: official } = await validateBotToken(rawToken));
  } catch (e) {
    console.error('[telegram] validasi token gagal:', e);
    return res.status(400).json({ message: 'Token tidak valid / bot tidak terjangkau. Cek token dari @BotFather.' });
  }

  if (rawUsername && stripAt(rawUsername).toLowerCase() !== official.toLowerCase()) {
    return res.status(400).json({
      message: `Username tidak cocok dengan token (token milik @${official}). Kosongkan username agar terisi otomatis.`,
      bot_username: official,
    });
  }

  const userId = req.userId!;
  await stopUserBot(userId);
  await prisma.user.update({
    where: { id: userId },
    data: { bot_token: rawToken, bot_username: official, bot_added_at: new Date(), link_token: null },
  });
  // Start polling instance baru (launch async; kegagalan dicatat di log)
  await reloadUserBot(userId);

  res.json({ ok: true, bot_username: official });
}

// DELETE /api/telegram/bot — hapus bot sendiri → kembali ke fallback global
export async function removeBot(req: AuthRequest, res: Response) {
  const userId = req.userId!;
  await stopUserBot(userId);
  await prisma.user.update({
    where: { id: userId },
    data: { bot_token: null, bot_username: null, bot_added_at: null, link_token: null },
  });
  res.json({ ok: true, bot_username: stripAt(env.botUsername) });
}

// POST /api/telegram/bot/test — kirim pesan tes via bot efektif akun ini
export async function testBot(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.userId! },
    select: { id: true, bot_token: true, bot_username: true, telegram_chat_id: true },
  });
  if (!user) return res.status(404).json({ message: 'User tidak ditemukan' });
  if (!user.telegram_chat_id) {
    return res.status(400).json({ message: 'Hubungkan Telegram dulu (Buat Link → /start), baru tes kirim.' });
  }
  const via = getEffectiveBotUsername(user);
  const ok = await sendTelegramMessageToUser(
    user,
    user.telegram_chat_id,
    `✅ <b>Bot @${via} terhubung!</b>\nPengingat deadline StudyHub akan masuk lewat bot ini.`,
  );
  if (!ok) return res.status(502).json({ message: 'Gagal mengirim via bot ini. Cek token / blokir bot / coba lagi.' });
  res.json({ ok: true, via });
}
