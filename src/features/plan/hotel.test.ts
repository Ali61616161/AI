import { assertEquals } from 'jsr:@std/assert@1';

import { hotelFor, hotelRouteParams } from './hotel.ts';

const stay = (title: string, extra: Record<string, unknown> = {}) => ({ kind: 'accommodation', category: 'check_in', title, place_name: null, address: `${title} Str. 1`, lat: 48.2, lng: 16.3, ...extra });
const visit = { kind: 'activity', category: null, title: 'Müze', place_name: null, address: 'x', lat: 1, lng: 2 };

Deno.test('hotelFor: bugün kalınan otel, çıkış kalemi ve konumsuzlar atlanır', () => {
  const days = [
    { date: '2026-12-03', plan_items: [stay('Otel B')] },
    { date: '2026-12-01', plan_items: [visit, stay('Otel A')] },
    { date: '2026-12-02', plan_items: [stay('Otel A', { category: 'check_out' }), stay('Adressiz', { address: null, lat: null, lng: null })] },
  ];
  assertEquals(hotelFor(days, '2026-12-02')?.name, 'Otel A');
  assertEquals(hotelFor(days, '2026-12-03')?.name, 'Otel B');
  // Seyahat başlamadan: ilk otel.
  assertEquals(hotelFor(days, '2026-11-20')?.name, 'Otel A');
});

Deno.test('hotelFor: planda otel yoksa elle yazılan metin', () => {
  assertEquals(hotelFor([{ date: '2026-12-01', plan_items: [visit] }], '2026-12-01', ' Hotel Wien Mitte '), { name: 'Hotel Wien Mitte', lat: null, lng: null, address: 'Hotel Wien Mitte' });
  assertEquals(hotelFor([], '2026-12-01', '  '), null);
});

Deno.test('hotelRouteParams: konum yoksa adresle aranır', () => {
  assertEquals(hotelRouteParams({ name: 'A', lat: 1, lng: 2, address: null }), { toLat: '1', toLng: '2', toName: 'A' });
  assertEquals(hotelRouteParams({ name: 'A', lat: null, lng: null, address: 'Ring 1' }), { toAddress: 'Ring 1', toName: 'A' });
});
