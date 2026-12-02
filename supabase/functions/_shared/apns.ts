// Apple Push (APNs) ile Canlı Etkinlik güncellemesi: kilit ekranındaki uçuş kartı uygulama kapalıyken de güncellenir.
// Expo Push Canlı Etkinlik göndermediği için doğrudan APNs kullanılır. Sırlar: APNS_KEY (.p8 içeriği), APNS_KEY_ID,
// APNS_TEAM_ID, isteğe bağlı APNS_BUNDLE_ID. Tanımlı değilse hiçbir şey gönderilmez.

export type ApnsConfig = { key: string; keyId: string; teamId: string; bundleId: string; host: string };

export function apnsConfig(env: (name: string) => string | undefined): ApnsConfig | null {
  const key = env('APNS_KEY')?.trim();
  const keyId = env('APNS_KEY_ID')?.trim();
  const teamId = env('APNS_TEAM_ID')?.trim();
  if (!key || !keyId || !teamId || !/^[A-Z0-9]{10}$/.test(keyId) || !/^[A-Z0-9]{10}$/.test(teamId)) return null;
  return { key, keyId, teamId, bundleId: env('APNS_BUNDLE_ID')?.trim() || 'com.akturangroup.yola', host: env('APNS_HOST')?.trim() || 'https://api.push.apple.com' };
}

const b64url = (bytes: Uint8Array | string) =>
  btoa(typeof bytes === 'string' ? bytes : String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

let cached: { jwt: string; at: number; keyId: string } | null = null;

/** APNs için ES256 imzalı kısa ömürlü JWT (50 dakika önbellek; Apple 20–60 dk arası yeniler). */
export async function apnsJwt(cfg: ApnsConfig, nowMs = Date.now()): Promise<string> {
  if (cached && cached.keyId === cfg.keyId && nowMs - cached.at < 50 * 60_000) return cached.jwt;
  const pem = cfg.key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: cfg.keyId }));
  const claims = b64url(JSON.stringify({ iss: cfg.teamId, iat: Math.floor(nowMs / 1000) }));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${claims}`)));
  const jwt = `${head}.${claims}.${b64url(sig)}`;
  cached = { jwt, at: nowMs, keyId: cfg.keyId };
  return jwt;
}

/** Canlı Etkinlik içeriği: expo-widgets ContentState biçimi { name, props: JSON metni }. */
export function liveActivityPayload(name: string, props: unknown, opts: { event: 'update' | 'end'; nowMs: number; staleMs?: number | null }) {
  return {
    aps: {
      timestamp: Math.floor(opts.nowMs / 1000),
      event: opts.event,
      'content-state': { name, props: JSON.stringify(props) },
      ...(opts.staleMs ? { 'stale-date': Math.floor(opts.staleMs / 1000) } : {}),
      ...(opts.event === 'end' ? { 'dismissal-date': Math.floor(opts.nowMs / 1000) + 3600 } : {}),
    },
  };
}

/** Gönderir; "ok", "gone" (token geçersiz: silinmeli) ya da "error". */
export async function sendLiveActivity(cfg: ApnsConfig, token: string, payload: unknown, fetchImpl: typeof fetch = fetch): Promise<'ok' | 'gone' | 'error'> {
  try {
    const res = await fetchImpl(`${cfg.host}/3/device/${token}`, {
      method: 'POST',
      headers: {
        authorization: `bearer ${await apnsJwt(cfg)}`,
        'apns-push-type': 'liveactivity',
        'apns-topic': `${cfg.bundleId}.push-type.liveactivity`,
        'apns-priority': '10',
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return 'ok';
    const reason = ((await res.json().catch(() => ({}))) as { reason?: string }).reason ?? String(res.status);
    if (res.status === 410 || reason === 'BadDeviceToken' || reason === 'Unregistered') return 'gone';
    console.error('apns: live activity failed', res.status, reason);
    return 'error';
  } catch (e) {
    console.error('apns: request failed', String(e).slice(0, 120));
    return 'error';
  }
}
