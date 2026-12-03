import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { haptic } from '@/lib/haptics';
import { formatDayShort } from '@/lib/format';
import { useSessionStore } from '@/stores/session-store';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { uploadJournalPhoto, usePhotoUrls, useSaveJournalEntry, type SaveEntryInput } from './api';
import { JOURNAL_MOODS, MAX_NOTE, MAX_PHOTOS, MAX_PLACES, MOOD_EMOJI, nextPrompt, promptIndex, type JournalEntry, type JournalMood } from './logic';

/** Yazmayı bıraktıktan sonra otomatik kayda kadar beklenen süre. */
const AUTOSAVE_MS = 1200;

type Draft = { note: string; mood: JournalMood | null; photos: string[]; places: string[] };
const draftOf = (e: JournalEntry | undefined): Draft => ({ note: e?.note ?? '', mood: e?.mood ?? null, photos: e?.photos ?? [], places: e?.places ?? [] });
const sameDraft = (a: Draft, b: Draft) => a.note.trim() === b.note.trim() && a.mood === b.mood && a.photos.join('|') === b.photos.join('|') && a.places.join('|') === b.places.join('|');

/**
 * Tek günün günlüğü: emoji ruh hâli, not, gidilen yerler ve fotoğraflar. Değişiklikler kendiliğinden kaydedilir.
 * Bugün açık gelir; geçmiş günler kısa önizleme olarak kapalı durur, dokununca açılır. Kişiseldir; yalnızca yazan görür.
 */
