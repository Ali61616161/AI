import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Tap } from '@/components/ui/tap';
import { Text } from '@/components/ui/text';
import { LiveMap } from '@/features/live/live-map';
import { openInGoogleMaps } from '@/features/places/api';
import { openPlaceCard } from '@/features/places/place-card-api';
import { Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const BOTTOM_AREA = 230;

/** day: durağın günü (gün gün filtre için); hotel: her günde görünen konaklama. */
type StopParam = { name: string; lat: number; lng: number; day?: string; hotel?: boolean };

/** points parametresini güvenle ayrıştırır (en fazla 60 durak; geçersiz girdi boş liste). */
function parseStops(raw: string | undefined): StopParam[] {
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter((x): x is StopParam => typeof x?.name === 'string' && Number.isFinite(x?.lat) && Number.isFinite(x?.lng))
      .map((x) => ({ name: x.name.slice(0, 120), lat: x.lat, lng: x.lng, day: typeof x.day === 'string' ? x.day.slice(0, 40) : undefined, hotel: x.hotel === true }))
      .slice(0, 60);
  } catch {
    return [];
  }
}

/** Tek mekânın uygulama içi haritası: Google Haritalar'a çıkmadan yer, yol tarifi ve ayrıntılar. */
export default function PlaceMapScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const p = useLocalSearchParams<{ name?: string; lat?: string; lng?: string; id?: string; address?: string; mapsUrl?: string; points?: string }>();
  const lat = Number(p.lat);
  const lng = Number(p.lng);
  const name = p.name ?? '';
  const valid = Number.isFinite(lat) && Number.isFinite(lng) && Boolean(p.lat) && Boolean(p.lng);
  // Çoklu durak (ör. Bu akşam planı): JSON [{ name, lat, lng }] sırayla numaralanır.
  const all = useMemo(() => parseStops(p.points), [p.points]);
  // Gün gün gösterim: durakların günleri varsa üstte gün seçici çıkar; oteller her günde görünür.
  const days = useMemo(() => [...new Set(all.filter((x) => x.day && !x.hotel).map((x) => x.day!))], [all]);
  const [day, setDay] = useState<string | null>(null);
  const activeDay = days.length > 1 ? (day && days.includes(day) ? day : days[0]) : null;
  const stops = activeDay ? all.filter((x) => x.hotel || x.day === activeDay) : all;
  const [selected, setSelected] = useState(0);
  const current = stops.length > 0 ? stops[Math.min(selected, stops.length - 1)] : null;
  const numbered = (i: number) => stops.slice(0, i + 1).filter((x) => !x.hotel).length;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {stops.length > 0 ? (
        <LiveMap
          key={activeDay ?? 'all'}
          points={stops.map((x, i) => ({ id: `s${i}`, lat: x.lat, lng: x.lng, title: x.name, label: x.hotel ? 'H' : String(numbered(i)) }))}
          selectedId={`s${Math.min(selected, stops.length - 1)}`}
          onSelect={(id) => setSelected(Number(id.slice(1)))}
          topInset={insets.top + 64}
          bottomInset={BOTTOM_AREA + insets.bottom}
        />
      ) : (
        valid && <LiveMap points={[{ id: 'place', lat, lng, title: name, label: '•' }]} selectedId="place" onSelect={() => {}} topInset={insets.top + 64} bottomInset={BOTTOM_AREA + insets.bottom} />
      )}

      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <Tap accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => router.back()} hitSlop={12} feedback="press">
          <View style={[styles.close, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="close" size={20} color={colors.text} />
          </View>
        </Tap>
        {days.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
            {days.map((d) => (
              <View key={d} style={[styles.dayChip, { backgroundColor: colors.surface }]}>
                <Chip
                  label={d}
                  selected={d === activeDay}
                  onPress={() => {
                    setDay(d);
                    setSelected(0);
                  }}
                />
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + Spacing.md }]} pointerEvents="box-none">
        <Card variant="glow" padding={Spacing.lg}>
          <View style={styles.gap}>
            <Text variant="subtitle" numberOfLines={2}>
              {current ? (current.hotel ? current.name : `${numbered(Math.min(selected, stops.length - 1))}. ${current.name}`) : name}
            </Text>
            {p.address && (
              <Text variant="caption" color="textSecondary" numberOfLines={2}>
                {p.address}
              </Text>
            )}
            <Button
              title={t('place.directions')}
              icon="git-branch-outline"
              onPress={() =>
                router.push({ pathname: '/route', params: current ? { toLat: String(current.lat), toLng: String(current.lng), toName: current.name } : { toLat: String(lat), toLng: String(lng), toName: name } })
              }
            />
            <View style={styles.row}>
              {p.id && <Button title={t('place.details')} variant="secondary" icon="images-outline" onPress={() => openPlaceCard({ id: p.id!, name, address: p.address, lat, lng, mapsUrl: p.mapsUrl })} style={styles.flex} />}
              <Button title={t('place.googleMaps')} variant="ghost" icon="open-outline" onPress={() => openInGoogleMaps({ name, mapsUrl: p.mapsUrl, placeId: p.id, lat, lng })} style={styles.flex} />
            </View>
          </View>
        </Card>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: Spacing.lg, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  days: { gap: Spacing.sm, paddingRight: Spacing.lg },
  dayChip: { borderRadius: Radius.pill },
  close: { width: 40, height: 40, borderRadius: Radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Spacing.lg },
  gap: { gap: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
});
