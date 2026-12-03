import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ModalHeader } from '@/components/ui/modal-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useJournal } from '@/features/journal/api';
import { JournalDay } from '@/features/journal/journal-day';
import { dayNumber, journalDays, journalStats, MOOD_EMOJI } from '@/features/journal/logic';
import { useActivePlan, useTrip } from '@/features/trips/queries';
import { todayIsoDate } from '@/lib/format';
import { Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Seyahat günlüğü: her gün için not, ruh hali ve fotoğraf. En yeni gün üstte. */
export default function TripJournalScreen() {
  const { t } = useTranslation();
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { data: trip } = useTrip(tripId);
  const { data: entries, isLoading } = useJournal(tripId);
  const { data: plan } = useActivePlan(tripId);
  const { colors } = useTheme();
  const today = todayIsoDate();
  const days = trip ? journalDays(trip.start_date, trip.end_date, today).reverse() : [];
  const stats = journalStats(entries ?? []);
  const moodByDay = new Map((entries ?? []).map((e) => [e.entry_date, e.mood]));

  return (
    <Screen>
      <ModalHeader title={t('journal.title')} subtitle={trip?.title} />
      <Text variant="caption" color="textSecondary">
        {t('journal.private')}
      </Text>
      {isLoading || !trip ? (
        <ActivityIndicator />
      ) : days.length === 0 ? (
        <Text variant="body" color="textSecondary">
          {t('journal.notStarted')}
        </Text>
      ) : (
        <View style={styles.list}>
          <View style={[styles.overview, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text variant="bodyStrong">{t('journal.overview', { written: stats.days, total: days.length })}</Text>
            <View style={styles.strip}>
              {[...days].reverse().map((d) => {
                const mood = moodByDay.get(d);
                return (
                  <View key={d} style={[styles.dot, { backgroundColor: mood ? colors.primary + '22' : colors.surfaceMuted, borderColor: d === today ? colors.primary : 'transparent' }]}>
                    {mood ? <Text style={styles.dotEmoji}>{MOOD_EMOJI[mood]}</Text> : <Text variant="caption" color="textMuted">{dayNumber(trip.start_date, d)}</Text>}
                  </View>
                );
              })}
            </View>
            {(stats.photos > 0 || stats.places > 0) && (
              <Text variant="caption" color="textMuted">
                {t('journal.overviewStats', { photos: stats.photos, places: stats.places })}
              </Text>
            )}
          </View>
          {days.map((date) => (
            <JournalDay
              key={date}
              tripId={tripId}
              date={date}
              entry={entries?.find((e) => e.entry_date === date)}
              dayNo={dayNumber(trip.start_date, date)}
              isToday={date === today}
              placeOptions={[...new Set((plan?.day_plans.find((d) => d.date === date)?.plan_items ?? []).filter((i) => i.kind !== 'transport' && i.kind !== 'free_time' && i.place_name).map((i) => i.place_name!))].slice(0, 12)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  overview: { gap: Spacing.sm, padding: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1 },
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  dotEmoji: { fontSize: 18, lineHeight: 22 },
});
