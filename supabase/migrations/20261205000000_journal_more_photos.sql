-- Günlükte gün başına fotoğraf sınırı 4 → 8.
alter table public.journal_entries drop constraint if exists journal_entries_photos_check;
alter table public.journal_entries add constraint journal_entries_photos_check check (cardinality(photos) <= 8);
