import { assertEquals } from 'jsr:@std/assert@1';

import { cityPassFor, cityPassSuggestions } from './city-pass.ts';

const act = (title: string, cost: number | null = null, extra: Record<string, unknown> = {}) => ({ kind: 'activity', title, place_name: null, category: null, estimated_cost: cost, status: 'planned', ...extra });

Deno.test('cityPassFor: yerel ve Türkçe adlar', () => {
  assertEquals(cityPassFor('Wien')?.name, 'Vienna City Card');
  assertEquals(cityPassFor('Viyana')?.name, 'Vienna City Card');
  assertEquals(cityPassFor('istanbul')?.name, 'Müzekart');
  assertEquals(cityPassFor('Graz'), null);
});

Deno.test('cityPassSuggestions: şehirde en az 3 gezi yeri; atlananlar ve yemek sayılmaz', () => {
  const days = [
    { city: 'Salzburg', plan_items: [act('Mozarts Geburtshaus Museum'), act('Festung Hohensalzburg'), act('Öğle yemeği', 20, { kind: 'meal' })] },
    { city: 'Salzburg', plan_items: [act('Schloss Hellbrunn', null, { status: 'skipped' }), act('Haus der Natur', 9)] },
    { city: 'Wien', plan_items: [act('Stephansdom')] },
    { city: 'Graz', plan_items: [act('Kunsthaus', 10), act('Schlossberg', 5), act('Zeughaus', 5)] },
  ];
  const r = cityPassSuggestions(days);
  assertEquals(r.map((x) => [x.pass.name, x.sights]), [['Salzburg Card', 3]]);
});
