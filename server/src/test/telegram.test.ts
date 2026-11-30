import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, auth, registerUser, resetDatabase } from './helpers.js';
import { prisma } from '../config/db.js';

describe('telegram linking', () => {
  beforeEach(resetDatabase);

  it('membuat link token yang kedaluwarsa dan bisa di-unlink', async () => {
    const user = await registerUser();

    const link = await request(app)
      .get('/api/telegram/link-token')
      .set(auth(user.token));
    expect(link.status).toBe(200);
    expect(link.body.link_token).toMatch(/^LINK_[A-F0-9]{24}$/);
    expect(link.body.url).toContain('t.me/');
    expect(new Date(link.body.expires_at).getTime()).toBeGreaterThan(Date.now());

    const status = await request(app)
      .get('/api/telegram/status')
      .set(auth(user.token));
    expect(status.status).toBe(200);
    expect(status.body.linked).toBe(false);
    expect(status.body.pending_token.link_token).toBe(link.body.link_token);

    const unlink = await request(app)
      .post('/api/telegram/unlink')
      .set(auth(user.token));
    expect(unlink.status).toBe(200);

    const after = await request(app)
      .get('/api/telegram/status')
      .set(auth(user.token));
    expect(after.body.pending_token).toBeNull();
  });

  it('menghapus token pending yang sudah kedaluwarsa saat status dicek', async () => {
    const user = await registerUser();
    await prisma.user.update({
      where: { id: user.user.id },
      data: {
        link_token: 'LINK_EXPIRED000000000000000',
        link_token_expires_at: new Date(Date.now() - 1000),
      },
    });

    const status = await request(app)
      .get('/api/telegram/status')
      .set(auth(user.token));
    expect(status.status).toBe(200);
    expect(status.body.pending_token).toBeNull();

    const dbUser = await prisma.user.findUnique({ where: { id: user.user.id } });
    expect(dbUser?.link_token).toBeNull();
  });

  it('menolak format token bot yang tidak valid', async () => {
    const user = await registerUser();
    const response = await request(app)
      .post('/api/telegram/bot')
      .set(auth(user.token))
      .send({ bot_token: 'bukan-token' });
    expect(response.status).toBe(422);
  });
});
