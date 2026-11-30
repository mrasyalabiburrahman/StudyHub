import { describe, expect, it } from 'vitest';
import {
  REMINDER_STAGES_MIN,
  formatReminder,
  humanRemaining,
  stageForRemaining,
} from '../services/cronService.js';

describe('cron reminder logic', () => {
  it('memetakan sisa waktu ke tahap eskalasi yang benar', () => {
    expect(stageForRemaining(2000)).toBe(0);
    expect(stageForRemaining(1440)).toBe(1);
    expect(stageForRemaining(1439)).toBe(1);
    expect(stageForRemaining(720)).toBe(2);
    expect(stageForRemaining(90)).toBe(5);
    expect(stageForRemaining(45)).toBe(6);
    expect(stageForRemaining(5)).toBe(9);
    expect(stageForRemaining(1)).toBe(9);
    expect(stageForRemaining(0)).toBe(10);
    expect(stageForRemaining(-30)).toBe(10);
    expect(REMINDER_STAGES_MIN).toHaveLength(10);
  });

  it('memformat sisa waktu dalam bahasa Indonesia', () => {
    expect(humanRemaining(125)).toBe('2 jam 5 mnt lagi');
    expect(humanRemaining(90)).toBe('1 jam 30 mnt lagi');
    expect(humanRemaining(-90)).toBe('lewat 1 jam 30 mnt');
    expect(humanRemaining(-60 * 26)).toBe('lewat 1 hari 2 jam');
  });

  it('meng-escape HTML dan memakai timezone user', () => {
    const html = formatReminder(
      {
        title: '<b>Tugas</b> & uji',
        due_date: new Date('2026-11-28T10:00:00Z'),
        priority: 'high',
        description: '<script>alert(1)</script>',
        course: { course_name: 'Pemrograman <Web>' },
      },
      3,
      10,
      false,
      'Asia/Jakarta',
    );
    expect(html).toContain('&lt;b&gt;Tugas&lt;/b&gt; &amp; uji');
    expect(html).toContain('Pemrograman &lt;Web&gt;');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('17.00');
  });
});
