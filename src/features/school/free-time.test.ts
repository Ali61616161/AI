import { assertEquals } from 'jsr:@std/assert@1';

import { freeMinutes, nextProgram, returnReminderAt, searchRadius, spareAt, walkMinutes } from './free-time.ts';

const now = Date.parse('2026-12-02T12:20:00Z');
const item = (id: string, starts_at: string, extra: Record<string, unknown> = {}) => ({ id, title: id, place_name: null, starts_at, status: 'planned', kind: 'activity', ...extra });

Deno.test('nextProgram + freeMinutes: geçmiş, atlanan ve ulaşım kalemleri sayılmaz', () => {
  const items = [item('eski', '2026-12-02T10:00:00Z'), item('tren', '2026-12-02T13:00:00Z', { kind: 'transport' }), item('atla', '2026-12-02T13:10:00Z', { status: 'skipped' }), item('Mozarteum', '2026-12-02T14:00:00Z')];
  const next = nextProgram(items, now);
  assertEquals(next?.title, 'Mozarteum');
  assertEquals(freeMinutes(next, now), 100);
  assertEquals(nextProgram([], now), null);
  assertEquals(freeMinutes(null, now), null);
});

Deno.test('spareAt / searchRadius: gidip dönmeye ve en az 20 dk kalmaya yetmeli', () => {
  assertEquals(walkMinutes(750), 10);
  assertEquals(spareAt(750, 100), 70); // 100 - 2×10 - 10
  assertEquals(spareAt(1500, 60), null); // 60 - 40 - 10 = 10 < 20
  assertEquals(spareAt(800, null), Infinity);
  assertEquals(searchRadius(100), 1500);
  assertEquals(searchRadius(40), 375);
  assertEquals(searchRadius(10), 300);
});

Deno.test('returnReminderAt: yürüme + 10 dk önce; geçmişteyse yok', () => {
  assertEquals(returnReminderAt({ startsAt: '2026-12-02T14:00:00Z' }, 10, now)?.toISOString(), '2026-12-02T13:40:00.000Z');
  assertEquals(returnReminderAt({ startsAt: '2026-12-02T12:30:00Z' }, 10, now), null);
});
