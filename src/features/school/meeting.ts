// Okul gezisinde günlük buluşma saati: grup bilgisindeki serbest metinden ("08:30", "her sabah 8.30") saat okunur
// ve seyahatin her günü için bir "buluşma" durağı üretilir. Saf mantık (testlenebilir); saatler telefonun yerel saati.

export type MeetingTime = { h: number; m: number };

/** Metindeki ilk geçerli saati okur ("08:30", "8.30", "8:05'te"); yoksa null. */
export function parseMeetingTime(text: string | null | undefined): MeetingTime | null {
  const match = /(?:^|\D)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/.exec(text ?? '');
  return match ? { h: Number(match[1]), m: Number(match[2]) } : null;
}

/** Buluşma durağının süresi: saatinden bu kadar sonra "geçti" sayılır. */
export const MEETING_MS = 10 * 60_000;

export type MeetingStop = { id: string; status: 'planned'; starts_at: string; ends_at: string; timezone: null; title: string; place_name: string | null };

/**
 * Verilen günler (YYYY-MM-DD) için buluşma durakları. Canlı Etkinlik ve hatırlatmalar bunları programın
 * diğer duraklarıyla aynı şekilde kullanır.
 */
export function meetingStops(dates: readonly string[], time: MeetingTime | null, title: string, place: string | null): MeetingStop[] {
  if (!time) return [];
  return dates
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .map((d) => {
      const [y, mo, day] = d.split('-').map(Number);
      const at = new Date(y, mo - 1, day, time.h, time.m, 0, 0);
      return {
        id: `meeting:${d}`,
        status: 'planned' as const,
        starts_at: at.toISOString(),
        ends_at: new Date(at.getTime() + MEETING_MS).toISOString(),
        timezone: null,
        title,
        place_name: place?.trim() || null,
      };
    });
}

/** Seyahatin günleri (YYYY-MM-DD), en fazla `max` gün; tarih yoksa ya da ters ise boş. */
export function tripDates(start: string | null | undefined, end: string | null | undefined, max = 31): string[] {
  if (!start || !end || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end < start) return [];
  const out: string[] = [];
  for (let t = Date.parse(`${start}T00:00:00Z`); out.length < max; t += 86_400_000) {
    const d = new Date(t).toISOString().slice(0, 10);
    if (d > end) break;
    out.push(d);
  }
  return out;
}
