import { assertEquals } from 'jsr:@std/assert@1';

import { meetingStops, parseMeetingTime, tripDates } from './meeting.ts';

Deno.test('parseMeetingTime: serbest metinden saat', () => {
  assertEquals(parseMeetingTime('08:30'), { h: 8, m: 30 });
  assertEquals(parseMeetingTime('Her sabah 8.05 lobide'), { h: 8, m: 5 });
  assertEquals(parseMeetingTime('19:45\'te otel önü'), { h: 19, m: 45 });
  assertEquals(parseMeetingTime('25:00'), null);
  assertEquals(parseMeetingTime('oda 1234'), null);
  assertEquals(parseMeetingTime(''), null);
  assertEquals(parseMeetingTime(null), null);
});

Deno.test('meetingStops: her gün için yerel saatte buluşma durağı', () => {
  const stops = meetingStops(['2026-12-02', '2026-12-03', 'bozuk'], { h: 8, m: 30 }, 'Buluşma', ' Otel lobisi ');
  assertEquals(stops.length, 2);
  const at = new Date(stops[0].starts_at);
  assertEquals([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes()], [2026, 11, 2, 8, 30]);
  assertEquals(Date.parse(stops[0].ends_at) - Date.parse(stops[0].starts_at), 10 * 60_000);
  assertEquals(stops[0].id, 'meeting:2026-12-02');
  assertEquals(stops[0].place_name, 'Otel lobisi');
  assertEquals(meetingStops(['2026-12-02'], null, 'x', null), []);
});

Deno.test('tripDates: başlangıçtan bitişe günler', () => {
  assertEquals(tripDates('2026-11-30', '2026-12-02'), ['2026-11-30', '2026-12-01', '2026-12-02']);
  assertEquals(tripDates('2026-12-02', '2026-12-01'), []);
  assertEquals(tripDates(null, '2026-12-01'), []);
  assertEquals(tripDates('2026-01-01', '2026-12-31', 3).length, 3);
});
