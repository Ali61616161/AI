-- =============================================================================
-- Okul / grup gezisi: seyahat kurarken "kiminle" sorusuna yeni seçenek. Okulun programı (belge olarak yüklenirse)
-- sabit etkinlik olarak plana girer; yapay zekâ yalnızca boş zamanı güvenli, kısa ve bütçe dostu önerilerle doldurur.
-- Program yoksa plan kendiliğinden oluşturulmaz (uygulama tarafında).
-- =============================================================================
alter type public.companion_type add value if not exists 'school';
