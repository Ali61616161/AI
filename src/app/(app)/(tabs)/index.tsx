import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { AskYolaBar } from '@/features/assistant/ask-bar';
import { Button } from '@/components/ui/button';
import { DirIcon } from '@/components/ui/dir-icon';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { IconBadge } from '@/components/ui/icon-badge';
import { Screen } from '@/components/ui/screen';
import { Tap } from '@/components/ui/tap';
import { Text } from '@/components/ui/text';
import { tripListState } from '@/features/trips/list-state';
import { useTrips } from '@/features/trips/queries';
import { PreTripTools } from '@/features/trips/pre-trip-tools';
import { TripBrief } from '@/features/trips/trip-brief';
import { PendingTripInvites } from '@/features/sharing/pending-invites';
import { tripPhase } from '@/features/trips/trip-phase';
import { TripToday } from '@/features/trips/trip-today';
import { TripCard } from '@/features/trips/trip-card';
import { isoDateDaysAgo, todayIsoDate } from '@/lib/format';
import { useSessionStore } from '@/stores/session-store';
import { Gradients, Motion, Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import { NativeAdCard } from '@/features/ads/native-ad-card';
import { MyCitySection } from '@/features/city/my-city-section';
import { DealsSection } from '@/features/deals/deals-section';

type IconName = ComponentProps<typeof Ionicons>['name'];

function greetingKey(hour: number) {
  if (hour >= 5 && hour < 12) return 'today.greetingMorning' as const;
  if (hour >= 12 && hour < 18) return 'today.greetingAfternoon' as const;
  if (hour >= 18 && hour < 23) return 'today.greetingEvening' as const;
  return 'today.greetingNight' as const;
}

const enter = (i: number) => FadeInDown.delay(i * Motion.stagger).springify().damping(Motion.enter.damping);

export default function TodayScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const session = useSessionStore((s) => s.session);
  const tripsQuery = useTrips();
  const { data: trips } = tripsQuery;
  const listState = tripListState(tripsQuery);
  const today = todayIsoDate();
  const nextTrip = trips?.find((trip) => (trip.end_date ?? trip.start_date ?? today) >= today);
  // Liste henüz bilinmiyorken "seyahatin yok" denmez.
  const noTrip = listState === 'ready' && !nextTrip;
  // Son 30 günde biten ve henüz raporu oluşturulmamış seyahat.
  const monthAgo = isoDateDaysAgo(30);
  const endedTrip = trips?.find((trip) => trip.end_date && trip.end_date < today && trip.end_date >= monthAgo && trip.status !== 'completed');
  const phase = nextTrip ? tripPhase(nextTrip.start_date, nextTrip.end_date, today) : null;
  const dateLine = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const initial = (session?.user.email ?? '?').slice(0, 1).toUpperCase();

  // Hızlı erişim: seyahate yaklaşırken çeviri, kur ve acil durum (sürerken bunlar "Bugün" kartında).
  const quick: { icon: IconName; label: string; href: Href }[] = [
    { icon: 'language', label: t('today.quick.translate'), href: '/translate' },
    { icon: 'cash', label: t('today.quick.currency'), href: '/currency' },
    { icon: 'medkit', label: t('today.quick.sos'), href: nextTrip ? { pathname: '/sos', params: { tripId: nextTrip.id } } : '/sos' },
  ];

  return (
    <Screen edges={['top']} tabBarSpace tabName="index">
      <Animated.View entering={enter(0)} style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="overline" color="textMuted">
            {dateLine}
          </Text>
          <Text variant="display">{t(greetingKey(new Date().getHours()))}</Text>
        </View>
        <Tap accessibilityRole="button" accessibilityLabel={t('tabs.profile')} onPress={() => router.navigate('/profile')} feedback="select">
          <LinearGradient colors={Gradients.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
            <Text variant="bodyStrong" style={styles.white}>
              {initial}
            </Text>
          </LinearGradient>
        </Tap>
      </Animated.View>

      <PendingTripInvites />

      {nextTrip && (
        <Animated.View entering={enter(1)}>
          <AskYolaBar tripId={nextTrip.id} />
        </Animated.View>
      )}

      {/* Seyahat yoksa ya da çok uzaktaysa: iki ana özellik. 15 günden az kalınca özet, sürerken "Bugün". */}
      {nextTrip ? (
        <Animated.View entering={enter(1)}>
          <TripCard trip={nextTrip} highlight />
        </Animated.View>
      ) : listState === 'loading' ? (
        <Card padding={Spacing.xl}>
          <ActivityIndicator color={colors.primary} accessibilityLabel={t('common.loading')} style={styles.loading} />
        </Card>
      ) : listState === 'failed' ? (
        <EmptyState icon="cloud-offline-outline" title={t('trips.loadFailed')} description={t('ticket.errors.network')}>
          <Button title={t('common.retry')} variant="secondary" onPress={() => tripsQuery.refetch()} />
        </EmptyState>
      ) : (
        <Animated.View entering={enter(1)}>
          <Card variant="glow" padding={Spacing.xl}>
            <IconBadge icon="airplane" tone="gradient" />
            <Text variant="title">{t('today.heroPlanTitle')}</Text>
            <Text variant="body" color="textSecondary">
              {t('today.heroPlanBody')}
            </Text>
            <Button title={t('today.uploadTicket')} icon="cloud-upload-outline" onPress={() => router.push('/ticket')} />
            <Button title={t('today.createManually')} variant="secondary" onPress={() => router.push('/trip-new')} />
          </Card>
        </Animated.View>
      )}

      {nextTrip && phase === 'active' && (
        <Animated.View entering={enter(2)}>
          <TripToday trip={nextTrip} />
        </Animated.View>
      )}

      {nextTrip && (phase === 'soon' || phase === 'far') && (
        <Animated.View entering={enter(2)}>
          <TripBrief trip={nextTrip} />
        </Animated.View>
      )}

      {nextTrip && (phase === 'soon' || phase === 'far') && (
        <Animated.View entering={enter(2)}>
          <PreTripTools trip={nextTrip} />
        </Animated.View>
      )}

      {nextTrip && phase === 'soon' && (
        <Animated.View entering={enter(2)} style={styles.pills}>
          {quick.map((q) => (
            <Tap key={q.label} accessibilityRole="button" accessibilityLabel={q.label} onPress={() => router.push(q.href)} scaleTo={0.96} style={styles.flex}>
              <View style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name={q.icon} size={18} color={colors.primary} />
                <Text variant="caption" numberOfLines={1} style={styles.pillText}>
                  {q.label}
                </Text>
              </View>
            </Tap>
          ))}
        </Animated.View>
      )}

      {/* Seyahat yokken ya da çok uzaktayken: yaşanılan şehirden en ucuz uçuş fırsatları. */}
      {(noTrip || phase === 'far') && (
        <Animated.View entering={enter(2)}>
          <DealsSection />
        </Animated.View>
      )}

      {/* İkinci ana özellik: bulunduğun şehirde bu akşam ne yapılır. Seyahat yokken öne çıkar. */}
      {noTrip && (
        <Animated.View entering={enter(3)}>
          <MyCitySection />
        </Animated.View>
      )}

      {endedTrip && (
        <Animated.View entering={enter(3)}>
          <Card variant="glow" onPress={() => router.push({ pathname: '/trip-report', params: { tripId: endedTrip.id } })} accessibilityLabel={t('report.endedTitle', { trip: endedTrip.title })}>
            <View style={styles.rowCenter}>
              <IconBadge icon="trophy" tone="gradient" />
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t('report.endedTitle', { trip: endedTrip.title })}</Text>
                <Text variant="caption" color="textSecondary">
                  {t('report.ctaBody')}
                </Text>
              </View>
              <DirIcon name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </Card>
        </Animated.View>
      )}

      <NativeAdCard />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  headerText: { flex: 1, gap: Spacing.xxs },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' },
  white: { color: '#FFFFFF' },
  section: { gap: Spacing.md },
  flex: { flex: 1 },
  loading: { minHeight: 120 },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  pills: { flexDirection: 'row', gap: Spacing.sm },
  // Simge üstte: yan yanayken "Acil durum", "Übersetzen" gibi yazılar kesiliyordu.
  pill: { alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, paddingVertical: Spacing.md, paddingHorizontal: Spacing.sm, borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth * 2 },
  pillText: { flexShrink: 1 },
});
