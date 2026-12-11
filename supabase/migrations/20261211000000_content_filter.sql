-- =============================================================================
-- İçerik filtresi (App Store 1.2): gezgin sohbetindeki mesajlar ile başkalarına görünen ad ve tanıtım
-- yazısı sunucuda kaba söz ve hakaret listesine göre süzülür. Eşleşen metin kaydedilmez; uygulama
-- hint = 'objectionable' ile kullanıcıya düzeltmesini söyler.
--
-- Liste public.moderation_terms tablosundadır. İstemci okuyamaz ve yazamaz (politika yok); destek
-- service_role ile terim ekleyip çıkarabilir, yeni sürüm gerekmez.
--   match = 'word'     : metin kelimelere bölünür, terim tam bir kelimeyse eşleşir ("Scunthorpe" geçer).
--   match = 'contains' : boşluk ve işaretler silinmiş metinde geçerse eşleşir ("f u c k" yakalanır).
--                        Yalnızca başka kelimelerin içinde geçmeyen uzun terimler için kullanın.
-- =============================================================================

create table public.moderation_terms (
  term text primary key check (char_length(term) between 2 and 40),
  match text not null default 'word' check (match in ('word', 'contains')),
  created_at timestamptz not null default now()
);
alter table public.moderation_terms enable row level security;

-- Küçük harfe çevirir, Türkçe ve aksanlı harfleri sadeleştirir, sık kullanılan rakam ve işaret
-- yerine geçmelerini harfe döndürür (0 → o, 1 → i, 3 → e, 4/@ → a, 5/$ → s).
create or replace function public.moderation_normalize(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(
    lower(translate(coalesce(t, ''), 'İ', 'i')),
    'ışğüöçâîûáéíóúñèàùëï0134@$5',
    'isguocaiuaeiounea' || 'ueioieaass'
  );
$$;

create or replace function public.text_is_objectionable(t text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_norm text;
  v_words text[];
  v_squashed text;
begin
  if t is null or char_length(trim(t)) = 0 then
    return false;
  end if;
  v_norm := public.moderation_normalize(t);
  v_words := regexp_split_to_array(v_norm, '[^[:alnum:]]+');
  v_squashed := regexp_replace(v_norm, '[^[:alnum:]]+', '', 'g');
  return exists (
    select 1
    from public.moderation_terms m
    where (m.match = 'word' and public.moderation_normalize(m.term) = any (v_words))
       or (m.match = 'contains' and position(public.moderation_normalize(m.term) in v_squashed) > 0)
  );
end;
$$;

revoke all on function public.text_is_objectionable(text) from public, anon, authenticated;

-- Mesaj gönderilirken veya düzenlenirken.
create or replace function public.messages_content_filter()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.text_is_objectionable(new.body) then
    raise exception 'message contains objectionable content' using errcode = '23514', hint = 'objectionable';
  end if;
  return new;
end;
$$;

create trigger messages_content_filter before insert or update of body on public.messages
  for each row execute function public.messages_content_filter();

-- Ad ve tanıtım yazısı değişirken reddedilir. Kayıt sırasında (ör. Apple'dan gelen ad) hata vermek
-- girişi bozacağı için, yeni profilde uygunsuz ad sessizce boş bırakılır; kullanıcı gezgin modunu
-- açarken ad girmek zorundadır.
create or replace function public.profiles_content_filter()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if public.text_is_objectionable(new.display_name) then
      new.display_name := null;
    end if;
    if public.text_is_objectionable(new.bio) then
      new.bio := null;
    end if;
    return new;
  end if;
  if (new.display_name is distinct from old.display_name and public.text_is_objectionable(new.display_name))
     or (new.bio is distinct from old.bio and public.text_is_objectionable(new.bio)) then
    raise exception 'profile contains objectionable content' using errcode = '23514', hint = 'objectionable';
  end if;
  return new;
end;
$$;

create trigger profiles_content_filter before insert or update of display_name, bio on public.profiles
  for each row execute function public.profiles_content_filter();

-- Başlangıç listesi: açık küfür, cinsel içerik ve hakaretler (uygulamanın dillerinden en yaygınları).
insert into public.moderation_terms (term, match) values
  -- English
  ('fuck', 'contains'), ('motherfucker', 'contains'), ('shit', 'word'), ('bullshit', 'word'),
  ('bitch', 'word'), ('bitches', 'word'), ('cunt', 'word'), ('pussy', 'word'), ('slut', 'word'),
  ('whore', 'word'), ('fag', 'word'), ('faggot', 'word'), ('nigger', 'contains'), ('nigga', 'word'),
  ('retard', 'word'), ('asshole', 'word'), ('twat', 'word'), ('wanker', 'word'), ('porn', 'word'),
  ('nudes', 'word'), ('rapist', 'word'), ('kys', 'word'), ('killyourself', 'contains'),
  -- Türkçe
  ('amk', 'word'), ('aq', 'word'), ('sik', 'word'), ('sikerim', 'word'), ('sikeyim', 'contains'),
  ('siktir', 'contains'), ('sikik', 'word'), ('yarak', 'word'), ('yarrak', 'contains'), ('amcık', 'contains'),
  ('amına', 'word'), ('aminakoy', 'contains'), ('orospu', 'contains'), ('kahpe', 'word'), ('ibne', 'word'),
  ('pezevenk', 'contains'), ('gavat', 'word'), ('şerefsiz', 'word'), ('kaltak', 'word'), ('yavşak', 'word'),
  ('puşt', 'word'), ('götveren', 'contains'),
  -- Deutsch
  ('fotze', 'word'), ('hurensohn', 'contains'), ('wichser', 'word'), ('schlampe', 'word'),
  ('arschloch', 'contains'), ('nutte', 'word'),
  -- Español
  ('puta', 'word'), ('puto', 'word'), ('cabrón', 'word'), ('pendejo', 'word'), ('coño', 'word'),
  ('maricón', 'word'), ('gilipollas', 'contains'), ('hijoputa', 'contains'),
  -- Français
  ('putain', 'word'), ('salope', 'word'), ('connard', 'word'), ('connasse', 'word'), ('enculé', 'word'),
  ('pute', 'word'), ('nique', 'word'),
  -- Italiano
  ('cazzo', 'word'), ('stronzo', 'word'), ('puttana', 'word'), ('vaffanculo', 'contains'),
  -- Português
  ('caralho', 'word'), ('porra', 'word'), ('buceta', 'word'), ('viado', 'word'),
  -- Русский
  ('блядь', 'word'), ('бля', 'word'), ('сука', 'word'), ('хуй', 'word'), ('пизда', 'word'),
  ('ебать', 'word'), ('пидор', 'word'), ('нахуй', 'contains')
on conflict (term) do nothing;
