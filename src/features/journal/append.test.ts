import { assertEquals } from 'jsr:@std/assert@1';

import { appendToEntry } from './append.ts';

Deno.test('appendToEntry: mevcut nota eklenir, yer ve fotoğraf sınırları korunur', () => {
  const r = appendToEntry({ note: 'Sabah müze.', photos: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], places: ['Dom'], mood: 'good' }, { title: 'Mozarts Geburtshaus', text: 'Mozart 1756’da burada doğdu.', place: 'Mozarts Geburtshaus', photo: 'z' });
  assertEquals(r.note, 'Sabah müze.\n\n📍 Mozarts Geburtshaus\nMozart 1756’da burada doğdu.');
  assertEquals(r.photos, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  assertEquals(r.places, ['Dom', 'Mozarts Geburtshaus']);
  assertEquals(r.mood, 'good');
  const empty = appendToEntry(null, { title: 'X', text: 'y', photo: 'p' });
  assertEquals([empty.note, empty.photos, empty.places], ['📍 X\ny', ['p'], []]);
  assertEquals(appendToEntry({ note: 'x'.repeat(1990), photos: [], places: [], mood: null }, { title: 'T', text: 'uzun' }).note.length, 2000);
});
