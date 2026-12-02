// Bildirim tercihleri (telefon ve sunucu ortak, saf mantık): kategori aç/kapat, sessiz saatler ve Canlı Etkinlikler.
// Uçuş, yolculuk ve program uyarıları zamana bağlıdır; sessiz saatlerde de gelir (kapatılırsa gelmez).

export const NOTIFY_CATEGORIES = ['flights', 'travel', 'program', 'morning', 'journal', 'prices', 'social', 'documents', 'liveActivity'] as const;
export type NotifyCategory = (typeof NOTIFY_CATEGORIES)[number];

/** Sessiz saatlerden etkilenmeyen, kaçırılırsa zarar doğuran uyarılar. */
export const URGENT: readonly NotifyCategory[] = ['flights', 'travel', 'program'];

export type QuietHours = { enabled: boolean; start: string; end: string };
export type NotifyPrefs = { off: NotifyCategory[]; quiet: QuietHours; tz: string | null };

export const DEFAULT_PREFS: NotifyPrefs = { off: [], quiet: { enabled: false, start: '22:00', end: '07:30' }, tz: null };

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Veritabanından / depodan gelen değeri güvenli tercihe çevirir (bilinmeyenler atılır). */
export function normalizePrefs(raw: unknown): NotifyPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const q = (r.quiet && typeof r.quiet === 'object' ? r.quiet : {}) as Record<string, unknown>;
  const off = Array.isArray(r.off) ? [...new Set(r.off.filter((c): c is NotifyCategory => NOTIFY_CATEGORIES.includes(c as NotifyCategory)))] : [];
  return {
    off,
    quiet: {
      enabled: q.enabled === true,
      start: typeof q.start === 'string' && HHMM.test(q.start) ? q.start : DEFAULT_PREFS.quiet.start,
      end: typeof q.end === 'string' && HHMM.test(q.end) ? q.end : DEFAULT_PREFS.quiet.end,
    },
    tz: typeof r.tz === 'string' && r.tz.length <= 64 && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(r.tz) ? r.tz : null,
  };
}

/** Anın, tercihteki saat dilimine göre "SS:DD"si (dilim yoksa telefonun / sunucunun yerel saati). */
function localHHMM(at: Date, tz: string | null): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, ...(tz ? { timeZone: tz } : {}) }).format(at);
  } catch {
    return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  }
}

/** Sessiz saat içinde mi? Gece yarısını aşan aralık (22:00–07:30) da desteklenir. */
export function inQuietHours(prefs: NotifyPrefs, at: Date): boolean {
  if (!prefs.quiet.enabled || prefs.quiet.start === prefs.quiet.end) return false;
  const t = localHHMM(at, prefs.tz);
  const { start, end } = prefs.quiet;
  return start < end ? t >= start && t < end : t >= start || t < end;
}

/** Bu kategorideki bildirim bu anda gönderilebilir / kurulabilir mi? */
export function allowsNotification(prefs: NotifyPrefs, category: NotifyCategory, at: Date): boolean {
  if (prefs.off.includes(category)) return false;
  if (category === 'liveActivity') return true;
  return URGENT.includes(category) || !inQuietHours(prefs, at);
}