export function JournalDay({
  tripId,
  date,
  entry,
  placeOptions = [],
  dayNo,
  isToday = false,
}: {
  tripId: string;
  date: string;
  entry: JournalEntry | undefined;
  placeOptions?: string[];
  dayNo?: number | null;
  isToday?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const userId = useSessionStore((s) => s.session?.user.id ?? null);
  const save = useSaveJournalEntry();
  const [open, setOpen] = useState(isToday);
  const [draft, setDraft] = useState<Draft>(() => draftOf(entry));
  const [base, setBase] = useState<Draft>(() => draftOf(entry));
  const [prompt, setPrompt] = useState(() => promptIndex(date));
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { data: urls } = usePhotoUrls(draft.photos);
  const dirty = !sameDraft(draft, base);

  // Otomatik kayıt: son değişiklikten kısa süre sonra; ekran kapanırken bekleyen değişiklik de kaydedilir.
  const pending = useRef<SaveEntryInput | null>(null);
  const mutate = useRef(save.mutate);
  useEffect(() => {
    mutate.current = save.mutate;
  }, [save.mutate]);
  useEffect(() => {
    if (!dirty || uploading) return;
    const input: SaveEntryInput = { tripId, date, ...draft, previousPhotos: base.photos };
    pending.current = input;
    const timer = setTimeout(() => {
      pending.current = null;
      mutate.current(input, {
        onSuccess: () => {
          setBase(draft);
          setFailed(false);
        },
        onError: () => setFailed(true),
      });
    }, AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [draft, base, dirty, uploading, tripId, date, attempt]);
  useEffect(
    () => () => {
      if (pending.current) mutate.current(pending.current);
    },
    [],
  );

  const edit = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  async function addPhotos(source: 'camera' | 'library') {
    const room = MAX_PHOTOS - draft.photos.length;
    if (!userId || room <= 0) return;
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) return;
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 0.9, allowsMultipleSelection: true, selectionLimit: room });
    if (result.canceled) return;
    setUploading(true);
    setFailed(false);
    try {
      const added: string[] = [];
      for (const asset of result.assets.slice(0, room)) added.push(await uploadJournalPhoto(asset.uri, userId, tripId));
      setDraft((d) => ({ ...d, photos: [...d.photos, ...added].slice(0, MAX_PHOTOS) }));
    } catch {
      setFailed(true);
    } finally {
      setUploading(false);
    }
  }

  // Seçilmiş ama artık plan listesinde olmayan yerler (ör. "Bu ne?" ile eklenen) de görünsün.
  const placeList = [...new Set([...placeOptions, ...draft.places])];
  const written = !sameDraft(draft, draftOf(undefined));
  const status = save.isPending ? t('journal.saving') : failed ? t('common.error') : !dirty && written ? t('journal.saved') : null;

  return (
    <View style={[styles.box, { backgroundColor: colors.surface, borderColor: isToday ? colors.primary + '66' : colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          haptic.tap();
          setOpen((o) => !o);
        }}
        style={styles.header}>
        <View style={[styles.badge, { backgroundColor: draft.mood ? colors.primary + '22' : colors.surfaceMuted }]}>
          {draft.mood ? <Text style={styles.badgeEmoji}>{MOOD_EMOJI[draft.mood]}</Text> : <Ionicons name="book-outline" size={20} color={colors.textSecondary} />}
        </View>
        <View style={styles.flex}>
          {!!dayNo && (
            <Text variant="overline" color="textMuted">
              {t('journal.dayN', { n: dayNo })}
            </Text>
          )}
          <Text variant="subtitle">{formatDayShort(date)}</Text>
        </View>
        {isToday && (
          <View style={[styles.today, { backgroundColor: colors.primary }]}>
            <Text variant="caption" style={{ color: colors.onPrimary }}>
              {t('journal.today')}
            </Text>
          </View>
        )}
        {!isToday && written && <Ionicons name="checkmark-circle" size={20} color={colors.success} />}
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
      </Pressable>

      {!open ? (
        <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={styles.preview}>
          {draft.note.trim() ? (
            <Text variant="body" color="textSecondary" numberOfLines={2}>
              {draft.note.trim()}
            </Text>
          ) : (
            <Text variant="body" color="textMuted">
              {written ? t('journal.noNote') : t('journal.tapToWrite')}
            </Text>
          )}
          {(draft.photos.length > 0 || draft.places.length > 0) && (
            <View style={styles.previewRow}>
              {draft.photos.slice(0, 5).map((p) => (
                <View key={p} style={[styles.thumb, { backgroundColor: colors.border }]}>
                  {urls?.get(p) ? <Image source={{ uri: urls.get(p) }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={t('journal.photo')} /> : null}
                </View>
              ))}
              {draft.places.length > 0 && (
                <View style={styles.inline}>
                  <Ionicons name="location" size={14} color={colors.textMuted} />
                  <Text variant="caption" color="textMuted">
                    {draft.places.length}
                  </Text>
                </View>
              )}
            </View>
          )}
        </Pressable>
      ) : (
        <>
          <Text variant="overline" color="textMuted">
            {t('journal.moodQuestion')}
          </Text>
          <View style={styles.moods} accessibilityRole="radiogroup">
            {JOURNAL_MOODS.map((m) => {
              const on = draft.mood === m;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(`journal.moods.${m}`)}
                  onPress={() => {
                    haptic.select();
                    edit({ mood: on ? null : m });
                  }}
                  style={[styles.mood, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary + '26' : 'transparent' }]}>
                  <Text style={[styles.moodEmoji, { opacity: draft.mood && !on ? 0.45 : 1 }]}>{MOOD_EMOJI[m]}</Text>
                  <Text variant="caption" numberOfLines={1} style={[styles.moodLabel, { color: on ? colors.primary : colors.textMuted }]}>
                    {t(`journal.moods.${m}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={draft.note}
            onChangeText={(note) => edit({ note })}
            multiline
            maxLength={MAX_NOTE}
            placeholder={t(`journal.prompts.${prompt}` as 'journal.prompts.0')}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t('journal.placeholder')}
            style={[Typography.body, styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
          />
          <View style={styles.noteBar}>
            {!draft.note && (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setPrompt(nextPrompt)} style={styles.inline}>
                <Ionicons name="shuffle" size={14} color={colors.primary} />
                <Text variant="caption" color="primary">
                  {t('journal.anotherPrompt')}
                </Text>
              </Pressable>
            )}
            <View style={styles.flex} />
            {draft.note.length > MAX_NOTE * 0.8 && (
              <Text variant="caption" color="textMuted">
                {draft.note.length}/{MAX_NOTE}
              </Text>
            )}
          </View>

          {placeList.length > 0 && (
            <View style={styles.block}>
              <Text variant="overline" color="textMuted">
                {t('journal.placesTitle')}
              </Text>
              <View style={styles.wrap}>
                {placeList.map((name) => {
                  const on = draft.places.includes(name);
                  return (
                    <Chip
                      key={name}
                      icon={on ? 'checkmark-circle' : 'location-outline'}
                      label={name}
                      selected={on}
                      onPress={() => {
                        haptic.select();
                        edit({ places: on ? draft.places.filter((x) => x !== name) : draft.places.length >= MAX_PLACES ? draft.places : [...draft.places, name] });
                      }}
                    />
                  );
                })}
              </View>
            </View>
          )}

          <View style={styles.block}>
            <Text variant="overline" color="textMuted">
              {t('journal.photosTitle', { n: draft.photos.length, max: MAX_PHOTOS })}
            </Text>
            <View style={styles.wrap}>
              {draft.photos.map((p) => (
                <View key={p} style={[styles.photo, { backgroundColor: colors.border }]}>
                  {urls?.get(p) ? <Image source={{ uri: urls.get(p) }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={t('journal.photo')} /> : null}
                  <Pressable accessibilityRole="button" accessibilityLabel={t('journal.removePhoto')} hitSlop={6} onPress={() => edit({ photos: draft.photos.filter((x) => x !== p) })} style={styles.remove}>
                    <Ionicons name="close" size={14} color="#fff" />
                  </Pressable>
                </View>
              ))}
              {draft.photos.length < MAX_PHOTOS &&
                (uploading ? (
                  <View style={[styles.photo, styles.add, { borderColor: colors.border }]}>
                    <ActivityIndicator color={colors.primary} />
                  </View>
                ) : (
                  <>
                    <Pressable accessibilityRole="button" accessibilityLabel={t('journal.takePhoto')} onPress={() => addPhotos('camera')} style={[styles.photo, styles.add, { borderColor: colors.border }]}>
                      <Ionicons name="camera-outline" size={22} color={colors.textSecondary} />
                      <Text variant="caption" color="textMuted" numberOfLines={1}>
                        {t('journal.takePhoto')}
                      </Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={t('journal.addPhoto')} onPress={() => addPhotos('library')} style={[styles.photo, styles.add, { borderColor: colors.border }]}>
                      <Ionicons name="images-outline" size={22} color={colors.textSecondary} />
                      <Text variant="caption" color="textMuted" numberOfLines={1}>
                        {t('journal.gallery')}
                      </Text>
                    </Pressable>
                  </>
                ))}
            </View>
          </View>

          {status && (
            <View style={styles.inline}>
              {save.isPending ? (
                <ActivityIndicator size="small" color={colors.textMuted} />
              ) : (
                <Ionicons name={failed ? 'alert-circle' : 'checkmark-circle'} size={14} color={failed ? colors.danger : colors.success} />
              )}
              <Text variant="caption" color={failed ? 'danger' : save.isPending ? 'textMuted' : 'success'}>
                {status}
              </Text>
              {failed && (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => {
                    setFailed(false);
                    setAttempt((n) => n + 1);
                  }}>
                  <Text variant="caption" color="primary">
                    {t('common.retry')}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  badge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  badgeEmoji: { fontSize: 26, lineHeight: 32 },
  today: { paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: Radius.pill },
  flex: { flex: 1 },
  preview: { gap: Spacing.sm },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  thumb: { width: 40, height: 40, borderRadius: Radius.sm, overflow: 'hidden' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  moods: { flexDirection: 'row', gap: Spacing.xs },
  mood: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: Spacing.sm, borderRadius: Radius.md, borderWidth: 1 },
  moodEmoji: { fontSize: 28, lineHeight: 34 },
  moodLabel: { fontSize: 11 },
  input: { minHeight: 110, padding: Spacing.md, borderRadius: Radius.md, borderWidth: 1, textAlignVertical: 'top' },
  noteBar: { flexDirection: 'row', alignItems: 'center', marginTop: -Spacing.xs },
  block: { gap: Spacing.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  photo: { width: 80, height: 80, borderRadius: Radius.md, overflow: 'hidden' },
  add: { alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderStyle: 'dashed', backgroundColor: 'transparent', paddingHorizontal: 4 },
  remove: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});
