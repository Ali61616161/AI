import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { allowsNotification, type NotifyCategory } from '../../../supabase/functions/_shared/notify-prefs.ts';
import { useNotifyPrefs } from './prefs-store';

type Content = { title: string; body: string; data?: Record<string, unknown> };

/**
 * Yerel bildirimi tercihlere göre kurar: kategori kapalıysa ya da (acil olmayan) bildirim sessiz saate denk geliyorsa
 * kurulmaz ve null döner. Kategori bildirimin verisine yazılır; tercih değişince kurulu olanlar ayıklanabilir.
 */
export async function scheduleLocal(category: NotifyCategory, content: Content, date: Date): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (!allowsNotification(useNotifyPrefs.getState().prefs, category, date)) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title: content.title, body: content.body, data: { ...(content.data ?? {}), category } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
  });
}

/** Hemen gösterilen yerel bildirim (ör. uygulama açıkken öğrenilen rötar); tercihe uymuyorsa gösterilmez. */
export async function presentLocal(category: NotifyCategory, content: Content): Promise<void> {
  if (Platform.OS === 'web' || !allowsNotification(useNotifyPrefs.getState().prefs, category, new Date())) return;
  await Notifications.scheduleNotificationAsync({ content: { title: content.title, body: content.body, data: { ...(content.data ?? {}), category } }, trigger: null });
}

/** Tercih değişince: kurulu bildirimlerden artık izin verilmeyenler iptal edilir (açılanlar bir sonraki kurulumda gelir). */
export async function pruneScheduled(): Promise<void> {
  if (Platform.OS === 'web') return;
  const prefs = useNotifyPrefs.getState().prefs;
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all.map((n) => {
      const category = n.content.data?.category as NotifyCategory | undefined;
      const trigger = n.trigger as { value?: number; date?: number } | null;
      const at = new Date(trigger?.value ?? trigger?.date ?? Date.now());
      return category && !allowsNotification(prefs, category, at) ? Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined) : undefined;
    }),
  );
}
