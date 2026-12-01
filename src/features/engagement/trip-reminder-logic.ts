// Seyahat hatırlatmalarının zamanları (saf fonksiyon). Yerel saatle: başlangıçtan bir gün önce 18:00
// (hazırlık), başlangıç günü 08:00 (iyi yolculuklar) ve seyahatin her akşamı 21:00 (günlüğe iki satır).

export type ReminderTrip = { id: string; start_date: string | null; end_date?: string | null; status?: string | null; city: string | null };
export type TripReminder = { tripId: string; kind: 'day_before' | 'start_day' | 'journal'; date: Date; city: string | null };

/** Akşam günlük hatırlatmasının saati (telefonun yerel saati). */
export const JOURNAL_HOUR = 21;
/** Uzun seyahatlerde en fazla bu kadar akşam hatırlatması kurulur (liste her açılışta yenilenir). */
const MAX_JOURNAL_DAYS = 14;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function tripReminderDates(trips: ReminderTrip[], now: number, limit = 22): TripReminder[] {
  const out: TripReminder[] = [];
  for (const t of trips) {
    if (!t.start_date || !ISO_DATE.test(t.start_date) || t.status === 'cancelled') continue;
    const [y, m, d] = t.start_date.split('-').map(Number);
    const dayBefore = new Date(y, m - 1, d - 1, 18, 0, 0);
    const startDay = new Date(y, m - 1, d, 8, 0, 0);
    if (dayBefore.getTime() > now) out.push({ tripId: t.id, kind: 'day_before', date: dayBefore, city: t.city });
    if (startDay.getTime() > now) out.push({ tripId: t.id, kind: 'start_day', date: startDay, city: t.city });
    if (t.end_date && ISO_DATE.test(t.end_date) && t.end_date >= t.start_date) {
      const [ey, em, ed] = t.end_date.split('-').map(Number);
      const last = new Date(ey, em - 1, ed, JOURNAL_HOUR, 0, 0).getTime();
      let added = 0;
      for (let i = 0; added < MAX_JOURNAL_DAYS; i++) {
        const evening = new Date(y, m - 1, d + i, JOURNAL_HOUR, 0, 0);
        if (evening.getTime() > last) break;
        if (evening.getTime() <= now) continue;
        out.push({ tripId: t.id, kind: 'journal', date: evening, city: t.city });
        added++;
      }
    }
  }
  // iOS en fazla 64 bekleyen bildirim tutar; belge hatırlatmalarına da yer kalsın.
  return out.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, limit);
}
