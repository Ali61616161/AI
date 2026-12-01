import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ModalHeader } from '@/components/ui/modal-header';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { uploadJournalPhoto, useJournal, useSaveJournalEntry } from '@/features/journal/api';
import { appendToEntry } from '@/features/journal/append';
import { getCurrentLocation } from '@/features/plan/replan';
import { useIdentify } from '@/features/translate/api';
import { translateErrorKey } from '@/features/translate/error-text';
import { useTrip } from '@/features/trips/queries';
import { todayIsoDate } from '@/lib/format';
import { useSessionStore } from '@/stores/session-store';
import { Radius, Spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Fotoğrafı küçültüp JPEG base64'e çevirir (yükleme süresi ve AI maliyeti için). */
async function prepare(uri: string): Promise<{ base64: string; uri: string }> {
  const image = await ImageManipulator.manipulate(uri).resize({ width: 1400 }).renderAsync();
  const saved = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
  return { base64: saved.base64!, uri: saved.uri };
}

/**
 * Kameradan "Bu ne?": bir binaya, heykele ya da tabloya kamerayı tut; Yola ne olduğunu ve kısa tarihini anlatır.
 * Seyahatten açıldıysa sonuç tek dokunuşla o günün günlüğüne (ve okul raporuna) eklenir.
 */
export default function IdentifyScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const { data: trip } = useTrip(tripId);
  const userId = useSessionStore((s) => s.session?.user.id ?? null);
  const identify = useIdentify();
  const journal = useJournal(tripId);
  const saveEntry = useSaveJournalEntry();
  const [preview, setPreview] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [saved, setSaved] = useState(false);

  async function pick(source: 'camera' | 'library') {
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) return;
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 0.9 });
    if (result.canceled || !result.assets[0]) return;
    setPreparing(true);
    setSaved(false);
    try {
      const [image, near] = await Promise.all([prepare(result.assets[0].uri), source === 'camera' ? getCurrentLocation().catch(() => null) : Promise.resolve(null)]);
      setPreview(image.uri);
      identify.mutate({ base64: image.base64, mimeType: 'image/jpeg', target: i18n.language, near, city: trip?.trip_destinations[0]?.city ?? null });
    } finally {
      setPreparing(false);
    }
  }

  const landmark = identify.data?.landmark;
  const today = todayIsoDate();
  const inTrip = Boolean(tripId && trip?.start_date && trip.end_date && trip.start_date <= today && today <= trip.end_date);

  async function addToJournal() {
    if (!tripId || !userId || !landmark) return;
    const photo = preview ? await uploadJournalPhoto(preview, userId, tripId).catch(() => null) : null;
    const entry = journal.data?.find((e) => e.entry_date === today);
    const text = [landmark.summary, landmark.history, ...landmark.facts.map((f) => `• ${f}`)].filter(Boolean).join('\n');
    const next = appendToEntry(entry, { title: landmark.name ?? t('identify.unknownTitle'), text, place: landmark.name, photo });
    await saveEntry.mutateAsync({ tripId, date: today, ...next });
    setSaved(true);
  }

  const busy = identify.isPending || preparing;

  return (
    <Screen>
      <ModalHeader title={t('identify.title')} subtitle={t('identify.subtitle')} />
      <View style={styles.row}>
        <Button title={t('translate.takePhoto')} icon="camera" onPress={() => pick('camera')} disabled={busy} style={styles.flex} />
        <Button title={t('translate.choosePhoto')} variant="secondary" icon="images-outline" onPress={() => pick('library')} disabled={busy} style={styles.flex} />
      </View>

      {preview && <Image source={{ uri: preview }} contentFit="cover" style={[styles.preview, { backgroundColor: colors.surfaceMuted }]} accessibilityIgnoresInvertColors />}

      {busy && (
        <View style={styles.row}>
          <ActivityIndicator color={colors.primary} />
          <Text variant="body" color="textSecondary">
            {t('identify.looking')}
          </Text>
        </View>
      )}

      {identify.error && (
        <Text variant="body" color="danger">
          {t(translateErrorKey(identify.error))}
        </Text>
      )}

      {landmark && !busy && (
        <Card variant="glow" padding={Spacing.lg}>
          <View style={styles.gap}>
            <Text variant="title">{landmark.name ?? t('identify.unknownTitle')}</Text>
            {!landmark.recognized && (
              <Text variant="caption" color="warning">
                {t('identify.notSure')}
              </Text>
            )}
            {landmark.recognized && landmark.confidence === 'medium' && (
              <Text variant="caption" color="textMuted">
                {t('identify.probably')}
              </Text>
            )}
            {!!landmark.summary && <Text variant="body">{landmark.summary}</Text>}
            {landmark.history && (
              <Text variant="body" color="textSecondary">
                {landmark.history}
              </Text>
            )}
            {landmark.facts.map((f) => (
              <View key={f} style={styles.fact}>
                <Ionicons name="sparkles" size={14} color={colors.primary} />
                <Text variant="caption" style={styles.flex}>
                  {f}
                </Text>
              </View>
            ))}
            {landmark.tip && (
              <View style={[styles.tip, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="bulb-outline" size={16} color={colors.warning} />
                <Text variant="caption" style={styles.flex}>
                  {landmark.tip}
                </Text>
              </View>
            )}
            <Text variant="caption" color="textMuted">
              {t('identify.aiNote')}
            </Text>
            {inTrip && (
              <Button
                title={saved ? t('identify.added') : t('identify.addToJournal')}
                icon={saved ? 'checkmark-circle' : 'book-outline'}
                variant={saved ? 'secondary' : 'primary'}
                disabled={saved}
                loading={saveEntry.isPending}
                onPress={addToJournal}
              />
            )}
          </View>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  gap: { gap: Spacing.sm },
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.lg },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, padding: Spacing.sm, borderRadius: Radius.md },
});
