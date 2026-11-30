import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, auth, registerUser, resetDatabase, uniqueEmail } from './helpers.js';

describe('auth', () => {
  beforeEach(resetDatabase);

  it('register, login, dan me', async () => {
    const email = uniqueEmail('alice');
    const register = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email, password: 'password123' });

    expect(register.status).toBe(201);
    expect(register.body.token).toBeTruthy();
    expect(register.body.user).toMatchObject({ name: 'Alice', email });
    expect(register.body.user.password_hash).toBeUndefined();

    const me = await request(app).get('/api/auth/me').set(auth(register.body.token));
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ name: 'Alice', email, reminder_enabled: true });

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'password123' });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
  });

  it('menolak registrasi tidak valid dan email duplikat', async () => {
    const weak = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'bukan-email', password: 'pendek' });
    expect(weak.status).toBe(422);
    expect(weak.body.errors.length).toBeGreaterThan(0);

    const user = await registerUser();
    const duplicate = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Lain', email: user.credentials.email, password: 'password123' });
    expect(duplicate.status).toBe(409);
  });

  it('memperbarui profil dan preferensi reminder', async () => {
    const user = await registerUser();
    const profile = await request(app)
      .put('/api/auth/profile')
      .set(auth(user.token))
      .send({ name: 'Nama Baru' });
    expect(profile.status).toBe(200);
    expect(profile.body.name).toBe('Nama Baru');

    const settings = await request(app)
      .put('/api/auth/settings')
      .set(auth(user.token))
      .send({ reminder_enabled: false, timezone: 'Asia/Jayapura' });
    expect(settings.status).toBe(200);
    expect(settings.body).toMatchObject({ reminder_enabled: false, timezone: 'Asia/Jayapura' });

    const invalidTz = await request(app)
      .put('/api/auth/settings')
      .set(auth(user.token))
      .send({ reminder_enabled: true, timezone: 'Bukan/Timezone' });
    expect(invalidTz.status).toBe(422);
  });

  it('mengganti password dan menghapus akun', async () => {
    const user = await registerUser();
    const change = await request(app)
      .put('/api/auth/password')
      .set(auth(user.token))
      .send({ current_password: 'password123', new_password: 'password456' });
    expect(change.status).toBe(200);

    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: user.credentials.email, password: 'password123' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: user.credentials.email, password: 'password456' });
    expect(newLogin.status).toBe(200);

    const remove = await request(app)
      .delete('/api/auth/account')
      .set(auth(newLogin.body.token))
      .send({ password: 'password456' });
    expect(remove.status).toBe(204);

    const after = await request(app)
      .post('/api/auth/login')
      .send({ email: user.credentials.email, password: 'password456' });
    expect(after.status).toBe(401);
  });

  it('menolak akses tanpa token', async () => {
    const response = await request(app).get('/api/auth/me');
    expect(response.status).toBe(401);
  });
});
