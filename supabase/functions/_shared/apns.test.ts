import { assert, assertEquals } from 'jsr:@std/assert@1';

import { apnsConfig, apnsJwt, liveActivityPayload, sendLiveActivity } from './apns.ts';

Deno.test('apnsConfig: eksik ya da bozuk sır varsa kapalı', () => {
  assertEquals(apnsConfig(() => undefined), null);
  const env: Record<string, string> = { APNS_KEY: 'x', APNS_KEY_ID: 'ABC123DEFG', APNS_TEAM_ID: 'bad' };
  assertEquals(apnsConfig((n) => env[n]), null);
  env.APNS_TEAM_ID = 'TEAM123456';
  assertEquals(apnsConfig((n) => env[n])?.bundleId, 'com.akturangroup.yola');
});

Deno.test('apnsJwt + sendLiveActivity: ES256 imza, doğru başlıklar ve içerik biçimi', async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der))}\n-----END PRIVATE KEY-----`;
  const cfg = { key: pem, keyId: 'KEY1234567', teamId: 'TEAM123456', bundleId: 'com.akturangroup.yola', host: 'https://apns.test' };
  const jwt = await apnsJwt(cfg, 1_000_000);
  const [h, c, s] = jwt.split('.');
  const dec = (x: string) => JSON.parse(atob(x.replace(/-/g, '+').replace(/_/g, '/')));
  assertEquals(dec(h), { alg: 'ES256', kid: 'KEY1234567' });
  assertEquals(dec(c).iss, 'TEAM123456');
  const sig = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '=='.slice(0, (4 - (s.length % 4)) % 4)), (ch) => ch.charCodeAt(0));
  assert(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, sig, new TextEncoder().encode(`${h}.${c}`)), 'imza doğrulanmalı');

  const payload = liveActivityPayload('Flight', { a: 1 }, { event: 'update', nowMs: 2_000_000, staleMs: 3_000_000 });
  assertEquals(payload.aps['content-state'], { name: 'Flight', props: '{"a":1}' });
  let seen: { url: string; headers: Record<string, string> } | null = null;
  const fake = ((url: string, init: RequestInit) => {
    seen = { url, headers: init.headers as Record<string, string> };
    return Promise.resolve(new Response('{}', { status: 200 }));
  }) as unknown as typeof fetch;
  assertEquals(await sendLiveActivity(cfg, 'abcd1234', payload, fake), 'ok');
  assertEquals(seen!.url, 'https://apns.test/3/device/abcd1234');
  assertEquals(seen!.headers['apns-topic'], 'com.akturangroup.yola.push-type.liveactivity');
  assertEquals(seen!.headers['apns-push-type'], 'liveactivity');
  const gone = (() => Promise.resolve(new Response('{"reason":"BadDeviceToken"}', { status: 400 }))) as unknown as typeof fetch;
  assertEquals(await sendLiveActivity(cfg, 'abcd1234', payload, gone), 'gone');
});
