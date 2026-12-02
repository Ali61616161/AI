-- =============================================================================
-- Bildirim tercihleri ve uçuş Canlı Etkinliği.
--  * profiles.notification_prefs: kapalı kategoriler, sessiz saatler, saat dilimi (sunucu push'ları bunu dikkate alır).
--  * live_activity_tokens: kilit ekranındaki uçuş kartının uzaktan (APNs) güncellenmesi için kartın push token'ı ve
--    kartın çevrilmiş etiketleri. Yalnızca kendi kartını yazar/okur; rezervasyon kendi seyahatinde olmalı.
-- =============================================================================

alter table public.profiles
  add column if not exists notification_prefs jsonb not null default '{}'::jsonb
  check (jsonb_typeof(notification_prefs) = 'object' and octet_length(notification_prefs::text) <= 2000);
grant update (notification_prefs) on public.profiles to authenticated;

create table if not exists public.live_activity_tokens (
  token text primary key check (token ~ '^[0-9a-f]{32,256}$'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  labels jsonb not null default '{}'::jsonb check (jsonb_typeof(labels) = 'object' and octet_length(labels::text) <= 4000),
  last_sent text,
  updated_at timestamptz not null default now()
);
create index if not exists live_activity_tokens_reservation_idx on public.live_activity_tokens (reservation_id);
alter table public.live_activity_tokens enable row level security;

create policy "live_activity_tokens: kendi kartlarını okur" on public.live_activity_tokens
  for select to authenticated using (user_id = (select auth.uid()));
create policy "live_activity_tokens: kendi seyahatindeki uçuşa yazar" on public.live_activity_tokens
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.reservations r where r.id = reservation_id and public.is_trip_member(r.trip_id))
  );
create policy "live_activity_tokens: kendi kartını günceller" on public.live_activity_tokens
  for update to authenticated using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.reservations r where r.id = reservation_id and public.is_trip_member(r.trip_id))
  );
create policy "live_activity_tokens: kendi kartını siler" on public.live_activity_tokens
  for delete to authenticated using (user_id = (select auth.uid()));
-- Sunucu yazdığı last_sent'i kullanıcı değiştiremez.
revoke update on public.live_activity_tokens from authenticated;
grant update (reservation_id, labels, updated_at) on public.live_activity_tokens to authenticated;

-- Sosyal bildirim kısıtı: aynı sohbetten aynı gönderenin bildirimi en çok 3 dakikada bir, davet bildirimi bir kez.
-- Yalnızca sunucu (servis rolü) yazar/okur.
create table if not exists public.social_push_sent (
  invite_id uuid not null references public.match_invites (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('invite', 'message')),
  sent_at timestamptz not null default now(),
  primary key (invite_id, sender_id, kind)
);
alter table public.social_push_sent enable row level security;
