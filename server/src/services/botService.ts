// Telegram Bot multi-akun — 1 bot global (fallback) + N bot milik user.
// Alur: Web GET /api/telegram/link-token -> t.me/<bot-efektif>?start=LINK_xxx
//       -> user klik /start di bot tersebut -> bot simpan telegram_chat_id
// Jika user mengisi bot_token sendiri → linking + reminder lewat bot itu.
// Jika belum isi → fallback ke bot global (BOT_TOKEN / BOT_USERNAME).
import { Telegraf } from 'telegraf';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { escapeHtml } from '../lib/html.js';

export interface BotConfig {
  bot_token?: string | null;
  bot_username?: string | null;
}

export interface BotUserRecord extends BotConfig {
  id: number;
}

let globalBot: Telegraf | null = null;
const userBots = new Map<number, Telegraf>();
const userBotUsernames = new Map<number, string>();
const userBotTokens = new Map<number, string>();
let signalHandlersAttached = false;

function stripAt(name: string): string {
  return name.trim().replace(/^@/, '');
}

function norm(name: string): string {
  return stripAt(name).toLowerCase();
}

export function getEffectiveBotUsername(user?: BotConfig | null): string {
  const custom = user?.bot_username?.trim();
  if (custom) return stripAt(custom);
  return stripAt(env.botUsername);
}

export function hasCustomBot(user?: BotConfig | null): boolean {
  return !!user?.bot_token;
}

export function buildDeepLink(linkToken: string, botUsername?: string): string {
  const uname = botUsername ? stripAt(botUsername) : stripAt(env.botUsername);
  return `https://t.me/${uname}?start=${encodeURIComponent(linkToken)}`;
}

/** Kompatibilitas lama: kembalikan bot global. */
export function getBot(): Telegraf | null {
  return globalBot;
}

export function getUserBotFromCache(userId: number): Telegraf | null {
  return userBots.get(userId) ?? null;
}

function attachSignalHandlers() {
  if (signalHandlersAttached) return;
  signalHandlersAttached = true;
  const stop = () => {
    try {
      globalBot?.stop('SIGTERM');
    } catch {
      /* abaikan */
    }
    globalBot = null;
    for (const b of userBots.values()) {
      try {
        b.stop('SIGTERM');
      } catch {
        /* abaikan */
      }
    }
    userBots.clear();
    userBotUsernames.clear();
    userBotTokens.clear();
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

function attachHandlers(
  bot: Telegraf,
  opts: { ownerUserId?: number; botUsername: string; isGlobal: boolean },
) {
  bot.start(async (ctx) => {
    // Telegraf v4: payload deep-link ada di ctx.payload
    const payload = (ctx as unknown as { payload?: string }).payload ?? '';
    const chatId = String(ctx.chat.id);

    if (!payload) {
      await ctx.reply(
        'Halo! 👋\nUntuk menghubungkan akun, buka StudyHub → Settings → "Hubungkan Telegram" untuk dapat link khusus.',
      );
      return;
    }

    const user = await prisma.user.findUnique({ where: { link_token: payload } });
    if (!user) {
      await ctx.reply(
        '❌ Token tidak valid / sudah dipakai. Buat token baru di Settings StudyHub lalu klik link-nya lagi.',
      );
      return;
    }

    const expired =
      !user.link_token_expires_at || user.link_token_expires_at.getTime() < Date.now();
    if (expired) {
      await prisma.user.update({
        where: { id: user.id },
        data: { link_token: null, link_token_expires_at: null },
      });
      await ctx.reply(
        '❌ Link sudah kedaluwarsa. Buat link baru di Settings StudyHub (berlaku 15 menit).',
      );
      return;
    }

    if (opts.isGlobal) {
      // Bot global tidak melayani akun yang sudah punya bot sendiri.
      if (user.bot_token) {
        const custom = stripAt(user.bot_username ?? opts.botUsername);
        await ctx.reply(
          `⚠️ Akun ini memakai bot sendiri (@${custom}).\nBuka link dari Settings StudyHub kamu (t.me/${custom}) lalu klik /start di sana, bukan di bot ini.`,
        );
        return;
      }
    } else if (opts.ownerUserId !== undefined && user.id !== opts.ownerUserId) {
      await ctx.reply('❌ Link ini milik akun StudyHub lain. Buat link dari akun kamu sendiri di Settings.');
      return;
    }

    const chatOwner = await prisma.user.findUnique({
      where: { telegram_chat_id: chatId },
      select: { id: true },
    });
    if (chatOwner && chatOwner.id !== user.id) {
      await ctx.reply(
        '❌ Chat Telegram ini sudah terhubung ke akun StudyHub lain. Lepaskan dulu dengan /unlink.',
      );
      return;
    }

    try {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          telegram_chat_id: chatId,
          link_token: null,
          link_token_expires_at: null,
        },
      });
    } catch (error) {
      // Race condition: chat/token bisa saja baru dipakai request lain.
      console.error('[bot] gagal menyimpan tautan Telegram:', error);
      await ctx.reply(
        '❌ Gagal menghubungkan akun. Chat ini mungkin baru saja terhubung ke akun lain. Coba /unlink lalu buat link baru.',
      );
      return;
    }
    console.log(`[bot:${opts.botUsername}] linked user ${user.email} <-> chat ${chatId}`);
    await ctx.reply(
      `Akun StudyHub <b>${escapeHtml(user.name)}</b> berhasil terhubung! 🎉\nKamu akan menerima pengingat deadline di sini.`,
      { parse_mode: 'HTML' } as never,
    );
  });

  bot.command('unlink', async (ctx) => {
    const chatId = String(ctx.chat.id);
    const user = await prisma.user.findFirst({ where: { telegram_chat_id: chatId } });
    if (!user) {
      await ctx.reply('Akun Telegram ini belum terhubung ke StudyHub.');
      return;
    }
    if (!opts.isGlobal && opts.ownerUserId !== undefined && user.id !== opts.ownerUserId) {
      await ctx.reply('Chat ini terhubung ke akun StudyHub lain, bukan ke bot ini.');
      return;
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { telegram_chat_id: null, link_token: null, link_token_expires_at: null },
    });
    await ctx.reply('🔌 Akun StudyHub dilepas dari Telegram ini. Kirim /start dengan link baru untuk menghubungkan lagi.');
  });

  bot.command('help', async (ctx) => {
    await ctx.reply('StudyHub Bot 📚\n/start <token> — hubungkan akun\n/unlink — lepas akun\n/help — bantuan');
  });
}

