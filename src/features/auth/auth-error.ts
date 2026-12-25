import { isNetworkError } from '../../lib/network-error.ts';

export type AuthErrorKind = 'network' | 'rate_limited' | 'other';

/** Kod yeniden istenebilene kadar geçen süre (Supabase aynı adrese dakikada bir kod yollar). */
export const RESEND_SECONDS = 60;

/**
 * Supabase giriş hatasını kullanıcıya anlatılabilecek türe indirger: internet yokken "şifre hatalı" ya da
 * sunucunun ham İngilizce metni gösterilmesin.
 */
export function authErrorKind(error: unknown): AuthErrorKind {
  const e = (error ?? {}) as { name?: string; status?: number; code?: string };
  if (e.status === 429 || e.code?.startsWith('over_')) return 'rate_limited';
  // Bağlantı kurulamadıysa supabase-js AuthRetryableFetchError (status 0) döner; geçici sunucu hataları (502-504) da böyledir.
  if (e.name === 'AuthRetryableFetchError' || e.status === 0 || isNetworkError(error)) return 'network';
  return 'other';
}
