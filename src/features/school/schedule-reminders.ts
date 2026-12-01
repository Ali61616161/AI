import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';
import { formatTime } from '@/lib/format';

import { programReminders, type ProgramItem } from './program-reminders';

const keyFor = (tripId: string) => `yola.programReminders.${tripId}`;
let queue: Promise<unknown> = Promise.resolve();

/**
 * Okul programı için yerel bildirimleri kurar (etkinlikten 15 dk önce + önceki akşam özet). Önceki kurulanlar iptal
 * edilir; izin yoksa bir kez sorar, verilmezse sessizce vazgeçer. Çağrılar sırayla çalışır (bildirimler ikilenmez).
 */
export function scheduleProgramReminders(tripId: string, items: (ProgramItem & { timezone: string | null })[]): Promise<boolean> {
  const run = queue.then(() => scheduleNow(tripId, items));
  queue = run.catch(() => undefined);
  return run;
}

async function scheduleNow(tripId: string, items: (ProgramItem & { timezone: string | null })[]): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return false;
  const previous: string[] = JSON.parse((await AsyncStorage.getItem(keyFor(tripId))) ?? '[]');
  await Promise.all(previous.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
  const zone = new Map(items.map((i) => [i.id, i.timezone]));
  const url = `/trip/${tripId}`;
  const ids: string[] = [];
  for (const r of programReminders(items, Date.now())) {
    const time = r.item.starts_at ? formatTime(r.item.starts_at, zone.get(r.item.id) ?? null) : '';
    const content =
      r.kind === 'before'
        ? { title: i18n.t('school.reminderTitle', { title: r.item.title }), body: r.item.place_name ?? i18n.t('school.reminderBody', { time }) }
        : { title: i18n.t('school.eveningTitle', { count: r.count ?? 1 }), body: i18n.t('school.eveningBody', { time, title: r.item.title }) };
    ids.push(await Notifications.scheduleNotificationAsync({ content: { ...content, data: { url } }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at } }));
  }
  await AsyncStorage.setItem(keyFor(tripId), JSON.stringify(ids));
  return true;
}
