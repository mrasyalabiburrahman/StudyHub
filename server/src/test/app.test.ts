import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from './helpers.js';

describe('infrastruktur API', () => {
  it('health check melaporkan database aktif', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ ok: true, service: 'studyhub', db: 'up' });
    expect(typeof response.body.uptime).toBe('number');
  });

  it('endpoint API yang tidak ada mengembalikan JSON 404', async () => {
    const response = await request(app).get('/api/tidak-ada');
    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Endpoint tidak ditemukan');
  });

  it('body JSON rusak menghasilkan 400 yang jelas', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(response.status).toBe(400);
    expect(response.body.message).toContain('Body JSON');
  });
});
