import { assertEquals } from 'jsr:@std/assert@1';

import { morningBriefs } from './morning-brief-logic.ts';

const item = (title: string, starts_at: string, extra: Record<string, unknown> = {}) => ({ title, starts_at, place_name: null, status: 'planned', kind: 'activity', ...extra });

Deno.test('morningBriefs: 07:30, hava + ilk program; geçmiş sabah ve boş gün atlanır', () => {
  const now = new Date(2026, 11, 2, 9, 0).getTime(); // 2 Aralık 09:00
  const days = [
    { date: '2026-12-02', city: 'Salzburg', plan_items: [item('Dom', '2026-12-02T10:00:00Z')] },
    { date: '2026-12-03', city: 'Salzburg', plan_items: [item('Otel çıkış', '2026-12-03T07:00:00Z', { category: 'check_out', kind: 'accommodation' }), item('Mozarteum', '2026-12-03T09:00:00Z'), item('Tren', '2026-12-03T08:00:00Z', { kind: 'transport' })] },
    { date: '2026-12-04', city: 'Wien', plan_items: [] },
    { date: '2026-12-05', city: 'Wien', plan_items: [] },
  ];
  const wx = [
    { date: '2026-12-03', max: 3, min: -1, description: 'Yağmurlu', rainChance: 70 },
    { date: '2026-12-04', max: 5, min: 0, description: 'Bulutlu', rainChance: 10 },
  ];
  const r = morningBriefs(days, wx, now);
  assertEquals(r.map((b) => b.date), ['2026-12-03', '2026-12-04']);
  assertEquals([r[0].at.getHours(), r[0].at.getMinutes()], [7, 30]);
  assertEquals(r[0].first, { title: 'Mozarteum', startsAt: '2026-12-03T09:00:00Z' });
  assertEquals(r[0].count, 1);
  assertEquals(r[0].weather?.rain, true);
  assertEquals(r[1].first, null);
  assertEquals(r[1].weather?.rain, false);
  assertEquals(morningBriefs(days, wx, now, 1).length, 1);
});
