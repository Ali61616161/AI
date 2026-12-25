export type TripListState = 'loading' | 'failed' | 'ready';

/**
 * Seyahat listesi ekranlarının ne göstereceği. Kayıtlı liste varsa hep "ready" (çevrimdışı kullanım).
 * Liste hiç yokken hata ya da bağlantı beklemesi "failed" sayılır; yoksa ekran "hiç seyahatin yok" der ve
 * kullanıcı seyahatlerini silinmiş sanır. Misafirde sorgu hiç çalışmaz (idle): boş liste gibi "ready".
 */
export function tripListState(q: { data: unknown; isError: boolean; fetchStatus: 'fetching' | 'paused' | 'idle' }): TripListState {
  if (q.data !== undefined) return 'ready';
  if (q.fetchStatus === 'fetching') return 'loading';
  return q.isError || q.fetchStatus === 'paused' ? 'failed' : 'ready';
}
