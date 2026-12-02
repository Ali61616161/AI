import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/text';
import { formatTime } from '@/lib/format';
import type { TripReservation } from '@/features/trips/queries';
import { Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { boardingIso, flightSteps, type FlightStep } from '../../../supabase/functions/_shared/flight-activity.ts';
import { useFlightAlerts, useFlightStatus, type FlightInfo } from './flight-status';

const STEP_ICON: Record<FlightStep['key'], 'person-outline' | 'briefcase-outline' | 'enter-outline' | 'airplane-outline' | 'albums-outline'> = {
  checkIn: 'person-outline',
  bagDrop: 'briefcase-outline',
  gate: 'enter-outline',
  boarding: 'airplane-outline',
  belt: 'albums-outline',
};

/**
 * Yaklaşan uçuşların canlı durumu ve adımları: check-in bankosu, bagaj teslimi, kapı, biniş, varışta bagaj bandı.
 * Servisten gelen bilgi aynen yazılır; tahminler "tahmini" diye işaretlenir; olmayanlar için "ekranlardan kontrol et".
 * Uçuş yoksa, kalkışa 24 saatten fazla varsa ya da servis anahtarı tanımlı değilse hiçbir şey göstermez.
 */
export function FlightStatusCard({ tripId, reservations }: { tripId: string; reservations: TripReservation[] }) {
  const { colors } = useTheme();
  const flights = useMemo(() => reservations.filter((r) => r.type === 'flight'), [reservations]);
  const timezones = useMemo(() => Object.fromEntries(flights.map((r) => [r.id, r.start_timezone])), [flights]);
  const query = useFlightStatus(tripId, flights.length > 0);
  useFlightAlerts(query.data, timezones);
  if (!query.data?.length) return null;

  return (
    <View style={styles.wrap}>
      {query.data.map((f) => (
        <Row key={f.reservation_id} flight={f} reservation={flights.find((r) => r.id === f.reservation_id) ?? null} timezone={timezones[f.reservation_id] ?? null} colors={colors} />
      ))}
    </View>
  );
}

function Row({ flight: f, reservation, timezone, colors }: { flight: FlightInfo; reservation: TripReservation | null; timezone: string | null; colors: ReturnType<typeof useTheme>['colors'] }) {
  const { t } = useTranslation();
  const s = f.status;
  const bad = f.alert === 'canceled';
  const late = f.alert === 'delay';
  const tone = bad ? colors.danger : late ? colors.warning : colors.success;
  const title = bad
    ? t('flightStatus.canceled', { number: f.flight_number })
    : late
      ? t('flightStatus.delayed', { number: f.flight_number, min: s.departure.delay_min })
      : s.state === 'departed'
        ? t('flightStatus.departed', { number: f.flight_number })
        : s.state === 'arrived'
          ? t('flightStatus.arrived', { number: f.flight_number })
          : t('flightStatus.onTime', { number: f.flight_number });
  const departIso = s.departure.scheduled_utc ?? reservation?.starts_at ?? null;
  const details = (reservation?.details ?? {}) as Record<string, unknown>;
  const steps = useMemo(
    () =>
      departIso && !bad
        ? flightSteps({
            scheduledDepart: departIso,
            revisedDepart: s.departure.revised_utc,
            scheduledArrive: s.arrival.scheduled_utc,
            revisedArrive: s.arrival.revised_utc,
            state: s.state,
            delayMin: s.departure.delay_min,
            terminal: s.departure.terminal,
            gate: s.departure.gate ?? (typeof details.gate === 'string' ? details.gate : null),
            checkInDesk: s.departure.check_in_desk ?? null,
            belt: s.arrival.baggage_belt,
            boarding: boardingIso(typeof details.boarding_time === 'string' ? details.boarding_time : null, departIso, timezone),
            nowMs: Date.parse(f.checked_at) || 0,
            clock: (iso) => formatTime(iso, timezone),
          })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [f.checked_at, departIso, bad, timezone],
  );
  const subtitle = [late && s.departure.revised_utc ? t('flightStatus.newDeparture', { time: formatTime(s.departure.revised_utc, timezone) }) : null, s.departure.terminal ? t('flightStatus.terminal', { terminal: s.departure.terminal }) : null]
    .filter(Boolean)
    .join(' · ');
  const arrived = s.state === 'arrived';
  // Varmadan önce bagaj bandı, vardıktan sonra kalkış adımları gösterilmez.
  const visible = steps.filter((x) => (arrived ? x.key === 'belt' : x.key !== 'belt'));
  const missing = (key: FlightStep['key']) => (key === 'checkIn' ? t('flightStatus.steps.deskUnknown') : key === 'gate' ? t('flightStatus.steps.gatePending') : t('flightStatus.steps.beltPending'));

  return (
    <View style={[styles.row, { backgroundColor: colors.surface, borderColor: tone }]} accessible accessibilityLabel={title}>
      <View style={styles.head}>
        <Ionicons name={bad ? 'close-circle' : late ? 'time' : 'airplane'} size={22} color={tone} />
        <View style={styles.text}>
          <Text variant="bodyStrong">{title}</Text>
          {subtitle ? (
            <Text variant="caption" color="textSecondary">
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {visible.map((step) => (
        <View key={step.key} style={[styles.step, step.done && styles.done]}>
          <Ionicons name={step.done ? 'checkmark-circle' : STEP_ICON[step.key]} size={16} color={step.done ? colors.success : colors.textSecondary} />
          <Text variant="caption" style={styles.stepLabel}>
            {t(`flightStatus.steps.${step.key}`)}
          </Text>
          <Text variant="caption" color={step.value ? 'text' : 'textMuted'} style={styles.stepValue} numberOfLines={1}>
            {step.value ? `${step.value}${step.estimated ? ` (${t('flightStatus.steps.estimated')})` : ''}` : missing(step.key)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  row: { gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  text: { flex: 1, gap: 2 },
  step: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingLeft: Spacing.xs },
  done: { opacity: 0.55 },
  stepLabel: { width: 110, fontWeight: '600' },
  stepValue: { flex: 1 },
});
