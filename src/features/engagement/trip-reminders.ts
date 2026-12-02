import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import i18n from '@/i18n';

import { scheduleLocal } from '@/features/notifications/schedule';
import { formatTime } from '@/lib/format';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

import { AIRPORT_BEFORE_MIN, reservationReminders, type RemindReservation } from './reservation-reminder-logic';
import { tripReminderDates, type ReminderTrip } from './trip-reminder-logic';

/** Önümüzdeki 14 günün rezervasyonları (yalnızca üyesi olunan seyahatler; RLS). */
async function upcomingReservations(): Promise<RemindReservation[]> {
  if (!isSupabaseConfigured()) return [];
  const now = Date.now();
  const { data } = await getSupabase()
    .from('reservations')
    .select('id, trip_id, type, title, starts_at, ends_at, start_timezone, end_timezone, origin_name, origin_code, is_cancelled')
    .eq('is_cancelled', false)
    .gte('starts_at', new Date(now - 30 * 86_400_000).toISOString())
    .lte('starts_at', new Date(now + 14 * 86_400_000).toISOString())
    .limit(60);
  return (data ?? []) as RemindReservation[];
}

const KEY = 'yola.tripReminders';

/**
 * Seyahat öncesi hatırlatmaları yeniden kurar (önceki planlananlar iptal edilir).
 * Bildirim izni yoksa sessizce vazgeçer; izin ilk seyahat oluşturulunca istenir.
 */
export async function scheduleTripReminders(trips: ReminderTrip[]): Promise<void> {
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;
  const previous: string[] = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
  await Promise.all(previous.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
  const ids: string[] = [];
  for (const r of tripReminderDates(trips, Date.now())) {
    const city = r.city ?? i18n.t('engagement.tripReminder.yourTrip');
    const id = await scheduleLocal(
      r.kind === 'journal' ? 'journal' : 'travel',
      {
        title: i18n.t(`engagement.tripReminder.${r.kind}.title`, { city }),
        body: i18n.t(`engagement.tripReminder.${r.kind}.body`, { city }),
        data: { url: r.kind === 'journal' ? `/trip-journal?tripId=${r.tripId}` : `/trip/${r.tripId}` },
      },
      r.date,
    );
    if (id) ids.push(id);
  }
  // Rezervasyon hatırlatmaları: check-in açıldı, havalimanına çık, tren/otobüs/feribot kalkışı, otel çıkışı.
  for (const r of reservationReminders(await upcomingReservations(), Date.now(), 12)) {
    const res = r.reservation;
    const tz = r.kind === 'checkout' ? (res.end_timezone ?? res.start_timezone) : res.start_timezone;
    const time = formatTime(r.kind === 'checkout' && res.ends_at ? res.ends_at : res.starts_at, tz);
    const by = formatTime(new Date(Date.parse(res.starts_at) - AIRPORT_BEFORE_MIN * 60_000).toISOString(), res.start_timezone);
    const from = res.origin_name ? ` · ${res.origin_name}` : '';
    const id = await scheduleLocal(
      'travel',
      {
        title: i18n.t(`engagement.reservation.${r.kind}.title`, { title: res.title }),
        body: i18n.t(`engagement.reservation.${r.kind}.body`, { title: res.title, time, by, from }),
        data: { url: `/trip/${res.trip_id}` },
      },
      r.at,
    );
    if (id) ids.push(id);
  }
  await AsyncStorage.setItem(KEY, JSON.stringify(ids));
}
