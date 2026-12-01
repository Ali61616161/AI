import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import * as Crypto from 'expo-crypto';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/text';
import { formatDistance, PlacesError, suggestPlaces, type Place, type PlaceSuggestion } from '@/features/places/api';
import { openPlaceCard } from '@/features/places/place-card-api';
import { Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { distanceM, type Coords } from './types';

const newToken = () => Crypto.randomUUID().replace(/-/g, '');

type Props = {
  /** Arama bu noktanın çevresine öncelik verir (genelde konumun). */
  near: Coords | null;
  /** Arama kutusu boşken gösterilen yakın yerler (haritadaki açık yerler). */
  nearby: Place[];
  /** Kutu açılınca/kapanınca (üstteki diğer öğeleri gizlemek için). */
  onFocusChange?: (focused: boolean) => void;
  /** Çubuğun sağındaki ek düğme (kutu açıkken gizlenir). */
  trailing?: ReactNode;
};

/**
 * Haritanın üstünde şeffaf, yumuşak arama çubuğu. Boşken çevredeki popüler açık yerleri önerir; yazınca Google gibi
 * yakınlık ve popülerliği birlikte tartarak listeler. Seçilen yerin kartı açılır.
 */
export function MapSearchBar({ near, nearby, onFocusChange, trailing }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, isDark } = useTheme();
  const [focused, setFocused] = useState(false);
  const [term, setTerm] = useState('');
  const [result, setResult] = useState<{ term: string; places: PlaceSuggestion[]; error: string | null } | null>(null);
  const session = useRef(newToken());
  const input = useRef<TextInput>(null);
  const query = term.trim();
  const current = result && result.term === query && query.length >= 2 ? result : null;
  const loading = query.length >= 2 && !current;
  // Konum her hareketle değişir; aramayı yeniden tetiklemesin diye ~ yüz metrelik adımlarla yuvarlanır.
  const nearKey = near ? `${near.lat.toFixed(3)},${near.lng.toFixed(3)}` : '';

  useEffect(() => {
    if (query.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      const [lat, lng] = nearKey ? nearKey.split(',').map(Number) : [null, null];
      suggestPlaces(query, session.current, lat !== null && lng !== null ? { lat, lng } : null)
        .then((places) => !cancelled && setResult({ term: query, places, error: null }))
        .catch((e) => !cancelled && setResult({ term: query, places: [], error: e instanceof PlacesError ? e.code : 'network' }));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, nearKey]);

  function setOpen(open: boolean) {
    setFocused(open);
    onFocusChange?.(open);
  }

  function close() {
    Keyboard.dismiss();
    input.current?.blur();
    setTerm('');
    setResult(null);
    setOpen(false);
  }

  function choose(p: { id: string; name: string; address?: string | null; lat?: number | null; lng?: number | null }) {
    openPlaceCard(p);
    // Yeni arama yeni faturalama oturumu başlatır.
    session.current = newToken();
    close();
  }

  const tint = isDark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight';
  const glassBg = isDark ? 'rgba(7,11,22,0.45)' : 'rgba(255,255,255,0.55)';
  // Sunucunun sırası korunur (Google gibi popülerlik + yakınlık); mesafe yalnızca gösterilir.
  const nearbyList = nearby.slice(0, 6).map((p) => ({ p, d: near && p.lat !== null && p.lng !== null ? distanceM(near, { lat: p.lat, lng: p.lng }) : p.distanceM }));

  return (
    <View style={styles.wrap}>
      <View style={styles.barRow}>
      <View style={[styles.bar, { borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)' }]}>
        <BlurView tint={tint} intensity={70} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: glassBg }]} />
        <Ionicons name="search" size={18} color={colors.textSecondary} />
        <TextInput
          ref={input}
          value={term}
          onChangeText={setTerm}
          onFocus={() => setOpen(true)}
          placeholder={t('explore.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel={t('explore.searchPlaceholder')}
          style={[styles.input, { color: colors.text }]}
        />
        {loading && <ActivityIndicator size="small" />}
        {focused && (
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.cancel')} hitSlop={10} onPress={close}>
            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      {!focused && trailing}
      </View>

      {focused && (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)} style={[styles.panel, { borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)' }]}>
          <BlurView tint={tint} intensity={80} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? 'rgba(7,11,22,0.6)' : 'rgba(255,255,255,0.72)' }]} />
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.list}>
            {query.length < 2 ? (
              <>
                <Text variant="overline" color="textMuted" style={styles.head}>
                  {t('explore.nearbyNow')}
                </Text>
                {nearbyList.length === 0 && (
                  <Text variant="caption" color="textMuted" style={styles.head}>
                    {t('explore.searchHint')}
                  </Text>
                )}
                {nearbyList.map(({ p, d }) => (
                  <Row key={p.id} icon="location" title={p.name} detail={p.address ?? ''} distance={formatDistance(d ?? null, i18n.language)} onPress={() => choose({ id: p.id, name: p.name, address: p.address, lat: p.lat, lng: p.lng })} />
                ))}
              </>
            ) : current?.error ? (
              <Text variant="caption" color={current.error === 'quota_exceeded' ? 'warning' : 'danger'} style={styles.head}>
                {t(current.error === 'quota_exceeded' ? 'limits.daily' : 'newTrip.searchFailed')}
              </Text>
            ) : current && current.places.length === 0 ? (
              <Text variant="caption" color="textMuted" style={styles.head}>
                {t('newTrip.noResults')}
              </Text>
            ) : (
              current?.places.map((p) => (
                <Row key={p.place_id} icon="location-outline" title={p.name} detail={p.detail} distance={formatDistance(p.distance_m, i18n.language)} onPress={() => choose({ id: p.place_id, name: p.name, address: p.detail || null })} />
              ))
            )}
          </ScrollView>
        </Animated.View>
      )}
    </View>
  );
}

function Row({ icon, title, detail, distance, onPress }: { icon: 'location' | 'location-outline'; title: string; detail: string; distance: string | null; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}>
      <View style={[styles.rowIcon, { backgroundColor: colors.surfaceMuted }]}>
        <Ionicons name={icon} size={16} color={colors.primary} />
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {title}
        </Text>
        {!!detail && (
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {detail}
          </Text>
        )}
      </View>
      {distance && (
        <Text variant="caption" color="textSecondary">
          {distance}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: Spacing.xl, gap: Spacing.sm },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  bar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 46,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 0 },
  panel: { borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth * 2, overflow: 'hidden', maxHeight: 360 },
  scroll: { flexGrow: 0 },
  list: { paddingVertical: Spacing.sm },
  head: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  rowIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
