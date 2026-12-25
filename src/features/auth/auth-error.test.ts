import assert from 'node:assert/strict';
import { test } from 'node:test';

import { authErrorKind } from './auth-error.ts';

test('bağlantı hatası ayrı gösterilir', () => {
  assert.equal(authErrorKind({ name: 'AuthRetryableFetchError', status: 0, message: 'Network request failed' }), 'network');
  assert.equal(authErrorKind(new TypeError('Failed to fetch')), 'network');
});

test('çok sık deneme ayrı gösterilir', () => {
  assert.equal(authErrorKind({ name: 'AuthApiError', status: 429, code: 'over_email_send_rate_limit' }), 'rate_limited');
});

test('yanlış şifre, süresi dolmuş kod ve boş hata "other" kalır', () => {
  assert.equal(authErrorKind({ name: 'AuthApiError', status: 400, code: 'invalid_credentials' }), 'other');
  assert.equal(authErrorKind({ name: 'AuthApiError', status: 403, code: 'otp_expired' }), 'other');
  assert.equal(authErrorKind(null), 'other');
});
