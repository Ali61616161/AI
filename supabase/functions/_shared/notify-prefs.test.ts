import { assertEquals } from 'jsr:@std/assert@1';

import { allowsNotification, DEFAULT_PREFS, inQuietHours, normalizePrefs } from './notify-prefs.ts';

Deno.test('normalizePrefs: bilinmeyen kategori, bozuk saat ve dilim atılır', () => {
  const p = normalizePrefs({ off: ['journal', 'x', 'journal'], quiet: { enabled: true, start: '25:00', end: '06:45' }, tz: 'Europe/Vienna; drop' });
  assertEquals(p, { off: ['journal'], quiet: { enabled: true, start: '22:00', end: '06:45' }, tz: null });
  assertEquals(normalizePrefs(null), DEFAULT_PREFS);
  assertEquals(normalizePrefs({ tz: 'America/Argentina/Buenos_Aires' }).tz, 'America/Argentina/Buenos_Aires');
});

Deno.test('inQuietHours: gece yarısını aşan aralık, saat dilimine göre', () => {
  const p = normalizePrefs({ quiet: { enabled: true, start: '22:00', end: '07:30' }, tz: 'Europe/Vienna' });
  assertEquals(inQuietHours(p, new Date('2026-12-02T21:30:00Z')), true); // 22:30 Viyana
  assertEquals(inQuietHours(p, new Date('2026-12-02T06:00:00Z')), true); // 07:00
  assertEquals(inQuietHours(p, new Date('2026-12-02T06:45:00Z')), false); // 07:45
  assertEquals(inQuietHours({ ...p, quiet: { ...p.quiet, enabled: false } }, new Date('2026-12-02T21:30:00Z')), false);
});

Deno.test('allowsNotification: kapalı kategori hiç; sessiz saatte yalnız acil olanlar', () => {
  const p = normalizePrefs({ off: ['prices'], quiet: { enabled: true, start: '22:00', end: '07:30' }, tz: 'Europe/Vienna' });
  const night = new Date('2026-12-02T22:00:00Z');
  assertEquals(allowsNotification(p, 'prices', new Date('2026-12-02T12:00:00Z')), false);
  assertEquals(allowsNotification(p, 'journal', night), false);
  assertEquals(allowsNotification(p, 'flights', night), true);
  assertEquals(allowsNotification(p, 'travel', night), true);
  assertEquals(allowsNotification(normalizePrefs({ off: ['flights'] }), 'flights', night), false);
});
