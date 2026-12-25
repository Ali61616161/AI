import assert from 'node:assert/strict';
import { test } from 'node:test';

import { tripListState } from './list-state.ts';

test('kayıtlı liste varsa yenileme hatasında da gösterilir', () => {
  assert.equal(tripListState({ data: [], isError: true, fetchStatus: 'idle' }), 'ready');
  assert.equal(tripListState({ data: [], isError: false, fetchStatus: 'fetching' }), 'ready');
});

test('liste yokken yükleniyor, hata ve internetsiz bekleme ayrılır', () => {
  assert.equal(tripListState({ data: undefined, isError: false, fetchStatus: 'fetching' }), 'loading');
  assert.equal(tripListState({ data: undefined, isError: true, fetchStatus: 'idle' }), 'failed');
  assert.equal(tripListState({ data: undefined, isError: false, fetchStatus: 'paused' }), 'failed');
});

test('misafirde (sorgu kapalı) boş liste gibi davranır', () => {
  assert.equal(tripListState({ data: undefined, isError: false, fetchStatus: 'idle' }), 'ready');
});
