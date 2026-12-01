import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { openBookingLink } from './api';
import type { PlaceCardReview } from './place-card-api';

/** Google yorumları: yazar (atıf bağlantısıyla), yıldız, ne zaman ve metin; dokununca metin açılır. */
export function PlaceReviews({ reviews, compact = false }: { reviews: PlaceCardReview[]; compact?: boolean }) {
  const { t } = useTranslation();
  if (reviews.length === 0) return null;
  return (
    <View style={styles.list}>
      {!compact && (
        <Text variant="overline" color="textMuted">
          {t('place.reviews')}
        </Text>
      )}
      {reviews.slice(0, compact ? 2 : 3).map((r, i) => (
        <Review key={i} review={r} compact={compact} />
      ))}
    </View>
  );
}

function Review({ review, compact }: { review: PlaceCardReview; compact: boolean }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Pressable accessibilityRole="button" onPress={() => setOpen((v) => !v)} style={[styles.review, { backgroundColor: colors.surfaceMuted }]}>
      <View style={styles.head}>
        {review.photo ? <Image source={{ uri: review.photo }} style={styles.avatar} /> : <Ionicons name="person-circle" size={24} color={colors.textMuted} />}
        <Text
          variant="caption"
          style={styles.author}
          numberOfLines={1}
          onPress={review.authorUrl ? () => openBookingLink(review.authorUrl!) : undefined}>
          {review.author ?? 'Google'}
        </Text>
        {review.rating !== null && (
          <View style={styles.stars} accessibilityLabel={`${review.rating}/5`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Ionicons key={n} name={n <= review.rating! ? 'star' : 'star-outline'} size={11} color="#F5B700" />
            ))}
          </View>
        )}
        {review.when && (
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {review.when}
          </Text>
        )}
      </View>
      <Text variant="caption" color="textSecondary" numberOfLines={open ? undefined : compact ? 2 : 4}>
        {review.text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.sm },
  review: { gap: 4, padding: Spacing.sm, borderRadius: Radius.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  avatar: { width: 22, height: 22, borderRadius: 11 },
  author: { fontWeight: '700', flexShrink: 1 },
  stars: { flexDirection: 'row', gap: 1 },
});
