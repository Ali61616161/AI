// Kilit ekranında gösterilecek uçuş (saf mantık): şu an penceresinde olan ilk uçuş; biniş kartı aynı uçuş için ayrı
// kayıt olarak eklendiyse biniş saati, kapı ve terminal oradan alınır.
import { boardingIso, flightActivityWindow } from '../../../supabase/functions/_shared/flight-activity.ts';

export type FlightReservation = {
  id: string;
  type: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  start_timezone: string | null;
  origin_code: string | null;
  destination_code: string | null;
  origin_name: string | null;
  destination_name: string | null;
  details: unknown;
};

export type PickedFlight = { reservation: FlightReservation; number: string; route: string; boarding: string | null; gate: string | null; terminal: string | null };

const detail = (r: FlightReservation, key: string): string | null => {
  const v = (r.details as Record<string, unknown> | null)?.[key];
  return typeof v === 'string' && v.trim() ? v.trim() : null;
};
const norm = (n: string | null) => (n ? n.replace(/[\s-]/g, '').toUpperCase() : null);

export function pickActiveFlight(reservations: readonly FlightReservation[], nowMs: number): PickedFlight | null {
  const flights = reservations.filter((r) => r.type === 'flight').sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const r = flights.find((f) => flightActivityWindow(f.starts_at, f.ends_at, nowMs));
  if (!r) return null;
  const number = norm(detail(r, 'flight_number')) ?? r.title.split(' ')[0];
  const day = r.starts_at.slice(0, 10);
  // Aynı uçuşun bütün kayıtları (rezervasyon + biniş kartı): biniş saati, kapı ve terminal ilk bulunandan alınır.
  const same = flights.filter((f) => (norm(detail(f, 'flight_number')) ?? f.title.split(' ')[0]) === number && f.starts_at.slice(0, 10) === day);
  const first = (key: string) => same.map((f) => detail(f, key)).find((v) => v !== null) ?? null;
  const hhmm = first('boarding_time');
  const boarding = boardingIso(hhmm, r.starts_at, r.start_timezone);
  const from = r.origin_code ?? r.origin_name ?? '';
  const to = r.destination_code ?? r.destination_name ?? '';
  return {
    reservation: r,
    number,
    route: from && to ? `${from} → ${to}` : r.title,
    boarding,
    gate: first('gate'),
    terminal: first('terminal'),
  };
}
