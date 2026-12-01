import assert from 'node:assert/strict';
import { test } from 'node:test';

import en from './locales/en.json' with { type: 'json' };
import ru from './locales/ru.json' with { type: 'json' };
import { NEUTRAL_LIMIT_KEYS, neutralizeLimitTexts } from './neutral-limits.ts';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

test('Pro/ücretsiz geçen metinler nötr metinle değişir, çoğul biçimleri dahil', () => {
  const tree = clone(en) as Record<string, any>;
  neutralizeLimitTexts(tree);
  assert.equal(tree.route.errors.quota_exceeded, en.limits.daily);
  assert.equal(tree.plan.truncated_one, en.limits.truncated);
  assert.equal(tree.plan.truncated_other, en.limits.truncated);
  assert.equal(tree.share.proOnly, en.limits.shareUnavailable);
  // Eşlenmeyen metinlere dokunulmaz.
  assert.equal(tree.tabs.profile, en.tabs.profile);
  const flat = JSON.stringify([tree.route, tree.plan, tree.nearby, tree.translate, tree.visa, tree.city, tree.share, tree.faq.a2]);
  assert.ok(!/\bPro\b|Upgrade|free plan/i.test(flat), 'nötr metinde Pro/ücretsiz geçmemeli');
});

test('Rusça gibi çok çoğul biçimli dillerde tüm biçimler değişir', () => {
  const tree = clone(ru) as Record<string, any>;
  neutralizeLimitTexts(tree);
  for (const key of Object.keys(tree.plan).filter((k) => k.startsWith('truncated_'))) assert.equal(tree.plan[key], ru.limits.truncated);
});

test('eşleme tablosundaki tüm hedef anahtarlar İngilizce kaynakta var', () => {
  for (const target of Object.keys(NEUTRAL_LIMIT_KEYS)) {
    const parts = target.split('.');
    const leaf = parts.pop()!;
    let node: any = en;
    for (const p of parts) node = node?.[p];
    const ok = leaf.endsWith('_*') ? Object.keys(node ?? {}).some((k) => k.startsWith(leaf.slice(0, -1))) : typeof node?.[leaf] === 'string';
    assert.ok(ok, target);
  }
});
