import { assertEquals } from 'jsr:@std/assert@1';

import { manualError, manualReservationRow, type ManualInput } from './manual-reservation.ts';

const base: ManualInput = { type: 'hotel', title: ' Hotel Sacher ', address: 'Schwarzstraße 5', startDate: '2026-12-02', startTime: '', endDate: '', endTime: '', from: '', to: '', reference: ' AB12 ' };

Deno.test('manualReservationRow: otelde varsayılan giriş/çıkış saati, saat dilimi', () => {
  const r = manualReservationRow(base, 't1', 'Europe/Vienna');
  assertEquals(r.title, 'Hotel Sacher');
  assertEquals(r.starts_at, '2026-12-02T14:00:00.000Z'); // 15:00 Viyana (UTC+1)
  assertEquals(r.ends_at, '2026-12-03T10:00:00.000Z'); // ertesi gün 11:00
  assertEquals([r.reference_code, r.origin_name], ['AB12', null]);
});

Deno.test('manualReservationRow: tren nereden-nereye; bitiş yoksa boş', () => {
  const r = manualReservationRow({ ...base, type: 'train', title: 'RJX 562', startTime: '08:12', from: 'Salzburg Hbf', to: 'Wien Hbf' }, 't1', null);
  assertEquals([r.origin_name, r.destination_name, r.ends_at], ['Salzburg Hbf', 'Wien Hbf', null]);
});

Deno.test('manualError: başlık, tarih ve bitişin başlangıçtan önce olması', () => {
  assertEquals(manualError({ ...base, title: ' ' }), 'title');
  assertEquals(manualError({ ...base, startDate: '2/12' }), 'start');
  assertEquals(manualError({ ...base, endDate: '2026-12-01' }), 'end');
  assertEquals(manualError({ ...base, startTime: '25:00' }), 'start');
  assertEquals(manualError(base), null);
});
