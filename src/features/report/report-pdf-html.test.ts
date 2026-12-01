import { assert, assertEquals } from 'jsr:@std/assert@1';

import { esc, reportPdfHtml } from './report-pdf-html.ts';

const labels = { dates: 'Tarih', program: 'Program', report: 'Rapor', highlights: 'Öne çıkanlar', journal: 'Günlük', footer: 'Yola' };

Deno.test('reportPdfHtml: bölümler, kaçış ve yalnız gömülü fotoğraflar', () => {
  const html = reportPdfHtml({
    title: 'Salzburg <okul>',
    dates: '1–5 Ara',
    summary: 'İlk gün.\n\nİkinci paragraf',
    highlights: ['Mozart evi'],
    program: [{ day: '2 Ara', items: [{ time: '09:00', title: 'Mozarteum' }] }, { day: '3 Ara', items: [] }],
    journal: [
      { day: '2 Ara', note: '<script>x</script>', places: ['Dom'], photos: ['data:image/jpeg;base64,AAAA', 'https://evil.example/x.jpg'] },
      { day: '3 Ara', note: '  ', places: [], photos: [] },
    ],
    labels,
    lang: 'tr',
  });
  assert(html.includes('Salzburg &lt;okul&gt;'));
  assert(html.includes('<p>İlk gün.</p><p>İkinci paragraf</p>'));
  assert(html.includes('<b>09:00</b> Mozarteum'));
  assert(!html.includes('3 Ara'), 'boş program günü ve boş günlük atlanır');
  assert(!html.includes('<script>'));
  assert(html.includes('data:image/jpeg;base64,AAAA'));
  assert(!html.includes('evil.example'));
  assertEquals(esc(`"a" & 'b'`), '&quot;a&quot; &amp; &#39;b&#39;');
});
