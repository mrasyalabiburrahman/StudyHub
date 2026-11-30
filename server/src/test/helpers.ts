import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../app.js';
import { prisma } from '../config/db.js';

export const app: Express = createApp();

export function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

let counter = 0;
export function uniqueEmail(prefix = 'user') {
  counter += 1;
  return `${prefix}${Date.now()}-${counter}@studyhub.test`;
}

export async function registerUser(overrides: Partial<{ name: string; email: string; password: string }> = {}) {
  const payload = {
    name: overrides.name ?? 'Test User',
    email: overrides.email ?? uniqueEmail(),
    password: overrides.password ?? 'password123',
  };
  const response = await request(app).post('/api/auth/register').send(payload);
  if (response.status !== 201) {
    throw new Error(`register failed: ${response.status} ${JSON.stringify(response.body)}`);
  }
  return {
    ...response.body,
    credentials: payload,
  } as {
    token: string;
    user: { id: number; name: string; email: string };
    credentials: typeof payload;
  };
}

export async function resetDatabase() {
  await prisma.task.deleteMany();
  await prisma.course.deleteMany();
  await prisma.calendarSync.deleteMany();
  await prisma.user.deleteMany();
}
