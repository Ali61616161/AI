// Günlüğe dışarıdan (ör. "Bu ne?") bir not eklemek: o günün kaydına eklenir, sınırlar korunur. Saf mantık.
import { MAX_NOTE, MAX_PHOTOS, MAX_PLACES, type JournalEntry } from './logic.ts';

export type JournalAddition = { title: string; text: string; place?: string | null; photo?: string | null };

export function appendToEntry(entry: Pick<JournalEntry, 'note' | 'photos' | 'places' | 'mood'> | null | undefined, add: JournalAddition) {
  const block = `📍 ${add.title}\n${add.text}`.trim();
  const prev = entry?.note.trim() ?? '';
  const note = (prev ? `${prev}\n\n${block}` : block).slice(0, MAX_NOTE);
  const photos = [...(entry?.photos ?? [])];
  if (add.photo && photos.length < MAX_PHOTOS) photos.push(add.photo);
  const places = [...(entry?.places ?? [])];
  if (add.place && !places.includes(add.place) && places.length < MAX_PLACES) places.push(add.place);
  return { note, photos, places, mood: entry?.mood ?? null, previousPhotos: entry?.photos ?? [] };
}
