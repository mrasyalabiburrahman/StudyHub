import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/db.js';

async function main() {
  const email = 'demo@studyhub.test';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log('[seed] demo user exists:', email);
    return;
  }

  const password_hash = await bcrypt.hash('demo1234', 12);
  const user = await prisma.user.create({ data: { name: 'Demo', email, password_hash } });
  const web = await prisma.course.create({
    data: {
      user_id: user.id,
      course_name: 'Pemrograman Web 1',
      lecturer_name: 'Dosen',
      day_of_week: 'Senin',
      start_time: '08:00',
      end_time: '10:00',
      color_code: '#6366F1',
    },
  });
  await prisma.course.create({
    data: {
      user_id: user.id,
      course_name: 'Basis Data',
      lecturer_name: 'Dosen',
      day_of_week: 'Jumat',
      start_time: '08:40',
      end_time: '11:10',
      color_code: '#0EA5E9',
    },
  });

  const now = Date.now();
  await prisma.task.createMany({
    data: [
      {
        user_id: user.id,
        course_id: web.id,
        title: 'Menyelesaikan latihan React',
        description: 'Latihan komponen, state, dan React Query.',
        due_date: new Date(now + 2 * 24 * 3600 * 1000),
        priority: 'high',
      },
      {
        user_id: user.id,
        course_id: web.id,
        title: 'Review materi Tailwind CSS',
        description: 'Pelajari utility class dan responsive design.',
        due_date: new Date(now + 5 * 24 * 3600 * 1000),
        priority: 'medium',
      },
      {
        user_id: user.id,
        course_id: web.id,
        title: 'Latihan HTML dasar',
        due_date: new Date(now - 24 * 3600 * 1000),
        priority: 'low',
        is_completed: true,
      },
    ],
  });

  console.log('[seed] demo user created:', email, '/ demo1234');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
