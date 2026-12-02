import { assertEquals } from 'jsr:@std/assert@1';

import { alertLevel, cacheTtlMin, localDate, normalizeFlightNumber, parseFlights } from './flight-status.ts';

Deno.test('uçuş numarası düzenlenir, geçersizi reddedilir', () => {
  assertEquals(normalizeFlightNumber('tk 1865'), 'TK1865');
  assertEquals(normalizeFlightNumber('TK-1865'), 'TK1865');
  assertEquals(normalizeFlightNumber('U2 12'), 'U212');
  assertEquals(normalizeFlightNumber('Istanbul'), null);
  assertEquals(normalizeFlightNumber(null), null);
  assertEquals(normalizeFlightNumber('TK'), null);
});

Deno.test('yerel tarih saat dilimine göre', () => {
  assertEquals(localDate('2026-10-26T22:30:00Z', 'Europe/Istanbul'), '2026-10-27');
  assertEquals(localDate('2026-10-26T22:30:00Z', 'Europe/London'), '2026-10-26');
  assertEquals(localDate('2026-10-26T22:30:00Z', 'Not/AZone'), '2026-10-26');
});

Deno.test('önbellek ömrü: uzak uçuş sorgulanmaz, yaklaştıkça sıklaşır', () => {
  assertEquals(cacheTtlMin(48 * 60), null);
  assertEquals(cacheTtlMin(12 * 60), 180);
  assertEquals(cacheTtlMin(3 * 60), 15);
  assertEquals(cacheTtlMin(30), 10);
  assertEquals(cacheTtlMin(-120, -20), 5, 'inişe 20 dk kala');
  assertEquals(cacheTtlMin(-200, 40), 5, 'inişten 40 dk sonra');
  assertEquals(cacheTtlMin(-30), 30);
  assertEquals(cacheTtlMin(-300, 90), null, 'indikten 1 saat sonra bırakılır');
});

const sample = [
  { number: 'TK 1865', status: 'Expected', departure: { airport: { iata: 'ZRH' }, scheduledTime: { utc: '2026-10-26 15:30Z' }, revisedTime: { utc: '2026-10-26 16:15Z' }, terminal: '2', gate: 'A14', checkInDesk: '112-118' }, arrival: { airport: { iata: 'IST' }, scheduledTime: { utc: '2026-10-26 18:50Z' }, revisedTime: { utc: '2026-10-26 19:30Z' }, baggageBelt: '7' } },
  { number: 'TK 1865', status: 'Canceled', departure: { airport: { iata: 'IST' }, scheduledTime: { utc: '2026-10-27 05:00Z' } }, arrival: { airport: { iata: 'ZRH' } } },
];

Deno.test('yanıttan doğru bacak seçilir ve gecikme hesaplanır', () => {
  const s = parseFlights(sample, 'zrh')!;
  assertEquals(s.state, 'delayed', '45 dk gecikme "beklenen" durumunu gecikmeye çevirir');
  assertEquals(s.departure.delay_min, 45);
  assertEquals(s.departure.gate, 'A14');
  assertEquals(s.arrival.baggage_belt, '7');
  assertEquals(s.arrival.delay_min, 40);
  assertEquals(alertLevel(s), 'delay');
  const c = parseFlights(sample, 'IST')!;
  assertEquals(c.state, 'canceled');
  assertEquals(alertLevel(c), 'canceled');
  assertEquals(parseFlights(sample, null)!.departure.gate, 'A14', 'kalkış belirsizse ilk bacak');
});

Deno.test('boş ya da bozuk yanıt', () => {
  assertEquals(parseFlights([], 'IST'), null);
  assertEquals(parseFlights({ error: 'x' }, 'IST'), null);
  const s = parseFlights([{ status: 'Expected', departure: {}, arrival: {} }], null)!;
  assertEquals(s.departure.delay_min, 0);
  assertEquals(alertLevel(s), 'none');
});

import { alertKey, alertMessage, localTime } from './flight-status.ts';

Deno.test('push metinleri dile göre; bilinmeyen dil İngilizce', () => {
  const v = { number: 'TK1865', time: '19:15', min: 45 };
  assertEquals(alertMessage('tr', 'delay', v), { title: 'Uçuşun gecikti', body: 'TK1865: yeni kalkış 19:15 (45 dk gecikme).' });
  assertEquals(alertMessage('xx', 'canceled', v).title, 'Your flight was canceled');
  assertEquals(alertMessage('de', 'canceled', v).body.includes('TK1865'), true);
});

Deno.test('bildirim imzası ve yerel saat', () => {
  const s = parseFlights(sample, 'ZRH')!;
  assertEquals(alertKey('delay', s), 'delay:5:A14');
  assertEquals(localTime('2026-10-26T16:15:00Z', 'Europe/Istanbul'), '19:15');
  assertEquals(localTime('2026-10-26T16:15:00Z', 'Bad/Zone'), '16:15');
});

