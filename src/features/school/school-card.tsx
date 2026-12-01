import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { getCurrentLocation } from '@/features/plan/replan';
import type { PlanItemRow } from '@/features/trips/queries';
import { formatTime } from '@/lib/format';
import { Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { dialable, hasGroupInfo, useGroupInfoStore } from './group-info-store';
import { scheduleProgramReminders } from './schedule-reminders';

/** Okulun programı: sabit (kilitli) etkinlikler; otel giriş/çıkışı ve ulaşım hariç. */
export const programItems = (items: PlanItemRow[]) => items.filter((i) => i.is_locked && i.kind !== 'transport' && i.kind !== 'accommodation' && i.category !== 'check_in' && i.category !== 'check_out');

type Props = { tripId: string; items: PlanItemRow[]; canEdit: boolean };

/**
 * Okul / grup gezisi kartı: öğretmen ve buluşma bilgileri (telefonda, internetsiz), "boş zamanım var" önerisi,
 * öğretmene konum gönderme ve programdan önce hatırlatmalar.
 */
export function SchoolCard({ tripId, items, canEdit }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const info = useGroupInfoStore((s) => s.byTrip[tripId]);
  const program = useMemo(() => programItems(items), [items]);
  const [reminders, setReminders] = useState<boolean | null>(null);

  // Program değişince hatırlatmalar yeniden kurulur.
  const signature = program.map((i) => `${i.id}@${i.starts_at}`).join('|');
  useEffect(() => {
    if (!program.length) return;
    scheduleProgramReminders(
      tripId,
      program.map((i) => ({ id: i.id, title: i.title, starts_at: i.starts_at, place_name: i.place_name, timezone: i.timezone })),
    )
      .then(setReminders)
      .catch(() => setReminders(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, signature]);

  function freeTime() {
    const now = Date.now();
    const next = program.filter((i) => i.starts_at && Date.parse(i.starts_at) > now).sort((a, b) => a.starts_at!.localeCompare(b.starts_at!))[0];
    const sameDay = next && new Date(next.starts_at!).toDateString() === new Date(now).toDateString();
    const prefill = sameDay ? t('school.freeTimePrompt', { time: formatTime(next.starts_at!, next.timezone), title: next.title }) : t('school.freeTimePromptOpen');
    router.push({ pathname: '/assistant', params: { tripId, prefill } });
  }

  async function sendLocation() {
    const here = await getCurrentLocation();
    if (!here || !info?.teacherPhone) return;
    const body = encodeURIComponent(t('school.locationMessage', { url: `https://maps.google.com/?q=${here.lat.toFixed(5)},${here.lng.toFixed(5)}` }));
    // iOS "&body=", Android "?body=" bekler.
    Linking.openURL(`sms:${dialable(info.teacherPhone)}${Platform.OS === 'ios' ? '&' : '?'}body=${body}`).catch(() => undefined);
  }

  const filled = hasGroupInfo(info);

  return (
    <Card variant="solid" padding={Spacing.md}>
      <View style={styles.head}>
        <Ionicons name="school" size={20} color={colors.primary} />
        <Text variant="subtitle" style={styles.flex}>
          {t('school.title')}
        </Text>
        {filled && canEdit && (
          <Text variant="caption" color="primary" onPress={() => router.push({ pathname: '/group-info', params: { tripId } })} accessibilityRole="button">
            {t('school.edit')}
          </Text>
        )}
      </View>

      {filled ? (
        <View style={styles.lines}>
          {(info.teacherName || info.teacherPhone) && (
            <View style={styles.row}>
              <Ionicons name="person-outline" size={16} color={colors.textSecondary} />
              <Text variant="body" style={styles.flex}>
                {[info.teacherName, info.teacherPhone].filter(Boolean).join(' · ')}
              </Text>
              {info.teacherPhone ? <Chip icon="call" label={t('school.call')} onPress={() => Linking.openURL(`tel:${dialable(info.teacherPhone)}`).catch(() => undefined)} /> : null}
            </View>
          )}
          {(info.meetingPoint || info.meetingTime) && (
            <View style={styles.row}>
              <Ionicons name="flag-outline" size={16} color={colors.textSecondary} />
              <Text variant="body" style={styles.flex}>
                {[info.meetingTime, info.meetingPoint].filter(Boolean).join(' · ')}
              </Text>
            </View>
          )}
          {info.hotel ? (
            <View style={styles.row}>
              <Ionicons name="bed-outline" size={16} color={colors.textSecondary} />
              <Text variant="body" style={styles.flex}>
                {info.hotel}
              </Text>
            </View>
          ) : null}
          {info.notes ? (
            <Text variant="caption" color="textSecondary">
              {info.notes}
            </Text>
          ) : null}
        </View>
      ) : (
        <View style={styles.lines}>
          <Text variant="caption" color="textSecondary">
            {t('school.emptyHint')}
          </Text>
          {canEdit && <Button title={t('school.add')} variant="secondary" icon="add" onPress={() => router.push({ pathname: '/group-info', params: { tripId } })} />}
        </View>
      )}

      <View style={styles.actions}>
        {canEdit && <Chip icon="sparkles-outline" label={t('school.freeTime')} onPress={freeTime} />}
        {info?.teacherPhone ? <Chip icon="paper-plane-outline" label={t('school.sendLocation')} onPress={sendLocation} /> : null}
      </View>

      {program.length > 0 && reminders !== null && (
        <Text variant="caption" color={reminders ? 'success' : 'textMuted'}>
          {reminders ? t('school.remindersOn') : t('school.remindersOff')}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  lines: { gap: Spacing.sm, marginTop: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
});
