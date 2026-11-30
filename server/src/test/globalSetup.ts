import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const testDb = path.resolve(process.cwd(), 'data/test.db');

export default function setup() {
  fs.mkdirSync(path.dirname(testDb), { recursive: true });
  fs.rmSync(testDb, { force: true });
  fs.rmSync(`${testDb}-journal`, { force: true });
  execSync('npx prisma db push --skip-generate --accept-data-loss', {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: `file:${testDb.replace(/\\/g, '/')}`,
    },
    stdio: 'inherit',
  });

  return () => {
    fs.rmSync(testDb, { force: true });
    fs.rmSync(`${testDb}-journal`, { force: true });
  };
}
