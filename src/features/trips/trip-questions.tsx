import Ionicons from '@expo/vector-icons/Ionicons';
import { getLocales } from 'expo-localization';
import { useMemo, useState, type ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Tap } from '@/components/ui/tap';
import { Text } from '@/components/ui/text';
import { DateField, TimeField } from '@/components/ui/date-field';
import { SelectSheet } from '@/components/ui/select-sheet';
import { TextField } from '@/components/ui/text-field';
import { BUDGETS, INTERESTS, TRIP_COMPANIONS } from '@/features/profile/options';
import { useFlightLookup } from '@/features/travel/flight-lookup';
import { currentLanguage } from '@/i18n';
import { currencyOption } from '@/lib/currency-label';
import { CURRENCIES } from '@/lib/fx-logic';
import { formatTime } from '@/lib/format';
import { useSessionStore } from '@/stores/session-store';
import { Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { asksFlightTimes, emptyHotel, isBlankOrClock, MAX_HOTELS, NOTES_MAX, toggleTravelMode, type LocalTransport, type NormalizedAnswers, type TravelMode, type TripAnswers } from './trip-answers';

const TRANSPORTS: { value: LocalTransport; icon: 'train-outline' | 'car-outline' | 'swap-horizontal-outline' }[] = [
  { value: 'transit', icon: 'train-outline' },
  { value: 'car', icon: 'car-outline' },
  { value: 'mixed', icon: 'swap-horizontal-outline' },
];

const TRAVEL_MODE_CHIPS: { value: TravelMode; icon: ComponentProps<typeof Ionicons>['name'] }[] = [
  { value: 'flight', icon: 'airplane-outline' },
  { value: 'car', icon: 'car-outline' },
  { value: 'train', icon: 'train-outline' },
  { value: 'bus', icon: 'bus-outline' },
  { value: 'ferry', icon: 'boat-outline' },
  { value: 'undecided', icon: 'help-circle-outline' },
];

/** Varsayılan cevaplar: profildeki tercihler; para birimi cihazın yerel para birimi. */
type TimeFieldsValue = Pick<TripAnswers, 'arrivalTime' | 'arrivalAirport' | 'departureTime' | 'departureAirport'>;

/** Gidilen ülkeye iniş / dönüş uçuşu saati ve havalimanı alanları (hepsi isteğe bağlı). */
export function TripTimeFields({ value, onChange, timeError }: { value: TimeFieldsValue; onChange: (patch: Partial<TimeFieldsValue>) => void; timeError: boolean }) {
  const { t } = useTranslation();
  const bad = (v: string) => (timeError && !isBlankOrClock(v) ? t('tripQuestions.timeInvalid') : null);
  return (
    <View style={styles.section}>
      <View style={styles.timeRow}>
        <View style={styles.timeCol}>
          <TimeField label={t('tripQuestions.arrivalTime')} value={value.arrivalTime} onChange={(arrivalTime) => onChange({ arrivalTime })} error={bad(value.arrivalTime)} />
        </View>
        <View style={styles.timeCol}>
          <TimeField label={t('tripQuestions.departureTime')} value={value.departureTime} onChange={(departureTime) => onChange({ departureTime })} error={bad(value.departureTime)} />
        </View>
      </View>
      <TextField label={t('tripQuestions.arrivalAirport')} value={value.arrivalAirport} onChangeText={(arrivalAirport) => onChange({ arrivalAirport })} placeholder={t('tripQuestions.airportPlaceholder')} maxLength={120} />
      <TextField label={t('tripQuestions.departureAirport')} value={value.departureAirport} onChangeText={(departureAirport) => onChange({ departureAirport })} placeholder={t('tripQuestions.airportPlaceholder')} maxLength={120} />
    </View>
  );
}

export function useDefaultTripAnswers(): TripAnswers {
  const preferences = useSessionStore((s) => s.preferences);
  return {
    companion: preferences.companion ?? 'solo',
    budget: preferences.budget ?? 'mid',
    dailyBudget: '',
    currency: getLocales()[0]?.currencyCode ?? 'USD',
    interests: preferences.interests,
    transport: 'mixed',
    travelModes: [],
    outboundFlight: '',
    returnFlight: '',
    notes: '',
    hotels: [],
    arrivalTime: '',
    arrivalAirport: '',
    departureTime: '',
    departureAirport: '',
  };
}

/** Uçuş numarası alanı: yazılınca havalimanları ve saatler bulunup gösterilir (bulunamazsa devam edilebilir). */
function FlightNumberField({ label, value, onChange, date, invalid }: { label: string; value: string; onChange: (v: string) => void; date: string | null; invalid: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const lookup = useFlightLookup(value, date);
  return (
    <View style={styles.section}>
      <TextField label={label} value={value} onChangeText={(v) => onChange(v.toUpperCase().slice(0, 8))} placeholder="TK 1861" autoCapitalize="characters" autoCorrect={false} maxLength={8} error={invalid ? t('tripQuestions.flightInvalid') : null} />
      {lookup.number && !invalid && (
        <View style={styles.row}>
          {lookup.loading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : lookup.info ? (
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
          ) : (
            <Ionicons name="information-circle-outline" size={18} color={colors.textMuted} />
          )}
          <Text variant="caption" color={lookup.info ? 'textSecondary' : 'textMuted'} style={styles.flex}>
            {lookup.loading
              ? t('tripQuestions.flightChecking')
              : lookup.info
                ? t('tripQuestions.flightFound', {
                    from: lookup.info.origin.name,
                    to: lookup.info.destination.name,
                    dep: formatTime(lookup.info.departs_utc, lookup.info.origin.timezone),
                    arr: lookup.info.arrives_utc ? formatTime(lookup.info.arrives_utc, lookup.info.destination.timezone) : '–',
                  })
                : t('tripQuestions.flightNotFound')}
          </Text>
        </View>
      )}
    </View>
  );
}

type Props = {
  value: TripAnswers;
  onChange: (next: TripAnswers) => void;
  /** Otel tarihlerinin varsayılanı olarak ipucu gösterilen seyahat tarihleri. */
  tripStart?: string | null;
  tripEnd?: string | null;
  /** normalizeAnswers çıktısındaki hatalar (gönder'e basılınca gösterilir). */
  errors?: Pick<NormalizedAnswers, 'hotelError' | 'budgetError' | 'timeError' | 'flightError'> | null;
  /** Uçuş numarası soruları (bilet yüklenerek kurulan seyahatte uçuş zaten biletten gelir). */
  askFlights?: boolean;
};

/**
 * Seyahate özel isteğe bağlı sorular: kiminle, bütçe ("Diğer" ile rakam), ilgi alanları, şehir içi
 * ulaşım, oteller ve serbest not. Doldurulmayanlar profildeki tercihlerle devam eder.
 */
export function TripQuestions({ value, onChange, tripStart, tripEnd, errors, askFlights = true }: Props) {
  const language = currentLanguage();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const currencyOptions = useMemo(() => CURRENCIES.map(currencyOption), [language]);
  const { t } = useTranslation();
  const { colors } = useTheme();
  const set = (patch: Partial<TripAnswers>) => onChange({ ...value, ...patch });
  // Ayrıntılar (şehir içi ulaşım, oteller, uçuş saatleri, not) kapalı başlar; doldurulmuşsa ya da hatalıysa açık görünür.
  const [showMore, setShowMore] = useState(false);
  const hasDetails = value.hotels.length > 0 || value.notes.trim() !== '' || value.arrivalTime !== '' || value.departureTime !== '' || value.arrivalAirport !== '' || value.departureAirport !== '' || value.transport !== 'mixed';
  const open = showMore || hasDetails || Boolean(errors?.hotelError) || Boolean(errors?.timeError);
  const toggleInterest = (i: string) => set({ interests: value.interests.includes(i) ? value.interests.filter((x) => x !== i) : [...value.interests, i] });
  const setHotel = (index: number, patch: Partial<TripAnswers['hotels'][number]>) => set({ hotels: value.hotels.map((h, i) => (i === index ? { ...h, ...patch } : h)) });

  return (
    <View style={styles.wrap}>
      <View style={styles.section}>
        <Text variant="subtitle">{t('tripQuestions.title')}</Text>
        <Text variant="caption" color="textSecondary">
          {t('tripQuestions.subtitle')}
        </Text>
      </View>

      <Group label={t('tripQuestions.travelMode')}>
        {TRAVEL_MODE_CHIPS.map((m) => (
          <Chip key={m.value} icon={m.icon} label={t(`tripQuestions.travelModes.${m.value}`)} selected={value.travelModes.includes(m.value)} onPress={() => set({ travelModes: toggleTravelMode(value.travelModes, m.value) })} />
        ))}
      </Group>

      {askFlights && value.travelModes.includes('flight') && (
        <View style={styles.section}>
          <Text variant="caption" color="textSecondary">
            {t('tripQuestions.flightHint')}
          </Text>
          <FlightNumberField label={t('tripQuestions.outboundFlight')} value={value.outboundFlight} onChange={(outboundFlight) => set({ outboundFlight })} date={tripStart ?? null} invalid={Boolean(errors?.flightError) && value.outboundFlight.trim() !== '' && !/^[A-Za-z0-9]{2}[\s-]?\d{1,4}[A-Za-z]?$/.test(value.outboundFlight.trim())} />
          <FlightNumberField label={t('tripQuestions.returnFlight')} value={value.returnFlight} onChange={(returnFlight) => set({ returnFlight })} date={tripEnd ?? null} invalid={Boolean(errors?.flightError) && value.returnFlight.trim() !== '' && !/^[A-Za-z0-9]{2}[\s-]?\d{1,4}[A-Za-z]?$/.test(value.returnFlight.trim())} />
        </View>
      )}

      <Group label={t('tripQuestions.companion')}>
        {TRIP_COMPANIONS.map((c) => (
          <Chip key={c.value} icon={c.icon} label={t(`companion.${c.value}`)} selected={value.companion === c.value} onPress={() => set({ companion: c.value })} />
        ))}
      </Group>
      {value.companion === 'school' && (
        <Text variant="caption" color="textSecondary">
          {t('tripQuestions.schoolHint')}
        </Text>
      )}

      <Group label={t('tripQuestions.budget')}>
        {BUDGETS.map((b) => (
          <Chip key={b.value} icon={b.icon} label={t(`budget.${b.value}`)} selected={value.budget === b.value} onPress={() => set({ budget: b.value })} />
        ))}
        <Chip icon="create-outline" label={t('tripQuestions.budgetOther')} selected={value.budget === 'custom'} onPress={() => set({ budget: 'custom' })} />
      </Group>
      {value.budget === 'custom' && (
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField
              label={t('tripQuestions.dailyBudget')}
              value={value.dailyBudget}
              onChangeText={(dailyBudget) => set({ dailyBudget })}
              keyboardType="decimal-pad"
              placeholder="120"
              hint={t('tripQuestions.dailyBudgetHint')}
              error={errors?.budgetError ? t('tripQuestions.budgetInvalid') : null}
            />
          </View>
          <View style={styles.currency}>
            <SelectSheet label={t('tripQuestions.currency')} value={value.currency} options={currencyOptions} placeholder={value.currency || 'USD'} onChange={(currency) => set({ currency })} />
          </View>
        </View>
      )}

      <Group label={t('tripQuestions.interests')}>
        {INTERESTS.map((i) => (
          <Chip key={i.value} icon={i.icon} label={t(`interest.${i.value}` as 'interest.art')} selected={value.interests.includes(i.value)} onPress={() => toggleInterest(i.value)} />
        ))}
      </Group>

      <Tap accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setShowMore((v) => !v)} feedback="select">
        <View style={styles.moreRow}>
          <Text variant="bodyStrong" color="primary" style={styles.flex}>
            {open ? t('tripQuestions.lessDetails') : t('tripQuestions.moreDetails')}
          </Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.primary} />
        </View>
      </Tap>
      {open && (
        <View style={styles.wrap}>
      <Group label={t('tripQuestions.transport')}>
        {TRANSPORTS.map((x) => (
          <Chip key={x.value} icon={x.icon} label={t(`tripQuestions.transports.${x.value}`)} selected={value.transport === x.value} onPress={() => set({ transport: x.value })} />
        ))}
      </Group>

      <View style={styles.section}>
        <Text variant="overline" color="textMuted">
          {t('tripQuestions.hotels')}
        </Text>
        <Text variant="caption" color="textSecondary">
          {t('tripQuestions.hotelsHint')}
        </Text>
        {value.hotels.map((h, index) => {
          const error = errors?.hotelError?.index === index ? errors.hotelError.issue : null;
          return (
            <View key={index} style={[styles.hotel, { borderColor: colors.border, backgroundColor: colors.surface }]}>
              <View style={styles.row}>
                <Ionicons name="bed-outline" size={18} color={colors.primary} />
                <Text variant="bodyStrong" style={styles.flex}>
                  {t('tripQuestions.hotel', { n: index + 1 })}
                </Text>
                <Button title={t('tripQuestions.removeHotel')} variant="ghost" size="sm" onPress={() => set({ hotels: value.hotels.filter((_, i) => i !== index) })} />
              </View>
              <TextField label={t('tripQuestions.hotelName')} value={h.name} onChangeText={(name) => setHotel(index, { name })} error={error === 'name' ? t('tripQuestions.hotelNameRequired') : null} />
              <TextField label={t('tripQuestions.hotelAddress')} value={h.address} onChangeText={(address) => setHotel(index, { address })} />
              <View style={styles.row}>
                <View style={styles.flex}>
                  <DateField label={t('tripQuestions.checkIn')} value={h.checkIn} optional min={tripStart} max={tripEnd} onChange={(checkIn) => setHotel(index, { checkIn })} />
                </View>
                <View style={styles.flex}>
                  <DateField label={t('tripQuestions.checkOut')} value={h.checkOut} optional min={h.checkIn || tripStart} max={tripEnd} onChange={(checkOut) => setHotel(index, { checkOut })} error={error === 'dates' ? t('tripQuestions.hotelDatesInvalid') : null} />
                </View>
              </View>
            </View>
          );
        })}
        {value.hotels.length < MAX_HOTELS && <Button title={t('tripQuestions.addHotel')} variant="secondary" icon="add" onPress={() => set({ hotels: [...value.hotels, emptyHotel()] })} />}
      </View>

      {asksFlightTimes(value.travelModes) && (
      <View style={styles.section}>
        <Text variant="subtitle">{t('tripQuestions.flightTimesTitle')}</Text>
        <Text variant="caption" color="textSecondary">
          {t('tripQuestions.flightTimesHint')}
        </Text>
        <TripTimeFields value={value} onChange={set} timeError={errors?.timeError ?? false} />
      </View>
      )}

      <TextField
        label={t('tripQuestions.notes')}
        value={value.notes}
        onChangeText={(notes) => set({ notes: notes.slice(0, NOTES_MAX) })}
        placeholder={t('tripQuestions.notesPlaceholder')}
        hint={t('tripQuestions.notesCount', { count: value.notes.length, max: NOTES_MAX })}
        multiline
        maxLength={NOTES_MAX}
        style={styles.notes}
      />
        </View>
      )}
    </View>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="overline" color="textMuted">
        {label}
      </Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.lg },
  section: { gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1 },
  currency: { width: 128 },
  hotel: { gap: Spacing.md, padding: Spacing.md, borderRadius: 16, borderWidth: 1 },
  notes: { minHeight: 140, textAlignVertical: 'top' },
  timeRow: { flexDirection: 'row', gap: Spacing.md },
  timeCol: { flex: 1 },
  moreRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm },
});
