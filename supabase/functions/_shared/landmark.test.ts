import { assert, assertEquals } from 'jsr:@std/assert@1';

import { buildLandmarkPrompt, normalizeLandmark } from './landmark.ts';

Deno.test('normalizeLandmark: tanınan yer; uzunluklar ve olgu sayısı sınırlanır', () => {
  const l = normalizeLandmark({ recognized: true, kind: 'building', name: 'Mozarts Geburtshaus', summary: 'Mozart’ın doğduğu ev.', history: 'h', facts: ['1756', '2', '3', '4'], tip: 'Sabah erken git', confidence: 'high' });
  assertEquals(l.recognized, true);
  assertEquals(l.name, 'Mozarts Geburtshaus');
  assertEquals(l.facts, ['1756', '2', '3']);
});

Deno.test('normalizeLandmark: emin değilse ad, tarihçe ve olgular gösterilmez (uydurma yok)', () => {
  const low = normalizeLandmark({ recognized: true, kind: 'statue', name: 'Belki X', summary: 'Barok bir heykel.', history: 'uydurma', facts: ['a'], confidence: 'low' });
  assertEquals(low.recognized, false);
  assertEquals(low.name, null);
  assertEquals(low.history, null);
  assertEquals(low.facts, []);
  assertEquals(low.summary, 'Barok bir heykel.');
  const junk = normalizeLandmark('x');
  assertEquals(junk.kind, 'other');
  assertEquals(junk.confidence, 'low');
});

Deno.test('buildLandmarkPrompt: konum ipucu ve hedef dil', () => {
  const p = buildLandmarkPrompt('Turkish', { lat: 47.8, lng: 13.04, city: 'Salzburg' });
  assert(p.includes('47.8000') && p.includes('Salzburg') && p.includes('Turkish'));
  assert(buildLandmarkPrompt('English', null).includes('unknown'));
});
