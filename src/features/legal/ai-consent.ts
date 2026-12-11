import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Yapay zeka veri izni (App Store 5.1.2(i)): kullanıcı verisi üçüncü taraf AI'a (Google Gemini)
 * gitmeden önce açıkça izin istenir. "granted" kalıcıdır; Profil'den geri alınabilir.
 * "Şimdi değil" kalıcı bir ret değildir: kullanıcı bir AI özelliğine her dokunduğunda yeniden sorulur.
 */
export type AiConsentStatus = 'unknown' | 'granted' | 'denied';

/** Gemini'ye kullanıcı verisi gönderen sunucu fonksiyonları. */
const AI_FUNCTIONS = new Set(['generate-itinerary', 'replan', 'parse-document', 'travel-info', 'city']);
/** "translate" fonksiyonunda yalnızca fotoğraf modları Gemini kullanır (metin ve ses Cloud Translation). */
const AI_TRANSLATE_MODES = new Set(['image', 'identify']);

export function needsAiConsent(functionName: string, body: unknown): boolean {
  if (AI_FUNCTIONS.has(functionName)) return true;
  if (functionName === 'translate') {
    const mode = body && typeof body === 'object' ? (body as { mode?: unknown }).mode : undefined;
    return typeof mode === 'string' && AI_TRANSLATE_MODES.has(mode);
  }
  return false;
}

/** Kullanıcı izin vermediğinde AI çağrısı yerine dönen hata. Ekranlar bunu "ai_consent" koduyla gösterir. */
export class AiConsentDeclinedError extends Error {
  readonly code = 'ai_consent' as const;
  constructor() {
    super('ai_consent');
    this.name = 'AiConsentDeclinedError';
  }
}

export const isAiConsentDeclined = (e: unknown): e is AiConsentDeclinedError => e instanceof AiConsentDeclinedError;

type AiConsentState = {
  status: AiConsentStatus;
  /** İzin penceresi açık mı (kalıcı değil). */
  prompting: boolean;
  setStatus: (status: AiConsentStatus) => void;
};

export const useAiConsentStore = create<AiConsentState>()(
  persist(
    (set) => ({
      status: 'unknown',
      prompting: false,
      setStatus: (status) => set({ status }),
    }),
    {
      name: 'yola.ai-consent.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ status: s.status }),
    },
  ),
);

let waiters: ((granted: boolean) => void)[] = [];

/** İzin penceresindeki cevap: bekleyen bütün AI çağrılarını sonuçlandırır. */
export function answerAiConsent(granted: boolean) {
  useAiConsentStore.setState({ status: granted ? 'granted' : 'denied', prompting: false });
  const pending = waiters;
  waiters = [];
  pending.forEach((resolve) => resolve(granted));
}

async function hydrated() {
  const { persist: p } = useAiConsentStore;
  if (p.hasHydrated()) return;
  await new Promise<void>((resolve) => {
    const off = p.onFinishHydration(() => {
      off();
      resolve();
    });
  });
}

/**
 * İzin verildiyse hemen true döner. Verilmediyse izin penceresini açar ve kullanıcının cevabını bekler.
 * Aynı anda gelen birden çok AI çağrısı tek pencereyi paylaşır.
 */
export async function ensureAiConsent(): Promise<boolean> {
  await hydrated();
  if (useAiConsentStore.getState().status === 'granted') return true;
  return new Promise<boolean>((resolve) => {
    waiters.push(resolve);
    useAiConsentStore.setState({ prompting: true });
  });
}
