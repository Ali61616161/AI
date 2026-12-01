// Okul / grup gezisi: programdaki her etkinlikten 15 dakika önce ve bir önceki akşam "yarınki program" bildirimi.
// Saf zamanlama mantığı ayrı (testlenebilir); bildirim kurma telefonda yerel olarak yapılır, sunucu gerekmez.

export type ProgramItem = { id: string; title: string; starts_at: string | null; place_name?: string | null };

export type Reminder = { key: string; at: Date; kind: 'before' | 'evening'; item: ProgramItem; count?: number };

export const BEFORE_MIN = 15;
/** Akşam özeti saati (telefonun yerel saati). */
export const EVENING_HOUR = 20;
/** iOS bir uygulamaya en fazla 64 bekleyen bildirim izni verir; diğer hatırlatmalara yer bırakılır. */
export const MAX_REMINDERS = 36;

function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Gelecekteki program öğeleri için hatırlatma zamanlarını üretir (en yakından başlayarak, en çok MAX_REMINDERS). */
export function programReminders(items: ProgramItem[], nowMs: number): Reminder[] {
  const upcoming = items
    .filter((i) => i.starts_at && Date.parse(i.starts_at) > nowMs)
    .sort((a, b) => Date.parse(a.starts_at!) - Date.parse(b.starts_at!));
  const out: Reminder[] = [];
  for (const item of upcoming) {
    const at = new Date(Date.parse(item.starts_at!) - BEFORE_MIN * 60_000);
    if (at.getTime() > nowMs) out.push({ key: `before:${item.id}`, at, kind: 'before', item });
  }
  // Her program günü için önceki akşam saat 20:00'de özet (o günün ilk etkinliği ve sayısı).
  const byDay = new Map<string, ProgramItem[]>();
  for (const item of upcoming) {
    const key = localDateKey(new Date(Date.parse(item.starts_at!)));
    byDay.set(key, [...(byDay.get(key) ?? []), item]);
  }
  for (const [, dayItems] of byDay) {
    const first = new Date(Date.parse(dayItems[0].starts_at!));
    const evening = new Date(first.getFullYear(), first.getMonth(), first.getDate() - 1, EVENING_HOUR, 0, 0, 0);
    if (evening.getTime() > nowMs) out.push({ key: `evening:${localDateKey(first)}`, at: evening, kind: 'evening', item: dayItems[0], count: dayItems.length });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_REMINDERS);
}
