import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, auth, registerUser, resetDatabase } from './helpers.js';

describe('kalender iCal', () => {
  beforeEach(resetDatabase);

  it('membuat, membaca publik, dan mencabut token kalender', async () => {
    const user = await registerUser();
    await request(app)
      .post('/api/courses')
      .set(auth(user.token))
      .send({
        course_name: 'Basis Data',
        day_of_week: 'Jumat',
        start_time: '08:00',
        end_time: '10:00',
      });
    await request(app)
      .post('/api/tasks')
      .set(auth(user.token))
      .send({
        title: 'Tugas kalender',
        due_date: new Date(Date.now() + 86_400_000).toISOString(),
      });

    const statusBefore = await request(app)
      .get('/api/calendar/status')
      .set(auth(user.token));
    expect(statusBefore.status).toBe(200);
    expect(statusBefore.body.enabled).toBe(false);

    const create = await request(app)
      .post('/api/calendar/token')
      .set(auth(user.token));
    expect(create.status).toBe(200);
    expect(create.body.token).toMatch(/^[a-f0-9]{48}$/);
    expect(create.body.url).toContain('/api/calendar/');

    const publicUrl = new URL(create.body.url);
    const ics = await request(app).get(publicUrl.pathname);
    expect(ics.status).toBe(200);
    expect(ics.headers['content-type']).toContain('text/calendar');
    expect(ics.text).toContain('BEGIN:VCALENDAR');
    expect(ics.text).toContain('Tugas kalender');
    expect(ics.text).toContain('Basis Data');

    const statusAfter = await request(app)
      .get('/api/calendar/status')
      .set(auth(user.token));
    expect(statusAfter.body.enabled).toBe(true);

    const revoke = await request(app)
      .delete('/api/calendar/token')
      .set(auth(user.token));
    expect(revoke.status).toBe(200);

    const afterRevoke = await request(app).get(publicUrl.pathname);
    expect(afterRevoke.status).toBe(404);
  });

  it('menolak token tidak valid dengan 404', async () => {
    const response = await request(app).get('/api/calendar/token-palsu.ics');
    expect(response.status).toBe(404);
  });
});
