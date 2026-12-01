-- Kameradan "Bu ne?" (bina, heykel, tablo tanıma) için ayrı günlük kota.
alter type public.quota_feature add value if not exists 'landmark_scan';
