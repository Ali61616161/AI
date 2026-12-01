// Sabah özeti bildirimi (saf mantık): seyahatin her sabahı 07:30'da o günün havası ve ilk programı.
// Bildirim içeriği kurulurken bilinen tahmine göre yazılır; uygulama her açıldığında yenilenir.

export const BRIEF_HOUR = 7;
export const BRIEF_MINUTE = 30;
/** Yağmur olasılığı bu yüzde ve üstündeyse "şemsiye al" denir. */
export const RAIN_ALERT = 50;

type BriefItem = { title: string; starts_at: string | null; place_name: string | null; status: string; kind: string; category?: string | null };
type BriefDay = { date: string; city: string | null; plan_items: readonly BriefItem[] };
type BriefWeather = { date: string; max: number | null; min: number | null; description: string | null; rainChance: number | null };

export type MorningBrief = {
  date: string;
  at: Date;
  city: string | null;
  weather: { max: number | null; min: number | null; description: string | null; rain: boolean } | null;
  first: { title: string; startsAt: string } | null;
  count: number;
};

/** Önümüzdeki (en fazla `max`) seyahat sabahları için özet; ne hava ne de program varsa o gün atlanır. */
export function morningBriefs(days: readonly BriefDay[], forecast: readonly BriefWeather[], nowMs: number, max = 5): MorningBrief[] {
  const out: MorningBrief[] = [];
  for (const d of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) continue;
    const [y, m, day] = d.date.split('-').map(Number);
    const at = new Date(y, m - 1, day, BRIEF_HOUR, BRIEF_MINUTE, 0, 0);
    if (at.getTime() <= nowMs) continue;
    const items = d.plan_items
      .filter((i) => i.starts_at && i.status === 'planned' && i.kind !== 'transport' && i.category !== 'check_out')
      .sort((a, b) => a.starts_at!.localeCompare(b.starts_at!));
    const w = forecast.find((f) => f.date === d.date);
    if (!items.length && !w) continue;
    out.push({
      date: d.date,
      at,
      city: d.city,
      weather: w ? { max: w.max, min: w.min, description: w.description, rain: (w.rainChance ?? 0) >= RAIN_ALERT } : null,
      first: items[0] ? { title: items[0].place_name || items[0].title, startsAt: items[0].starts_at! } : null,
      count: items.length,
    });
    if (out.length >= max) break;
  }
  return out;
}
