import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card } from '@/components/ui/card';
import { Features } from '@/config/features';
import { TimeField } from '@/components/ui/date-field';
import { ModalHeader } from '@/components/ui/modal-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useNotifyPrefs, type NotifyCategory } from '@/features/notifications/prefs-store';
import { Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Icon = 'airplane-outline' | 'train-outline' | 'school-outline' | 'sunny-outline' | 'book-outline' | 'pricetag-outline' | 'chatbubbles-outline' | 'document-text-outline' | 'phone-portrait-outline';

/** Gruplar: yolculuk (acil, sessiz saatte de gelir), günlük, diğer; kilit ekranı kartları ayrı. */
const GROUPS: { key: 'urgent' | 'daily' | 'other' | 'live'; items: { key: NotifyCategory; icon: Icon }[] }[] = [
  { key: 'urgent', items: [{ key: 'flights', icon: 'airplane-outline' }, { key: 'travel', icon: 'train-outline' }, { key: 'program', icon: 'school-outline' }] },
  { key: 'daily', items: [{ key: 'morning', icon: 'sunny-outline' }, { key: 'journal', icon: 'book-outline' }] },
  { key: 'other', items: [{ key: 'prices', icon: 'pricetag-outline' }, { key: 'social', icon: 'chatbubbles-outline' }, { key: 'documents', icon: 'document-text-outline' }] },
  { key: 'live', items: [{ key: 'liveActivity', icon: 'phone-portrait-outline' }] },
];

/** Bildirim ayarları: her türü aç/kapat, sessiz saatler, kilit ekranı (Canlı Etkinlik) kartları. */
export default function NotificationSettingsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const prefs = useNotifyPrefs((s) => s.prefs);
  const setCategory = useNotifyPrefs((s) => s.setCategory);
  const setQuiet = useNotifyPrefs((s) => s.setQuiet);

  return (
    <Screen>
      <ModalHeader title={t('notifySettings.title')} subtitle={t('notifySettings.subtitle')} />
      {GROUPS.filter((g) => Platform.OS === 'ios' || g.key !== 'live').map((g) => (
        <View key={g.key} style={styles.group}>
          <Text variant="overline" color="textMuted">
            {t(`notifySettings.groups.${g.key}`)}
          </Text>
          <Card variant="solid" padding={Spacing.md}>
            {g.items.filter((item) => Features.social || item.key !== 'social').map((item, i) => {
              const on = !prefs.off.includes(item.key);
              return (
                <View key={item.key} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                  <Ionicons name={item.icon} size={20} color={colors.primary} />
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">{t(`notifySettings.items.${item.key}.title`)}</Text>
                    <Text variant="caption" color="textSecondary">
                      {t(`notifySettings.items.${item.key}.body`)}
                    </Text>
                  </View>
                  <Switch
                    value={on}
                    onValueChange={(v) => setCategory(item.key, v)}
                    trackColor={{ true: colors.primary, false: colors.surfaceStrong }}
                    accessibilityLabel={t(`notifySettings.items.${item.key}.title`)}
                  />
                </View>
              );
            })}
          </Card>
          {g.key === 'urgent' && (
            <Text variant="caption" color="textMuted">
              {t('notifySettings.urgentNote')}
            </Text>
          )}
        </View>
      ))}

      <View style={styles.group}>
        <Text variant="overline" color="textMuted">
          {t('notifySettings.groups.quiet')}
        </Text>
        <Card variant="solid" padding={Spacing.md}>
          <View style={styles.row}>
            <Ionicons name="moon-outline" size={20} color={colors.primary} />
            <View style={styles.flex}>
              <Text variant="bodyStrong">{t('notifySettings.quiet.title')}</Text>
              <Text variant="caption" color="textSecondary">
                {t('notifySettings.quiet.body')}
              </Text>
            </View>
            <Switch value={prefs.quiet.enabled} onValueChange={(enabled) => setQuiet({ enabled })} trackColor={{ true: colors.primary, false: colors.surfaceStrong }} accessibilityLabel={t('notifySettings.quiet.title')} />
          </View>
          {prefs.quiet.enabled && (
            <View style={styles.times}>
              <View style={styles.flex}>
                <TimeField label={t('notifySettings.quiet.from')} value={prefs.quiet.start} onChange={(start) => start && setQuiet({ start })} optional={false} />
              </View>
              <View style={styles.flex}>
                <TimeField label={t('notifySettings.quiet.to')} value={prefs.quiet.end} onChange={(end) => end && setQuiet({ end })} optional={false} />
              </View>
            </View>
          )}
        </Card>
      </View>
      <Text variant="caption" color="textMuted">
        {t('notifySettings.systemNote')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm },
  flex: { flex: 1, gap: 2 },
  times: { flexDirection: 'row', gap: Spacing.md, paddingTop: Spacing.sm },
});