function launchBot(bot: Telegraf, label: string, onFail?: () => void) {
  bot.launch().then(
    () => console.log(`[bot:${label}] polling jalan`),
    (e) => {
      console.error(`[bot:${label}] launch gagal:`, e);
      onFail?.();
    },
  );
}

function startGlobalBot(): Telegraf | null {
  if (!env.botToken) {
    console.log('[bot] BOT_TOKEN kosong → mock mode (link-token & cron dry-run tetap jalan)');
    return null;
  }
  if (globalBot) return globalBot;
  const username = stripAt(env.botUsername);
  globalBot = new Telegraf(env.botToken);
  attachHandlers(globalBot, { botUsername: username, isGlobal: true });
  attachSignalHandlers();
  launchBot(globalBot, username);
  return globalBot;
}

/** Kompatibilitas lama — panggil initBots() untuk multi-bot. */
export function initBot(): Telegraf | null {
  return startGlobalBot();
}

async function createUserBot(userId: number, token: string, username: string): Promise<Telegraf> {
  const bot = new Telegraf(token);
  attachHandlers(bot, { ownerUserId: userId, botUsername: username, isGlobal: false });
  attachSignalHandlers();
  launchBot(bot, `${username} (user ${userId})`, () => {
    if (userBots.get(userId) === bot) {
      userBots.delete(userId);
      userBotUsernames.delete(userId);
      userBotTokens.delete(userId);
    }
  });
  userBots.set(userId, bot);
  userBotUsernames.set(userId, norm(username));
  userBotTokens.set(userId, token);
  return bot;
}

/** Pastikan instance bot user berjalan (lazy-load + cache). Return null jika user tak punya bot. */
export async function ensureUserBot(userId: number): Promise<Telegraf | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, bot_token: true, bot_username: true },
  });
  if (!user?.bot_token) {
    await stopUserBot(userId);
    return null;
  }
  const cached = userBots.get(userId);
  if (cached && userBotTokens.get(userId) === user.bot_token) return cached;
  if (cached) await stopUserBot(userId);
  const username = stripAt(user.bot_username ?? `user-${userId}`);
  try {
    return await createUserBot(userId, user.bot_token, username);
  } catch (e) {
    console.error(`[bot:user-${userId}] gagal start:`, e);
    return null;
  }
}

