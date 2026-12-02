import { assertEquals } from 'jsr:@std/assert@1';

import { pickActiveFlight, type FlightReservation } from './flight-pick.ts';

const f = (id: string, starts_at: string, details: Record<string, string>, extra: Partial<FlightReservation> = {}): FlightReservation => ({
  id, type: 'flight', title: `${details.flight_number ?? 'X'} IST → SZG`, starts_at, ends_at: null, start_timezone: 'Europe/Istanbul', origin_code: 'IST', destination_code: 'SZG', origin_name: null, destination_name: null, details, ...extra,
});

Deno.test('pickActiveFlight: penceredeki uçuş, biniş kartından biniş saati ve kapı', () => {
  const now = Date.parse('2026-12-05T08:00:00Z');
  const booking = f('a', '2026-12-05T10:00:00Z', { flight_number: 'TK 1883', terminal: '1' });
  const pass = f('b', '2026-12-05T10:00:00Z', { flight_number: 'TK1883', boarding_time: '12:25', gate: 'F4' });
  const later = f('c', '2026-12-09T10:00:00Z', { flight_number: 'TK1884' });
  const p = pickActiveFlight([later, pass, booking], now)!;
  assertEquals([p.number, p.route, p.gate, p.terminal], ['TK1883', 'IST → SZG', 'F4', '1']);
  assertEquals(p.boarding, '2026-12-05T09:25:00.000Z'); // 12:25 İstanbul (UTC+3)
  assertEquals(pickActiveFlight([later], now), null);
});
