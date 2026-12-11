import * as WebBrowser from 'expo-web-browser';
import { Linking, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Brand } from '@/config/brand';
import { Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { answerAiConsent, useAiConsentStore } from './ai-consent';

/**
 * Yapay zeka veri izni penceresi (App Store 5.1.2(i)). Kök düzende bir kez durur; bir AI özelliği
 * izin yokken çağrıldığında açılır. Hangi verinin kime gittiği açıkça yazılır.
 */
export function AiConsentSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const visible = useAiConsentStore((s) => s.prompting);

  const openPrivacy = () => {
    const url = Brand.legal.privacyUrl;
    WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => answerAiConsent(false)}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ScrollView contentContainerStyle={styles.content}>
            <Text variant="title">{t('aiConsent.title')}</Text>
            <Text variant="body" color="textSecondary">
              {t('aiConsent.body')}
            </Text>
            <View style={styles.list}>
              {(['plans', 'documents', 'photos', 'travelInfo'] as const).map((k) => (
                <Text key={k} variant="body" color="textSecondary">
                  {`• ${t(`aiConsent.items.${k}`)}`}
                </Text>
              ))}
            </View>
            <Text variant="caption" color="textSecondary">
              {t('aiConsent.footer')}
            </Text>
            <Text variant="caption" color="primary" style={styles.link} onPress={openPrivacy} accessibilityRole="link">
              {t('legal.privacy')}
            </Text>
          </ScrollView>
          <Button title={t('aiConsent.allow')} onPress={() => answerAiConsent(true)} />
          <Button title={t('aiConsent.notNow')} variant="ghost" onPress={() => answerAiConsent(false)} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg, backgroundColor: 'rgba(0,0,0,0.6)' },
  card: { width: '100%', maxWidth: 420, maxHeight: '85%', gap: Spacing.sm, padding: Spacing.xl, borderRadius: Radius.xl, borderWidth: 1 },
  content: { gap: Spacing.md, paddingBottom: Spacing.sm },
  list: { gap: Spacing.xs },
  link: { textDecorationLine: 'underline' },
});