import { parseFlightInfo } from './flight-status.ts';

const lookupSample = [
  { number: 'TK 1861', airline: { name: 'Turkish Airlines', iata: 'TK' }, departure: { airport: { iata: 'IST', municipalityName: 'Istanbul', timeZone: 'Europe/Istanbul' }, scheduledTime: { utc: '2026-12-13 05:40Z' } }, arrival: { airport: { iata: 'FCO', municipalityName: 'Rome', shortName: 'Fiumicino', timeZone: 'Europe/Rome' }, scheduledTime: { utc: '2026-12-13 08:20Z' } } },
];

Deno.test('uçuş araması: havalimanları, saat dilimleri ve planlanan saatler', () => {
  const info = parseFlightInfo(lookupSample, 'TK1861')!;
  assertEquals(info.number, 'TK1861');
  assertEquals(info.airline, 'Turkish Airlines');
  assertEquals(info.origin, { code: 'IST', name: 'Istanbul', timezone: 'Europe/Istanbul' });
  assertEquals(info.destination, { code: 'FCO', name: 'Rome', timezone: 'Europe/Rome' });
  assertEquals(info.departs_utc, '2026-12-13T05:40:00.000Z');
  assertEquals(info.arrives_utc, '2026-12-13T08:20:00.000Z');
});

Deno.test('uçuş araması: eksik havalimanı ya da saat, boş ve beklenmedik yanıt null; ikinci bacak denenir', () => {
  assertEquals(parseFlightInfo([], 'TK1'), null);
  assertEquals(parseFlightInfo(null, 'TK1'), null);
  assertEquals(parseFlightInfo([{ departure: { airport: { iata: 'IST' } }, arrival: {} }], 'TK1'), null);
  const second = [{ departure: { airport: { iata: 'XX' } }, arrival: {} }, ...lookupSample];
  assertEquals(parseFlightInfo(second, 'TK1861')?.origin.code, 'IST');
  // geçersiz saat dilimi atılır ama uçuş kalır
  const bad = [{ ...lookupSample[0], departure: { ...lookupSample[0].departure, airport: { iata: 'IST', timeZone: 'nope' } } }];
  assertEquals(parseFlightInfo(bad, 'TK1861')?.origin.timezone, null);
});

Deno.test('alertMessage: uygulamanın 16 dilinin hepsinde metin var (İngilizceye düşmez)', () => {
  for (const lang of ['tr', 'en', 'es', 'fr', 'de', 'it', 'ru', 'ar', 'zh', 'pt', 'ja', 'ko', 'nl', 'pl', 'hi', 'id']) {
    const m = alertMessage(lang, 'delay', { number: 'TK1', time: '10:00', min: 30 });
    if (lang !== 'en' && m.title === alertMessage('en', 'delay', { number: 'TK1', time: '10:00', min: 30 }).title) throw new Error(`${lang} çevirisi yok`);
    if (!m.body.includes('TK1') || !m.body.includes('30')) throw new Error(`${lang} yer tutucu eksik`);
  }
});

Deno.test('gateMessage / gateToAnnounce: ilk kapı, değişiklik, terminal; kalkmış uçuşta yok', async () => {
  const { gateMessage, gateToAnnounce } = await import('./flight-status.ts');
  assertEquals(gateMessage('tr', { number: 'TK1861', gate: 'B12', terminal: '2', changed: false }), { title: 'Biniş kapın: B12', body: 'TK1861 (T2) için biniş kapısı açıklandı.' });
  assertEquals(gateMessage('en', { number: 'TK1861', gate: 'C4', terminal: 'Terminal 1', changed: true }).body, 'TK1861: new boarding gate C4 (T1).');
  assertEquals(gateMessage('xx', { number: 'A1', gate: 'G1', terminal: null, changed: false }).title, 'Your gate: G1');
  const s = { state: 'scheduled', departure: { scheduled_utc: null, revised_utc: null, delay_min: 0, terminal: null, gate: ' B12 ' }, arrival: { scheduled_utc: null, revised_utc: null, delay_min: 0, terminal: null, gate: null, baggage_belt: null } } as const;
  assertEquals(gateToAnnounce(s as never), 'B12');
  assertEquals(gateToAnnounce({ ...s, state: 'departed' } as never), null);
});

Deno.test('parseFlights: check-in bankosu varsa okunur, yoksa null', () => {
  const withDesk = parseFlights([{ status: 'Expected', departure: { airport: { iata: 'IST' }, scheduledTime: { utc: '2026-10-26 15:30Z' }, checkInDesk: ' 112-118 ' }, arrival: {} }], 'IST')!;
  assertEquals(withDesk.departure.check_in_desk, '112-118');
  const none = parseFlights([{ status: 'Expected', departure: { airport: { iata: 'SZG' }, scheduledTime: { utc: '2026-10-26 15:30Z' } }, arrival: {} }], 'SZG')!;
  assertEquals(none.departure.check_in_desk, null);
});
