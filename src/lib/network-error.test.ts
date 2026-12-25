import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isNetworkError } from './network-error.ts';

test('bağlantı hataları tanınır (Error ya da PostgREST nesnesi)', () => {
  assert.equal(isNetworkError(new TypeError('Network request failed')), true);
  assert.equal(isNetworkError({ message: 'TypeError: Failed to fetch', code: '' }), true);
});

test('sunucu hataları ve boş değer bağlantı hatası sayılmaz', () => {
  assert.equal(isNetworkError({ message: 'duplicate_trip_name', code: '23505' }), false);
  assert.equal(isNetworkError(null), false);
  assert.equal(isNetworkError('Failed to fetch'), false);
});
