import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BEFORE_MIN, MAX_REMINDERS, programReminders } from './program-reminders.ts';

const now = Date.parse('2026-12-02T08:00:00Z');
const item = (id: string, iso: string) => ({ id, title: `Etkinlik ${id}`, starts_at: iso });

test('her etkinlikten 15 dk önce hatırlatma, geçmiş etkinlikler atlanır', () => {
  const r = programReminders([item('a', '2026-12-02T07:00:00Z'), item('b', '2026-12-02T10:00:00Z')], now);
  const before = r.filter((x) => x.kind === 'before');
  assert.equal(before.length, 1);
  assert.equal(before[0].item.id, 'b');
  assert.equal(before[0].at.getTime(), Date.parse('2026-12-02T10:00:00Z') - BEFORE_MIN * 60_000);
});

test('ertesi günün programı için önceki akşam tek özet; sayısı doğru', () => {
  const r = programReminders([item('c', '2026-12-03T09:00:00Z'), item('d', '2026-12-03T14:00:00Z')], now);
  const evening = r.filter((x) => x.kind === 'evening');
  assert.equal(evening.length, 1);
  assert.equal(evening[0].count, 2);
  assert.equal(evening[0].item.id, 'c');
  assert.equal(evening[0].at.getHours(), 20);
});

test('15 dk içinde başlayacak etkinliğe artık hatırlatma kurulmaz; sınır aşılmaz', () => {
  assert.equal(programReminders([item('e', '2026-12-02T08:10:00Z')], now).filter((x) => x.kind === 'before').length, 0);
  const many = Array.from({ length: 80 }, (_, i) => item(String(i), new Date(now + (i + 1) * 3_600_000).toISOString()));
  assert.ok(programReminders(many, now).length <= MAX_REMINDERS);
});
