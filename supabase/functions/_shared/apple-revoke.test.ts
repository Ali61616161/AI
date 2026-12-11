import { assert, assertEquals } from 'jsr:@std/assert@1';

import { appleClientSecret, appleConfig, hasAppleIdentity, revokeAppleAuthorization } from './apple-revoke.ts';

async function testConfig() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der))}\n-----END PRIVATE KEY-----`;
  return { pair, cfg: { key: pem, keyId: 'KEY1234567', teamId: 'TEAM123456', clientId: 'com.akturangroup.yola', host: 'https://apple.test' } };
}

const dec = (x: string) => JSON.parse(atob(x.replace(/-/g, '+').replace(/_/g, '/') + '=='.slice(0, (4 - (x.length % 4)) % 4)));

Deno.test('appleConfig: eksik ya da bozuk sır varsa kapalı, varsayılan uygulama kimliği', () => {
  assertEquals(appleConfig(() => undefined), null);
  const env: Record<string, string> = { APPLE_SIGNIN_KEY: 'x', APPLE_SIGNIN_KEY_ID: 'ABC123DEFG', APPLE_TEAM_ID: 'bad' };
  assertEquals(appleConfig((n) => env[n]), null);
  env.APPLE_TEAM_ID = 'TEAM123456';
  assertEquals(appleConfig((n) => env[n])?.clientId, 'com.akturangroup.yola');
  assertEquals(appleConfig((n) => env[n])?.host, 'https://appleid.apple.com');
});

Deno.test('appleClientSecret: Apple\'ın istediği alanlar ve geçerli ES256 imza', async () => {
  const { pair, cfg } = await testConfig();
  const jwt = await appleClientSecret(cfg, 1_000_000_000);
  const [h, c, s] = jwt.split('.');
  assertEquals(dec(h), { alg: 'ES256', kid: 'KEY1234567' });
  assertEquals(dec(c), { iss: 'TEAM123456', iat: 1_000_000, exp: 1_000_300, aud: 'https://appleid.apple.com', sub: 'com.akturangroup.yola' });
  const sig = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '=='.slice(0, (4 - (s.length % 4)) % 4)), (ch) => ch.charCodeAt(0));
  assert(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, sig, new TextEncoder().encode(`${h}.${c}`)), 'imza doğrulanmalı');
});

Deno.test('revokeAppleAuthorization: kodu çevirir, yenileme belirtecini iptal eder', async () => {
  const { cfg } = await testConfig();
  const calls: { url: string; body: URLSearchParams }[] = [];
  const fake = ((url: string, init: RequestInit) => {
    calls.push({ url, body: new URLSearchParams(String(init.body)) });
    if (url.endsWith('/auth/token')) return Promise.resolve(new Response(JSON.stringify({ access_token: 'a', refresh_token: 'r' }), { status: 200 }));
    return Promise.resolve(new Response('', { status: 200 }));
  }) as unknown as typeof fetch;
  assertEquals(await revokeAppleAuthorization(cfg, 'code123', fake), 'revoked');
  assertEquals(calls.map((x) => x.url), ['https://apple.test/auth/token', 'https://apple.test/auth/revoke']);
  assertEquals(calls[0].body.get('code'), 'code123');
  assertEquals(calls[0].body.get('grant_type'), 'authorization_code');
  assertEquals(calls[1].body.get('token'), 'r');
  assertEquals(calls[1].body.get('token_type_hint'), 'refresh_token');
  assertEquals(calls[1].body.get('client_id'), 'com.akturangroup.yola');
});

Deno.test('revokeAppleAuthorization: Apple kodu reddederse ya da iptal başarısızsa', async () => {
  const { cfg } = await testConfig();
  const bad = (() => Promise.resolve(new Response('{"error":"invalid_grant"}', { status: 400 }))) as unknown as typeof fetch;
  assertEquals(await revokeAppleAuthorization(cfg, 'old', bad), 'exchange_failed');
  const revokeFails = ((url: string) =>
    Promise.resolve(url.endsWith('/auth/token') ? new Response('{"access_token":"a"}', { status: 200 }) : new Response('', { status: 500 }))) as unknown as typeof fetch;
  assertEquals(await revokeAppleAuthorization(cfg, 'code', revokeFails), 'revoke_failed');
  const offline = (() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
  assertEquals(await revokeAppleAuthorization(cfg, 'code', offline), 'exchange_failed');
});

Deno.test('hasAppleIdentity', () => {
  assert(hasAppleIdentity({ app_metadata: { providers: ['email', 'apple'] } }));
  assert(hasAppleIdentity({ identities: [{ provider: 'apple' }] }));
  assert(!hasAppleIdentity({ app_metadata: { providers: ['google'] }, identities: [{ provider: 'google' }] }));
});
