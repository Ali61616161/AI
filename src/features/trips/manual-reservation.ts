// Elle rezervasyon ekleme (otel, uçuş, tren, otobüs, feribot, etkinlik, diğer): formdan veritabanı satırı. Saf mantık.
import { localToUtcIso } from '../../../supabase/functions/_shared/documents.ts';

export const MANUAL_TYPES = ['hotel', 'flight', 'train', 'bus', 'ferry', 'event', 'other'] as const;
export type ManualType = (typeof MANUAL_TYPES)[number];

export type ManualInput = {
  type: ManualType;
  title: string;
  address: string;
  /** YYYY-MM-DD ve HH:MM (yerel saat; boşsa otelde 15:00, diğerlerinde 09:00). */
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  from: string;
  to: string;
  reference: string;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Formun eksiği: ilk hata anahtarı ya da null. */
export function manualError(v: ManualInput): 'title' | 'start' | 'end' | null {
  if (!v.title.trim()) return 'title';
  if (!DATE.test(v.startDate) || (v.startTime && !TIME.test(v.startTime))) return 'start';
  if (v.endDate && (!DATE.test(v.endDate) || (v.endTime && !TIME.test(v.endTime)))) return 'end';
  const end = v.endDate ? `${v.endDate}T${v.endTime || (v.type === 'hotel' ? '11:00' : '23:59')}` : null;
  if (end && end < `${v.startDate}T${v.startTime || '00:00'}`) return 'end';
  return null;
}

/** Satır; saatler seyahatin saat dilimine göre (bilinmiyorsa null: UTC kabul edilir). */
export function manualReservationRow(v: ManualInput, tripId: string, timeZone: string | null) {
  const startTime = v.startTime || (v.type === 'hotel' ? '15:00' : '09:00');
  // Otelde çıkış tarihi verilmediyse ertesi gün 11:00 varsayılır.
  const endDate = v.endDate || (v.type === 'hotel' ? new Date(Date.parse(`${v.startDate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : '');
  const endTime = v.endTime || (v.type === 'hotel' ? '11:00' : '');
  const travel = v.type === 'flight' || v.type === 'train' || v.type === 'bus' || v.type === 'ferry';
  return {
    trip_id: tripId,
    type: v.type,
    title: v.title.trim().slice(0, 200),
    address: v.address.trim().slice(0, 300) || null,
    starts_at: localToUtcIso(`${v.startDate}T${startTime}`, timeZone),
    ends_at: endDate && endTime ? localToUtcIso(`${endDate}T${endTime}`, timeZone) : null,
    start_timezone: timeZone,
    end_timezone: timeZone,
    origin_name: travel ? v.from.trim().slice(0, 120) || null : null,
    destination_name: travel ? v.to.trim().slice(0, 120) || null : null,
    reference_code: v.reference.trim().slice(0, 40) || null,
  };
}
