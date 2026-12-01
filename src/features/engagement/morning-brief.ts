import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { useTripWeather } from '@/features/places/api';
import { tripDates } from '@/features/school/meeting';
import { useActivePlan, useTrips } from '@/features/trips/queries';
import { pickWidgetTrip } from '@/features/widget/build-widget-timeline';
import { daysUntil, formatTime } from '@/lib/format';

import { morningBriefs } from './morning-brief-logic';

const KEY = 'yola.morningBriefs';
/** Seyahatten en çok bu kadar gün önce kurulmaya başlar (hava tahmini zaten ~5 gün ileri). */
const LEAD_DAYS = 5;
let queue: Promise<unknown> = Promise.resolve();

/**
 * Seyahat sabahları 07:30'da "Günaydın" özeti: hava, şemsiye uyarısı ve günün ilk programı. Uygulama her açılışta
 * ve plan/hava değişince yeniden kurar; bildirim izni yoksa sessizce vazgeçer (izin seyahat kurarken istenir).
 */
export function useMorningBriefs() {
  const { t } = useTranslation();
  const { data: trips } = useTrips();
  const trip = pickWidgetTrip(trips);
  const soon = Boolean(trip?.start_date && daysUntil(trip.start_date) <= LEAD_DAYS);
  const { data: plan } = useActivePlan(soon ? trip?.id : undefined);
  const { data: weather } = useTripWeather(soon ? trip?.id : undefined);

  useEffect(() => {
    if (Platform.OS === 'web' || trips === undefined) return;
    const byDate = new Map((plan?.day_plans ?? []).map((d) => [d.date, d]));
    const city = trip?.trip_destinations[0]?.city ?? null;
    const days = soon && trip ? tripDates(trip.start_date, trip.end_date).map((date) => byDate.get(date) ?? { date, city, plan_items: [] }) : [];
    const briefs = morningBriefs(days, weather?.days ?? [], Date.now());
    const zone = plan?.day_plans.flatMap((d) => d.plan_items).find((i) => i.timezone)?.timezone ?? null;
    const run = async () => {
      const permission = await Notifications.getPermissionsAsync();
      if (!permission.granted) return;
      const previous: string[] = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
      await Promise.all(previous.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
      const ids: string[] = [];
      for (const b of briefs) {
        const parts = [
          b.weather ? t('morningBrief.weather', { max: b.weather.max ?? '–', min: b.weather.min ?? '–', description: b.weather.description ?? '' }).trim() : null,
          b.weather?.rain ? t('morningBrief.umbrella') : null,
          b.first ? t('morningBrief.first', { time: formatTime(b.first.startsAt, zone), title: b.first.title }) : null,
        ].filter(Boolean);
        ids.push(
          await Notifications.scheduleNotificationAsync({
            content: { title: t('morningBrief.title', { city: b.city ?? city ?? '' }), body: parts.join(' '), data: { url: `/trip/${trip!.id}` } },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: b.at },
          }),
        );
      }
      await AsyncStorage.setItem(KEY, JSON.stringify(ids));
    };
    queue = queue.then(run).catch(() => undefined);
  }, [t, trips, trip, soon, plan, weather]);
}
