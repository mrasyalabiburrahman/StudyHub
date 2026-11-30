import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, auth, registerUser, resetDatabase } from './helpers.js';

async function createCourse(token: string, name = 'Pemrograman Web') {
  const response = await request(app)
    .post('/api/courses')
    .set(auth(token))
    .send({
      course_name: name,
      lecturer_name: 'Dosen',
      day_of_week: 'Senin',
      start_time: '08:00',
      end_time: '10:00',
      color_code: '#6366F1',
    });
  expect(response.status).toBe(201);
  return response.body;
}

async function createTask(token: string, courseId?: number) {
  const response = await request(app)
    .post('/api/tasks')
    .set(auth(token))
    .send({
      title: 'Tugas penting',
      description: 'Deskripsi',
      due_date: new Date(Date.now() + 86_400_000).toISOString(),
      priority: 'high',
      ...(courseId ? { course_id: courseId } : {}),
    });
  expect(response.status).toBe(201);
  return response.body;
}

describe('ownership dan integritas data', () => {
  beforeEach(resetDatabase);

  it('tidak membocorkan course/task antar user', async () => {
    const alice = await registerUser({ name: 'Alice' });
    const bob = await registerUser({ name: 'Bob' });
    const course = await createCourse(alice.token);
    const task = await createTask(alice.token, course.id);

    const bobCourses = await request(app).get('/api/courses').set(auth(bob.token));
    expect(bobCourses.status).toBe(200);
    expect(bobCourses.body).toEqual([]);

    const bobTasks = await request(app).get('/api/tasks').set(auth(bob.token));
    expect(bobTasks.status).toBe(200);
    expect(bobTasks.body).toEqual([]);

    const updateCourse = await request(app)
      .put(`/api/courses/${course.id}`)
      .set(auth(bob.token))
      .send({ course_name: 'Dibajak' });
    expect(updateCourse.status).toBe(404);

    const updateTask = await request(app)
      .put(`/api/tasks/${task.id}`)
      .set(auth(bob.token))
      .send({ title: 'Dibajak' });
    expect(updateTask.status).toBe(404);

    const deleteTask = await request(app)
      .delete(`/api/tasks/${task.id}`)
      .set(auth(bob.token));
    expect(deleteTask.status).toBe(404);
  });

  it('menolak task yang memakai course milik user lain', async () => {
    const alice = await registerUser({ name: 'Alice' });
    const bob = await registerUser({ name: 'Bob' });
    const course = await createCourse(alice.token);

    const create = await request(app)
      .post('/api/tasks')
      .set(auth(bob.token))
      .send({
        title: 'Tugas Bob',
        due_date: new Date().toISOString(),
        course_id: course.id,
      });
    expect(create.status).toBe(400);

    const bobCourse = await createCourse(bob.token, 'Course Bob');
    const task = await createTask(bob.token, bobCourse.id);
    const update = await request(app)
      .put(`/api/tasks/${task.id}`)
      .set(auth(bob.token))
      .send({ course_id: course.id });
    expect(update.status).toBe(400);
  });

  it('menolak field mass assignment pada update', async () => {
    const alice = await registerUser({ name: 'Alice' });
    const bob = await registerUser({ name: 'Bob' });
    const course = await createCourse(alice.token);
    const task = await createTask(alice.token, course.id);

    const courseHijack = await request(app)
      .put(`/api/courses/${course.id}`)
      .set(auth(alice.token))
      .send({ course_name: 'Legal', user_id: bob.user.id });
    expect(courseHijack.status).toBe(422);

    const taskHijack = await request(app)
      .put(`/api/tasks/${task.id}`)
      .set(auth(alice.token))
      .send({ title: 'Legal', user: { connect: { id: bob.user.id } } });
    expect(taskHijack.status).toBe(422);

    const stillOwned = await request(app).get('/api/tasks').set(auth(alice.token));
    expect(stillOwned.body).toHaveLength(1);
    expect(stillOwned.body[0].title).toBe('Tugas penting');
  });

  it('memfilter, mencari, dan mengurutkan tugas', async () => {
    const user = await registerUser();
    const course = await createCourse(user.token);
    await createTask(user.token, course.id);

    const second = await request(app)
      .post('/api/tasks')
      .set(auth(user.token))
      .send({
        title: 'Belajar matematika',
        due_date: new Date(Date.now() + 172_800_000).toISOString(),
        priority: 'low',
      });
    expect(second.status).toBe(201);

    const search = await request(app)
      .get('/api/tasks?search=matematika')
      .set(auth(user.token));
    expect(search.status).toBe(200);
    expect(search.body).toHaveLength(1);
    expect(search.body[0].title).toBe('Belajar matematika');

    const priority = await request(app)
      .get('/api/tasks?priority=high')
      .set(auth(user.token));
    expect(priority.body).toHaveLength(1);

    const sorted = await request(app)
      .get('/api/tasks?sort=due_desc')
      .set(auth(user.token));
    expect(sorted.body[0].title).toBe('Belajar matematika');
  });

  it('complete dan reopen mereset status pengingat', async () => {
    const user = await registerUser();
    const task = await createTask(user.token);

    const complete = await request(app)
      .patch(`/api/tasks/${task.id}/complete`)
      .set(auth(user.token));
    expect(complete.status).toBe(200);
    expect(complete.body.is_completed).toBe(true);

    const reopen = await request(app)
      .patch(`/api/tasks/${task.id}/reopen`)
      .set(auth(user.token));
    expect(reopen.status).toBe(200);
    expect(reopen.body.is_completed).toBe(false);
    expect(reopen.body.reminder_stage).toBe(0);
  });
});
