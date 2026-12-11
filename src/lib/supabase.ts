import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { AiConsentDeclinedError, ensureAiConsent, needsAiConsent } from '@/features/legal/ai-consent';
import type { Database } from '@/types/database';

import { secureSessionStorage } from './secure-session-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient<Database> | null = null;

/** Ortam değişkenleri girilmemişse uygulama "misafir modunda" çalışır. */
export function isSupabaseConfigured(): boolean {
  return Boolean(url && publishableKey);
}

/**
 * Supabase istemcisini ilk kullanımda oluşturur. Ortam değişkenleri eksikse
 * uygulama açılışta çökmez; yalnızca Supabase gerçekten kullanıldığında net bir hata verir.
 *
 * Not: Uygulamaya sadece "publishable" anahtar konur. AI ve Places API anahtarları
 * asla burada değil, Supabase Edge Functions içinde tutulur.
 */
export function getSupabase(): SupabaseClient<Database> {
  if (client) return client;
  if (!url || !publishableKey) {
    throw new Error(
      'Supabase ayarları eksik: .env.local dosyasına EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ekleyin.',
    );
  }

  client = createClient<Database>(url, publishableKey, {
    auth: {
      storage: Platform.OS === 'web' ? undefined : secureSessionStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // Google ile girişte dönüş kodu oturuma çevrilir (PKCE); e-posta koduyla girişi etkilemez.
      flowType: 'pkce',
    },
  });

  // Kullanıcı verisini Google Gemini'ye gönderen çağrılardan önce açık izin istenir (App Store 5.1.2(i)).
  // Tek noktada yapılır ki yeni bir AI özelliği izni atlayamasın.
  const functions = client.functions;
  const invoke = functions.invoke.bind(functions);
  functions.invoke = (async (name: string, options?: Parameters<typeof invoke>[1]) => {
    if (needsAiConsent(name, options?.body) && !(await ensureAiConsent())) {
      return { data: null, error: new AiConsentDeclinedError(), response: undefined };
    }
    return invoke(name, options);
  }) as typeof functions.invoke;

  // Oturum yenileme sadece uygulama ön plandayken çalışsın.
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') client?.auth.startAutoRefresh();
      else client?.auth.stopAutoRefresh();
    });
  }

  return client;
}
