import { assertEquals } from 'jsr:@std/assert@1';

import { flightActivityProps, flightActivityWindow, type FlightActivityInput } from './flight-activity.ts';

const labels = { bagDrop: 'Bagaj teslimine', boarding: 'Binişe', departure: 'Kalkışa', landing: 'İnişe', departAt: 'Kalkış', boardAt: 'Biniş', landAt: 'İniş', gate: 'Kapı', terminal: 'Terminal', belt: 'Bagaj bandı', estimated: 'tahmini', delayed: '{min} dk rötar', canceled: 'İptal', onTime: 'Zamanında', landed: 'İndi', checkIn: 'Check-in', deskUnknown: 'Bankoyu ekranlardan kontrol et', gatePending: 'Kapı henüz açıklanmadı', beltPending: 'Bant ekranlarda yazar' };
const input = (nowIso: string, extra: Partial<FlightActivityInput> = {}): FlightActivityInput => ({
  number: 'TK1861', route: 'IST → FCO', scheduledDepart: '2026-12-05T12:00:00Z', revisedDepart: null, scheduledArrive: '2026-12-05T15:00:00Z', revisedArrive: null,
  state: 'scheduled', delayMin: 0, terminal: '1', gate: null, belt: null, boarding: null, nowMs: Date.parse(nowIso), labels, clock: (iso) => iso.slice(11, 16), ...extra,
});

Deno.test('flightActivityProps: bagaj teslimi → biniş → kalkış → iniş → bant', () => {
  const a = flightActivityProps(input('2026-12-05T10:00:00Z'));
  assertEquals([a.countLabel, new Date(a.targetMs).toISOString(), a.icon, a.line], ['Bagaj teslimine (tahmini)', '2026-12-05T11:00:00.000Z', 'suitcase.fill', 'Bankoyu ekranlardan kontrol et · Terminal 1']);
  assertEquals(flightActivityProps(input('2026-12-05T10:00:00Z', { checkInDesk: '112-118' })).line, 'Check-in 112-118 · Terminal 1');
  assertEquals(a.detail, 'Kalkış 12:00 · Biniş 11:30*');
  const b = flightActivityProps(input('2026-12-05T11:10:00Z', { gate: 'B12' }));
  assertEquals([b.countLabel, new Date(b.targetMs).toISOString(), b.line], ['Binişe (tahmini)', '2026-12-05T11:30:00.000Z', 'Kapı B12 · Terminal 1']);
  const c = flightActivityProps(input('2026-12-05T11:40:00Z'));
  assertEquals(c.line, 'Kapı henüz açıklanmadı · Terminal 1');
  assertEquals([c.countLabel, c.icon], ['Kalkışa', 'airplane.departure']);
  const d = flightActivityProps(input('2026-12-05T13:00:00Z', { state: 'departed' }));
  assertEquals([d.countLabel, new Date(d.targetMs).toISOString(), d.detail], ['İnişe', '2026-12-05T15:00:00.000Z', 'İniş 15:00']);
  const e = flightActivityProps(input('2026-12-05T15:10:00Z', { state: 'arrived', belt: '7' }));
  assertEquals([e.status, e.line, e.countLabel], ['İndi', 'Bagaj bandı 7', '']);
});

Deno.test('flightActivityProps: biniş kartı kesin saat, rötar ve iptal', () => {
  const exact = flightActivityProps(input('2026-12-05T11:10:00Z', { boarding: '2026-12-05T11:20:00Z' }));
  assertEquals([exact.countLabel, new Date(exact.targetMs).toISOString()], ['Binişe', '2026-12-05T11:20:00.000Z']);
  const late = flightActivityProps(input('2026-12-05T11:10:00Z', { revisedDepart: '2026-12-05T12:45:00Z', delayMin: 45 }));
  assertEquals([late.status, late.tone, late.countLabel], ['45 dk rötar', 'warn', 'Bagaj teslimine (tahmini)']);
  const cancel = flightActivityProps(input('2026-12-05T10:00:00Z', { state: 'canceled' }));
  assertEquals([cancel.status, cancel.tone, cancel.icon], ['İptal', 'bad', 'xmark.octagon.fill']);
});

Deno.test('flightActivityWindow: kalkıştan 4 sa önce açılır, inişten 45 dk sonra kapanır', () => {
  const at = (iso: string) => flightActivityWindow('2026-12-05T12:00:00Z', '2026-12-05T15:00:00Z', Date.parse(iso));
  assertEquals([at('2026-12-05T07:59:00Z'), at('2026-12-05T08:00:00Z'), at('2026-12-05T15:45:00Z'), at('2026-12-05T15:46:00Z')], [false, true, true, false]);
});

Deno.test('flightSteps: bilinmeyen null, tahminler işaretli', async () => {
  const { flightSteps } = await import('./flight-activity.ts');
  const steps = flightSteps({ ...input('2026-12-05T10:30:00Z', { gate: 'B12' }) });
  assertEquals(steps.map((s) => [s.key, s.value, s.estimated, s.done]), [
    ['checkIn', null, false, false],
    ['bagDrop', '11:00', true, false],
    ['gate', 'B12', false, false],
    ['boarding', '11:30', true, false],
    ['belt', null, false, false],
  ]);
});
