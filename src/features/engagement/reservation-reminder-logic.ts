// Rezervasyonlardan yolculuk hatırlatmaları (saf mantık): uçuşta online check-in açıldı (24 sa önce) ve havalimanına
// çıkma vakti; tren/otobüs/feribotta kalkıştan 30 dk önce; otelde çıkış günü sabahı.

export type RemindReservation = {
  id: string;
  trip_id: string;
  type: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  start_timezone: string | null;
  end_timezone: string | null;
  origin_name: string | null;
  origin_code: string | null;
  is_cancelled?: boolean;
};

export type ReservationReminder = {
  key: string;
  kind: 'checkin' | 'leaveAirport' | 'departure' | 'checkout';
  at: Date;
  reservation: RemindReservation;
};

/** Havalimanında kalkıştan ne kadar önce olunmalı (dk) ve oraya yol için bırakılan pay (dk). */
export const AIRPORT_BEFORE_MIN = 150;
export const AIRPORT_TRAVEL_MIN = 45;
export const DEPARTURE_BEFORE_MIN = 30;
/** Otel çıkışı hatırlatma saati (otelin yerel saati); çıkış bundan erkense hatırlatma yok. */
export const CHECKOUT_HOUR = 8;

/** Bir anın verilen saat dilimindeki yerel tarih/saati: [YYYY-MM-DD, saat]. */
function localParts(iso: string, tz: string | null): [string, number] {
  const d = new Date(iso);
  try {
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz ?? 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(d);
    const g = (t: string) => f.find((p) => p.type === t)?.value ?? '';
    return [`${g('year')}-${g('month')}-${g('day')}`, Number(g('hour')) % 24];
  } catch {
    return [iso.slice(0, 10), d.getUTCHours()];
  }
}

/** Yerel saatteki bir anı (dilimdeki YYYY-MM-DD HH:00) UTC'ye çevirir. */
function zonedHour(date: string, hour: number, tz: string | null): Date {
  const guess = Date.parse(`${date}T${String(hour).padStart(2, '0')}:00:00Z`);
  try {
    const [, h] = localParts(new Date(guess).toISOString(), tz);
    const [d] = localParts(new Date(guess).toISOString(), tz);
    const shiftDays = d === date ? 0 : d > date ? 24 : -24;
    return new Date(guess - (h + shiftDays - hour) * 3_600_000);
  } catch {
    return new Date(guess);
  }
}

export function reservationReminders(list: readonly RemindReservation[], nowMs: number, limit = 20): ReservationReminder[] {
  const out: ReservationReminder[] = [];
  const push = (kind: ReservationReminder['kind'], at: Date, r: RemindReservation) => {
    if (at.getTime() > nowMs) out.push({ key: `${kind}:${r.id}`, kind, at, reservation: r });
  };
  for (const r of list) {
    if (r.is_cancelled) continue;
    const start = Date.parse(r.starts_at);
    if (!Number.isFinite(start)) continue;
    if (r.type === 'flight') {
      push('checkin', new Date(start - 24 * 3_600_000), r);
      push('leaveAirport', new Date(start - (AIRPORT_BEFORE_MIN + AIRPORT_TRAVEL_MIN) * 60_000), r);
    } else if (r.type === 'train' || r.type === 'bus' || r.type === 'ferry') {
      push('departure', new Date(start - DEPARTURE_BEFORE_MIN * 60_000), r);
    } else if (r.type === 'hotel' && r.ends_at) {
      const tz = r.end_timezone ?? r.start_timezone;
      const [day, hour] = localParts(r.ends_at, tz);
      if (hour > CHECKOUT_HOUR) push('checkout', zonedHour(day, CHECKOUT_HOUR, tz), r);
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, limit);
}
