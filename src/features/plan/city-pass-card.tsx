import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { openBookingLink } from '@/features/places/api';
import type { PlanDayRow } from '@/features/trips/queries';
import { Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { cityPassSuggestions } from './city-pass';

/** Planında çok gezi yeri olan şehirde resmi şehir kartını önerir (fiyat yazılmaz; resmi sitede karşılaştırılır). */
export function CityPassCard({ days }: { days: PlanDayRow[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const suggestion = cityPassSuggestions(days)[0];
  if (!suggestion) return null;
  const { pass, city, sights } = suggestion;
  return (
    <Card variant="solid" padding={Spacing.md} onPress={() => openBookingLink(pass.url)} accessibilityLabel={pass.name}>
      <View style={styles.row}>
        <Ionicons name="card-outline" size={22} color={colors.primary} />
        <View style={styles.flex}>
          <Text variant="bodyStrong">{t('cityPass.title', { pass: pass.name })}</Text>
          <Text variant="caption" color="textSecondary">
            {t(pass.transport ? 'cityPass.bodyTransport' : 'cityPass.body', { n: sights, city })}
          </Text>
          <Text variant="caption" color="primary">
            {t('cityPass.compare')}
          </Text>
        </View>
        <Ionicons name="open-outline" size={16} color={colors.textMuted} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1, gap: 2 },
});
