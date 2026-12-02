import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { DateField, TimeField } from '@/components/ui/date-field';
import { ModalHeader } from '@/components/ui/modal-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { suggestPlaces, type PlaceSuggestion } from '@/features/places/api';
import { MANUAL_TYPES, manualError, manualReservationRow, type ManualInput, type ManualType } from '@/features/trips/manual-reservation';
import { useTrip } from '@/features/trips/queries';
import { getSupabase } from '@/lib/supabase';
import { Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const ICONS: Record<ManualType, 'bed-outline' | 'airplane-outline' | 'train-outline' | 'bus-outline' | 'boat-outline' | 'ticket-outline' | 'ellipsis-horizontal'> = {
  hotel: 'bed-outline',
  flight: 'airplane-outline',
  train: 'train-outline',
  bus: 'bus-outline',
  ferry: 'boat-outline',
  event: 'ticket-outline',
  other: 'ellipsis-horizontal',
};

/** Belge olmadan elle rezervasyon: otel, uçuş, tren, otobüs, feribot, etkinlik ya da diğer. */
export default function ReservationNewScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { data: trip } = useTrip(tripId);
  const [v, setV] = useState<ManualInput>({ type: 'hotel', title: '', address: '', startDate: '', startTime: '', endDate: '', endTime: '', from: '', to: '', reference: '' });
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<ManualInput>) => setV((x) => ({ ...x, ...patch }));
  const { colors } = useTheme();
  // Otel / etkinlik adı yazılırken Google önerileri: seçilince ad, adres ve yer kimliği dolar (haritada doğru yer).
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [hits, setHits] = useState<PlaceSuggestion[]>([]);
  const session = useRef(Crypto.randomUUID().replace(/-/g, ''));
  const searchable = (v.type === 'hotel' || v.type === 'event' || v.type === 'other') && !placeId;
  const term = v.title.trim();
  useEffect(() => {
    if (!searchable || term.length < 3) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      suggestPlaces(term, session.current, null)
        .then((r) => !cancelled && setHits(r.slice(0, 5)))
        .catch(() => !cancelled && setHits([]));
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term, searchable]);
  const problem = manualError(v);
  const travel = v.type === 'flight' || v.type === 'train' || v.type === 'bus' || v.type === 'ferry';
  // Saat dilimi: seyahatin bilinen rezervasyonlarından (yoksa telefonun).
  const zone = trip?.reservations.find((r) => r.start_timezone)?.start_timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;

  async function save() {
    setTried(true);
    if (problem || !tripId) return;
    setSaving(true);
    setFailed(false);
    try {
      const { error } = await getSupabase().from('reservations').insert({ ...manualReservationRow(v, tripId, zone), google_place_id: placeId });
      if (error) throw error;
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['trip', tripId] }), queryClient.invalidateQueries({ queryKey: ['trips'] })]);
      router.back();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen footer={<Button title={t('reservationNew.save')} onPress={save} loading={saving} />}>
      <ModalHeader title={t('reservationNew.title')} subtitle={trip?.title} />
      <View style={styles.types}>
        {MANUAL_TYPES.map((type) => (
          <Chip key={type} icon={ICONS[type]} label={t(`reservationNew.types.${type}`)} selected={v.type === type} onPress={() => set({ type })} />
        ))}
      </View>
      <TextField
        label={t(v.type === 'hotel' ? 'reservationNew.hotelName' : travel ? 'reservationNew.travelTitle' : 'reservationNew.name')}
        value={v.title}
        onChangeText={(title) => {
          set({ title });
          setPlaceId(null);
        }}
        error={tried && problem === 'title' ? t('reservationNew.required') : undefined}
        maxLength={200}
      />
      {searchable && term.length >= 3 && hits.length > 0 && (
        <View style={styles.hits}>
          {hits.map((h) => (
            <Pressable
              key={h.place_id}
              accessibilityRole="button"
              onPress={() => {
                set({ title: h.name, address: h.detail });
                setPlaceId(h.place_id);
                setHits([]);
                session.current = Crypto.randomUUID().replace(/-/g, '');
              }}
              style={[styles.hit, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {h.name}
              </Text>
              {!!h.detail && (
                <Text variant="caption" color="textMuted" numberOfLines={1}>
                  {h.detail}
                </Text>
              )}
            </Pressable>
          ))}
        </View>
      )}
      {placeId && (
        <Text variant="caption" color="success">
          {t('reservationNew.picked')}
        </Text>
      )}
      {travel ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label={t('reservationNew.from')} value={v.from} onChangeText={(from) => set({ from })} maxLength={120} />
          </View>
          <View style={styles.flex}>
            <TextField label={t('reservationNew.to')} value={v.to} onChangeText={(to) => set({ to })} maxLength={120} />
          </View>
        </View>
      ) : (
        <TextField label={t('reservationNew.address')} value={v.address} onChangeText={(address) => set({ address })} maxLength={300} />
      )}
      <View style={styles.row}>
        <View style={styles.flex}>
          <DateField label={t(v.type === 'hotel' ? 'reservationNew.checkIn' : 'reservationNew.start')} value={v.startDate} onChange={(startDate) => set({ startDate })} initial={trip?.start_date} error={tried && problem === 'start' ? t('reservationNew.required') : undefined} />
        </View>
        <View style={styles.flex}>
          <TimeField label={t('reservationNew.time')} value={v.startTime} onChange={(startTime) => set({ startTime })} />
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.flex}>
          <DateField label={t(v.type === 'hotel' ? 'reservationNew.checkOut' : 'reservationNew.end')} value={v.endDate} onChange={(endDate) => set({ endDate })} min={v.startDate || null} initial={v.startDate || trip?.end_date} optional error={tried && problem === 'end' ? t('reservationNew.endBeforeStart') : undefined} />
        </View>
        <View style={styles.flex}>
          <TimeField label={t('reservationNew.time')} value={v.endTime} onChange={(endTime) => set({ endTime })} />
        </View>
      </View>
      <TextField label={t('reservationNew.reference')} value={v.reference} onChangeText={(reference) => set({ reference })} autoCapitalize="characters" maxLength={40} />
      <Text variant="caption" color="textMuted">
        {t('reservationNew.planNote')}
      </Text>
      {failed && (
        <Text variant="caption" color="danger">
          {t('common.error')}
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.md },
  flex: { flex: 1 },
  hits: { gap: Spacing.xs },
  hit: { padding: Spacing.md, borderRadius: Radius.md, borderWidth: 1, gap: 2 },
});
