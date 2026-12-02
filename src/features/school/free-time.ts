// "Boş zamanım var": sıradaki programa kalan süre ve o süreye sığan yakın yerler (saf mantık).

/** Yürüme hızı (m/dk) ve bir yerde en az geçirilecek süre (dk). */
export const WALK_M_PER_MIN = 75;
export const MIN_STAY_MIN = 20;
/** Programa dönüşte bırakılan pay (dk). */
export const BUFFER_MIN = 10;

type Item = { id: string; title: string; place_name: string | null; starts_at: string | null; status: string; kind: string };

/** Şu andan sonraki ilk program kalemi (bugün ya da yarın sabah); yoksa null. */
export function nextProgram(items: readonly Item[], nowMs: number): { id: string; title: string; startsAt: string } | null {
  const next = items
    .filter((i) => i.starts_at && i.status === 'planned' && i.kind !== 'transport' && Date.parse(i.starts_at) > nowMs)
    .sort((a, b) => Date.parse(a.starts_at!) - Date.parse(b.starts_at!))[0];
  return next ? { id: next.id, title: next.place_name || next.title, startsAt: next.starts_at! } : null;
}

/** Boş dakika: sıradakine kalan süre (program yoksa null = sınırsız). */
export function freeMinutes(next: { startsAt: string } | null, nowMs: number): number | null {
  return next ? Math.max(0, Math.floor((Date.parse(next.startsAt) - nowMs) / 60_000)) : null;
}

export const walkMinutes = (distanceM: number) => Math.max(1, Math.ceil(distanceM / WALK_M_PER_MIN));

/**
 * Gidip, en az MIN_STAY_MIN kalıp, BUFFER_MIN payla dönülebilecek yer mi? Kalan dakika (orada geçirilebilecek süre)
 * ya da sığmıyorsa null. Program yoksa her yer sığar (yalnız yürüme süresine bakılır).
 */
export function spareAt(distanceM: number, free: number | null): number | null {
  const walk = walkMinutes(distanceM);
  if (free === null) return walk <= 30 ? Infinity : null;
  const spare = free - 2 * walk - BUFFER_MIN;
  return spare >= MIN_STAY_MIN ? spare : null;
}

/** Arama yarıçapı: boş zamanda gidip dönülebilecek en uzak mesafe (300 m – 1,5 km). */
export function searchRadius(free: number | null): number {
  if (free === null) return 1500;
  const oneWay = Math.max(0, (free - MIN_STAY_MIN - BUFFER_MIN) / 2) * WALK_M_PER_MIN;
  return Math.round(Math.min(1500, Math.max(300, oneWay)));
}

/** Programa dönme hatırlatması: sıradakinden (yürüme + pay) önce; geçmişte kalıyorsa null. */
export function returnReminderAt(next: { startsAt: string }, walkBackMin: number, nowMs: number): Date | null {
  const at = Date.parse(next.startsAt) - (walkBackMin + BUFFER_MIN) * 60_000;
  return at > nowMs + 60_000 ? new Date(at) : null;
}
