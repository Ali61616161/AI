import Ionicons from '@expo/vector-icons/Ionicons';
import * as Notifications from 'expo-notifications';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ModalHeader } from '@/components/ui/modal-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { distanceM } from '@/features/explore/types';
import { NEARBY_CATEGORY_LIST, openDirections, useOpenNow, type NearbyCategory } from '@/features/places/api';
import { openPlaceCard } from '@/features/places/place-card-api';
import { PlaceMeta } from '@/features/places/place-row';
import { useDeviceLocation } from '@/features/places/use-device-location';
import { freeMinutes, nextProgram, returnReminderAt, searchRadius, spareAt, walkMinutes } from '@/features/school/free-time';
import { useActivePlan, useTrip } from '@/features/trips/queries';
import { formatTime } from '@/lib/format';
import { Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Şu anki zaman (bileşen dışında: olay işleyicisinde çağrılır). */
const currentTimeMs = () => Date.now();

/** Boş zamanda gidilebilecek türler; okul gezisinde bar ve gece yerleri yok. */
const KINDS: NearbyCategory[] = ['cafe', 'attraction', 'museum', 'park', 'dessert', 'bakery', 'restaurant', 'bar'];

const durationText = (min: number, t: (k: 'freeTime.hm' | 'freeTime.m', o: Record<string, number>) => string) =>
  min >= 60 ? t('freeTime.hm', { h: Math.floor(min / 60), m: min % 60 }) : t('freeTime.m', { m: min });

/**
 * "Boş zamanım var": sıradaki programa kalan süre ve o süreye sığan, şu an açık, yürüme mesafesindeki yerler
 * (Google gibi popülerlik + yakınlık sırasıyla). Dokununca yer kartı ya da yol tarifi; programa dönme hatırlatması kurulur.
 */
export default function FreeTimeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const { data: trip } = useTrip(tripId);
  const { data: plan } = useActivePlan(tripId);
  const location = useDeviceLocation();
  const school = trip?.companion_type === 'school';
  const kinds = KINDS.filter((k) => !(school && k === 'bar'));
  const [kind, setKind] = useState<NearbyCategory>('cafe');
  const [reminder, setReminder] = useState<'set' | 'failed' | null>(null);
  const [nowMs] = useState(() => Date.now());

  const next = useMemo(() => nextProgram((plan?.day_plans ?? []).flatMap((d) => d.plan_items), nowMs), [plan, nowMs]);
  const free = freeMinutes(next, nowMs);
  const query = useOpenNow(kind, location.coords, { radius: searchRadius(free), limit: 20 });
  const places = useMemo(() => {
    const here = location.coords;
    return (query.data ?? [])
      .filter((p) => p.lat !== null && p.lng !== null)
      .map((p) => {
        const d = here ? distanceM(here, { lat: p.lat!, lng: p.lng! }) : (p.distanceM ?? 0);
        return { p, walk: walkMinutes(d), spare: spareAt(d, free) };
      })
      .filter((x) => x.spare !== null)
      .slice(0, 8);
  }, [query.data, location.coords, free]);
  const timezone = plan?.day_plans.flatMap((d) => d.plan_items).find((i) => i.timezone)?.timezone ?? null;

  async function remind(walkBack: number) {
    if (!next || Platform.OS === 'web') return;
    const at = returnReminderAt(next, walkBack, currentTimeMs());
    if (!at) return;
    try {
      let permission = await Notifications.getPermissionsAsync();
      if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
      if (!permission.granted) throw new Error('no permission');
      await Notifications.scheduleNotificationAsync({
        content: { title: t('freeTime.reminderTitle'), body: t('freeTime.reminderBody', { time: formatTime(next.startsAt, timezone), title: next.title }), data: tripId ? { url: `/trip/${tripId}` } : {} },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
      });
      setReminder('set');
    } catch {
      setReminder('failed');
    }
  }

  return (
    <Screen>
      <ModalHeader title={t('freeTime.title')} />
      <Card variant="glow" padding={Spacing.lg}>
        <View style={styles.row}>
          <Ionicons name="hourglass-outline" size={26} color={colors.primary} />
          <View style={styles.flex}>
            <Text variant="subtitle">{free === null ? t('freeTime.noProgram') : t('freeTime.youHave', { time: durationText(free, t) })}</Text>
            {next && (
              <Text variant="caption" color="textSecondary">
                {t('freeTime.next', { time: formatTime(next.startsAt, timezone), title: next.title })}
              </Text>
            )}
          </View>
        </View>
      </Card>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {kinds.map((k) => {
          const c = NEARBY_CATEGORY_LIST.find((x) => x.key === k)!;
          return <Chip key={k} icon={c.icon} label={t(`nearby.categories.${k}`)} selected={k === kind} onPress={() => setKind(k)} />;
        })}
      </ScrollView>

      {!location.coords ? (
        <Card>
          <Text variant="body" color="textSecondary">
            {location.status === 'denied' ? t('nearby.locationDenied') : t('explore.needLocation')}
          </Text>
          <Button title={t('nearby.useLocation')} icon="locate" size="sm" onPress={location.request} loading={location.status === 'locating' || location.status === 'checking'} />
        </Card>
      ) : query.isLoading ? (
        <ActivityIndicator color={colors.primary} />
      ) : places.length === 0 ? (
        <Text variant="body" color="textSecondary">
          {free !== null && free < 40 ? t('freeTime.tooShort') : t('nearby.empty')}
        </Text>
      ) : (
        places.map(({ p, walk, spare }) => (
          <Card key={p.id} variant="solid" padding={Spacing.md} onPress={() => openPlaceCard({ id: p.id, name: p.name, address: p.address, lat: p.lat, lng: p.lng, mapsUrl: p.mapsUrl })} accessibilityLabel={p.name}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {p.name}
                </Text>
                <PlaceMeta rating={p.rating} ratingCount={p.ratingCount} priceLevel={p.priceLevel} distanceM={null} />
                <Text variant="caption" color="textSecondary">
                  {[t('freeTime.walk', { m: walk }), spare !== null && Number.isFinite(spare) ? t('freeTime.spare', { time: durationText(spare, t) }) : null].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <Button
                title={t('freeTime.go')}
                icon="walk"
                size="sm"
                onPress={() => {
                  openDirections({ name: p.name, lat: p.lat, lng: p.lng, address: p.address });
                  if (next && reminder !== 'set') remind(walk);
                }}
              />
            </View>
          </Card>
        ))
      )}

      {next && (
        <Text variant="caption" color={reminder === 'failed' ? 'warning' : reminder === 'set' ? 'success' : 'textMuted'}>
          {reminder === 'set' ? t('freeTime.reminderSet') : reminder === 'failed' ? t('school.remindersOff') : t('freeTime.reminderHint')}
        </Text>
      )}

      <Button
        title={t('freeTime.askAssistant')}
        variant="ghost"
        icon="sparkles-outline"
        onPress={() => router.push({ pathname: '/assistant', params: { ...(tripId ? { tripId } : {}), prefill: next ? t('school.freeTimePrompt', { time: formatTime(next.startsAt, timezone), title: next.title }) : t('school.freeTimePromptOpen') } })}
      />
      <Text variant="caption" color="textMuted">
        {t('place.poweredBy')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1, gap: 2 },
  chips: { gap: Spacing.sm },
});
