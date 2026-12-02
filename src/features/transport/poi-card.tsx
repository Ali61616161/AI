import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/text';
import { PLACE_ID_PATTERN_CLIENT, usePlaceCard } from '@/features/places/place-card-api';
import { PlaceMeta } from '@/features/places/place-row';
import { PlaceReviews } from '@/features/places/place-reviews';
import { Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/**
 * Gezinme sırasında haritadaki bir mekân adına dokununca: puan, açık mı, kısa özet ve ilk yorumlar.
 * Gezinme penceresinden çıkmadan gösterilir (mekân sayfası pencerenin arkasında açılırdı).
 */
export function PoiCard({ placeId, name, onClose }: { placeId: string; name: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const valid = PLACE_ID_PATTERN_CLIENT.test(placeId);
  const { data, isPending, error } = usePlaceCard(valid ? placeId : undefined);
  return (
    <View style={[styles.card, { backgroundColor: colors.backgroundElevated, borderColor: colors.border }]}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text variant="subtitle" numberOfLines={1}>
            {data?.name ?? name}
          </Text>
          {data && (
            <View style={styles.meta}>
              <PlaceMeta rating={data.rating} ratingCount={data.ratingCount} priceLevel={data.priceLevel} distanceM={null} />
              {data.openNow !== null && (
                <Text variant="caption" color={data.openNow ? 'success' : 'danger'}>
                  {data.openNow ? t('place.open') : t('place.closed')}
                </Text>
              )}
            </View>
          )}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={10} onPress={onClose}>
          <Ionicons name="close-circle" size={26} color={colors.textMuted} />
        </Pressable>
      </View>
      {valid && isPending && <ActivityIndicator />}
      {(!valid || error) && (
        <Text variant="caption" color="textSecondary">
          {t('place.loadError')}
        </Text>
      )}
      {data && data.photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
          {data.photos.map((p) => (
            <View key={p.uri}>
              <Image source={{ uri: p.uri }} contentFit="cover" transition={150} style={[styles.photo, { backgroundColor: colors.surfaceMuted }]} accessibilityIgnoresInvertColors />
              {p.author && (
                <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.credit}>
                  {t('place.photoBy', { name: p.author })}
                </Text>
              )}
            </View>
          ))}
        </ScrollView>
      )}
      {data?.summary && (
        <Text variant="caption" color="textSecondary" numberOfLines={2}>
          {data.summary}
        </Text>
      )}
      {data?.reviews && <PlaceReviews reviews={data.reviews} compact />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.xl, borderWidth: 1, maxHeight: 460 },
  photos: { gap: Spacing.sm },
  photo: { width: 168, height: 112, borderRadius: Radius.md },
  credit: { width: 168, fontSize: 10, marginTop: 2 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  flex: { flex: 1, gap: 2 },
});
