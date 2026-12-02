import { assertEquals } from 'jsr:@std/assert@1';

import { reservationReminders, type RemindReservation } from './reservation-reminder-logic.ts';

const base = { trip_id: 't', end_timezone: null, origin_name: null, origin_code: null } as const;
const r = (id: string, type: string, starts_at: string, extra: Partial<RemindReservation> = {}): RemindReservation => ({ ...base, id, type, title: id, starts_at, ends_at: null, start_timezone: 'Europe/Vienna', ...extra });

Deno.test('reservationReminders: uçuş, tren, otel; geçmiş ve iptal edilenler atlanır', () => {
  const now = Date.parse('2026-12-02T08:00:00Z');
  const list = [
    r('TK1', 'flight', '2026-12-05T14:00:00Z'),
    r('RJX', 'train', '2026-12-03T07:12:00Z'),
    r('Sacher', 'hotel', '2026-12-01T14:00:00Z', { ends_at: '2026-12-04T10:00:00Z', end_timezone: 'Europe/Vienna' }),
    r('Eski', 'bus', '2026-12-02T08:10:00Z'),
    r('İptal', 'flight', '2026-12-06T10:00:00Z', { is_cancelled: true }),
  ];
  const out = reservationReminders(list, now);
  assertEquals(out.map((x) => x.key), ['departure:RJX', 'checkout:Sacher', 'checkin:TK1', 'leaveAirport:TK1']);
  assertEquals(out[0].at.toISOString(), '2026-12-03T06:42:00.000Z');
  assertEquals(out[1].at.toISOString(), '2026-12-04T07:00:00.000Z'); // 08:00 Viyana
  assertEquals(out[2].at.toISOString(), '2026-12-04T14:00:00.000Z');
  assertEquals(out[3].at.toISOString(), '2026-12-05T10:45:00.000Z'); // 3 sa 15 dk önce
});

Deno.test('reservationReminders: 08:00 veya daha erken çıkışta otel hatırlatması yok', () => {
  const now = Date.parse('2026-12-02T08:00:00Z');
  const early = r('Otel', 'hotel', '2026-12-01T14:00:00Z', { ends_at: '2026-12-04T06:30:00Z', end_timezone: 'Europe/Vienna' });
  assertEquals(reservationReminders([early], now), []);
});
