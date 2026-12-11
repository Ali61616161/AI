// Apple ile giriş yapmış bir hesap silinirken Apple'daki yetkiyi de geri alır (App Store 5.1.1(v), Apple
// TN3194). Uygulama silme anında Apple'dan yeni bir "authorization code" alır (5 dakika geçerli); sunucu bu
// kodu Apple'da belirteçe çevirir ve /auth/revoke ile iptal eder. Böylece yenileme belirteci saklanmaz.
//
// Sırlar: APPLE_SIGNIN_KEY (.p8 içeriği; "Sign in with Apple" açık bir anahtar), APPLE_SIGNIN_KEY_ID,
// APPLE_TEAM_ID, isteğe bağlı APPLE_CLIENT_ID (varsayılan uygulama kimliği). Tanımlı değilse iptal yapılmaz,
// hesap yine silinir ve günlüğe uyarı yazılır.

export type AppleConfig = { key: string; keyId: string; teamId: string; clientId: string; host: string };

export type RevokeResult = 'revoked' | 'exchange_failed' | 'revoke_failed';

const ID = /^[A-Z0-9]{10}$/;

export function appleConfig(env: (name: string) => string | undefined): AppleConfig | null {
  const key = env('APPLE_SIGNIN_KEY')?.trim();
  const keyId = env('APPLE_SIGNIN_KEY_ID')?.trim();
  const teamId = env('APPLE_TEAM_ID')?.trim();
  if (!key || !keyId || !teamId || !ID.test(keyId) || !ID.test(teamId)) return null;
  return { key, keyId, teamId, clientId: env('APPLE_CLIENT_ID')?.trim() || 'com.akturangroup.yola', host: env('APPLE_ID_HOST')?.trim() || 'https://appleid.apple.com' };
}

const b64url = (bytes: Uint8Array | string) =>
  btoa(typeof bytes === 'string' ? bytes : String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Apple'ın istediği "client_secret": ES256 imzalı, 5 dakikalık JWT. */
export async function appleClientSecret(cfg: AppleConfig, nowMs = Date.now()): Promise<string> {
  const pem = cfg.key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const iat = Math.floor(nowMs / 1000);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: cfg.keyId }));
  const claims = b64url(JSON.stringify({ iss: cfg.teamId, iat, exp: iat + 300, aud: 'https://appleid.apple.com', sub: cfg.clientId }));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${claims}`)));
  return `${head}.${claims}.${b64url(sig)}`;
}

/** Yetki kodunu belirtece çevirir ve iptal eder. Hata ayrıntısı (belirteç dahil) günlüğe yazılmaz. */
export async function revokeAppleAuthorization(cfg: AppleConfig, authorizationCode: string, fetchImpl: typeof fetch = fetch, nowMs = Date.now()): Promise<RevokeResult> {
  const secret = await appleClientSecret(cfg, nowMs);
  const form = (fields: Record<string, string>) => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(),
  });

  let token: string | undefined;
  let hint: 'refresh_token' | 'access_token' = 'refresh_token';
  try {
    const res = await fetchImpl(`${cfg.host}/auth/token`, form({ client_id: cfg.clientId, client_secret: secret, code: authorizationCode, grant_type: 'authorization_code' }));
    if (!res.ok) return 'exchange_failed';
    const data = (await res.json()) as { refresh_token?: string; access_token?: string };
    token = data.refresh_token;
    if (!token && data.access_token) {
      token = data.access_token;
      hint = 'access_token';
    }
  } catch {
    return 'exchange_failed';
  }
  if (!token) return 'exchange_failed';

  try {
    const res = await fetchImpl(`${cfg.host}/auth/revoke`, form({ client_id: cfg.clientId, client_secret: secret, token, token_type_hint: hint }));
    return res.ok ? 'revoked' : 'revoke_failed';
  } catch {
    return 'revoke_failed';
  }
}

/** Kullanıcının Apple ile bağlı bir kimliği var mı (Supabase kullanıcı kaydından). */
export function hasAppleIdentity(user: { app_metadata?: { providers?: unknown; provider?: unknown }; identities?: { provider?: string }[] | null }): boolean {
  const providers = Array.isArray(user.app_metadata?.providers) ? user.app_metadata.providers : [];
  if (providers.includes('apple') || user.app_metadata?.provider === 'apple') return true;
  return (user.identities ?? []).some((i) => i.provider === 'apple');
}