/** Varian tanpa query DB — pakai record user yang sudah di-include (dipakai cron). */
export async function ensureUserBotByRecord(user: BotUserRecord): Promise<Telegraf | null> {
  if (!user.bot_token) return null;
  const cached = userBots.get(user.id);
  if (cached && userBotTokens.get(user.id) === user.bot_token) {
    return cached;
  }
  if (cached) {
    // Token berubah di DB → matikan instance lama sebelum membuat yang baru.
    await stopUserBot(user.id);
  }
  const username = stripAt(user.bot_username ?? `user-${user.id}`);
  try {
    return await createUserBot(user.id, user.bot_token, username);
  } catch (e) {
    console.error(`[bot:user-${user.id}] gagal start:`, e);
    return null;
  }
}

export async function stopUserBot(userId: number): Promise<void> {
  const b = userBots.get(userId);
  if (!b) return;
  try {
    b.stop('SIGTERM');
  } catch {
    /* abaikan */
  }
  userBots.delete(userId);
  userBotUsernames.delete(userId);
  userBotTokens.delete(userId);
}

/** Paksa rebuild instance user dari token terbaru di DB (dipanggil setelah save/delete token). */
export async function reloadUserBot(userId: number): Promise<Telegraf | null> {
  await stopUserBot(userId);
  return ensureUserBot(userId);
}

/** Validasi token via getMe tanpa polling. Return username resmi atau throw. */
export async function validateBotToken(token: string): Promise<{ username: string }> {
  const clean = token.trim();
  if (!clean) throw new Error('Token kosong');
  const tmp = new Telegraf(clean);
  const me = await tmp.telegram.getMe();
  const username = (me as { username?: string }).username;
  if (!username) throw new Error('Token valid tapi bot tidak punya username. Set username via @BotFather dulu.');
  return { username };
}

// Kirim via bot global (perilaku lama). Jika `user` disertakan dan punya bot
// sendiri → kirim via bot user tersebut (tanpa fallback global).
export async function sendTelegramMessage(
  chatId: string,
  html: string,
  user?: BotUserRecord | number | null,
): Promise<boolean> {
  let b: Telegraf | null = null;
  let label = stripAt(env.botUsername);

  if (typeof user === 'number') {
    const ub = await ensureUserBot(user);
    if (ub) {
      b = ub;
      label = userBotUsernames.get(user) ?? `user-${user}`;
    } else {
      // User ID diberikan tapi tak punya bot → fallback global.
      b = getBot();
    }
  } else if (user?.bot_token) {
    const ub = await ensureUserBotByRecord(user);
    if (ub) {
      b = ub;
      label = userBotUsernames.get(user.id) ?? stripAt(user.bot_username ?? `user-${user.id}`);
    } else {
      console.error(`[bot:user-${user.id}] instance tidak jalan → pesan TIDAK dikirim (tidak fallback ke global)`);
      return false;
    }
  } else {
    b = getBot();
  }

  if (!b) {
    console.log(`[bot:mock] -> chat ${chatId}:\n${html}`);
    return false;
  }
  try {
    await b.telegram.sendMessage(chatId, html, { parse_mode: 'HTML' });
    return true;
  } catch (e) {
    console.error(`[bot:${label}] sendMessage gagal:`, e);
    return false;
  }
}

/** Helper eksplisit per-user (dipakai cron + endpoint test). */
export async function sendTelegramMessageToUser(
  user: BotUserRecord,
  chatId: string,
  html: string,
): Promise<boolean> {
  if (user.bot_token) return sendTelegramMessage(chatId, html, user);
  return sendTelegramMessage(chatId, html, null);
}

/** Start bot global + semua bot user yang tersimpan di DB. */
export async function initBots(): Promise<{ global: Telegraf | null; users: number }> {
  const g = startGlobalBot();
  let count = 0;
  try {
    const owners = await prisma.user.findMany({
      where: { bot_token: { not: null } },
      select: { id: true, bot_token: true, bot_username: true },
    });
    for (const u of owners) {
      if (!u.bot_token) continue;
      const bot = await ensureUserBotByRecord(u);
      if (bot) count++;
    }
  } catch (e) {
    console.error('[bot] load user bots gagal:', e);
  }
  console.log(`[bot] init selesai → global: ${g ? 'on' : 'off'}, user bots: ${count}`);
  return { global: g, users: count };
}
