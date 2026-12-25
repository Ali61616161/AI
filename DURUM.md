# DURUM

**Yola**: biletini ya da şehir ve tarihlerini alıp saat saat gezi planı çıkaran, seyahat boyunca yol gösteren mobil uygulama.
**Kim için:** kendi başına, sevgilisiyle, ailesiyle ya da arkadaşlarıyla gezenler (16 dil).
**Şu an:** iPhone sürümü 1.0.0 (derleme 71) TestFlight'ta. Aşağıdaki işler `iyilestirme` dalında, henüz push edilmedi ve hiçbir derlemede yok.

## Seçilen 5 iyileştirme (önem sırasıyla)

| # | Sorun | Durum |
|---|---|---|
| 1 | İlk açılışta "Başlayalım" kayıt yerine giriş ekranını açıyor; düğmeler nedensiz gri; hatalar İngilizce ya da yanlış | ✅ Bitti: "Başlayalım" kayda gider, giriş ayrı düğme; onay eksikse nedeni yazar; internet / çok deneme / yanlış şifre ayrı anlatılır; kodu tekrar göndermede geri sayım ve onay var |
| 2 | Pro ekranında fiyatlar yüklenemezse düğme sonsuza dek "Yükleniyor…" kalıyor | ✅ Bitti: açıklama ve "Tekrar dene" çıkıyor; geri yükleme hatası görünüyor; ödeme alınıp hesaba işlenmezse ikinci kez ücret alınmadan yineleniyor |
| 3 | Seyahatler yüklenirken ya da hata olunca ana ekran "hiç seyahatin yok" gibi görünüyor | ✅ Bitti: yüklenirken bekleme kartı, hatada "Tekrar dene"; Seyahatlerim sekmesinde de aynı |
| 4 | İnternetsizken "Seyahati oluştur" sonsuza dek dönüyor | ✅ Bitti: hata hemen düğmenin üstünde yazar, girilenler kaybolmaz; plan üretilirken internet koparsa seyahat yine açılır; seyahat ekranı yüklenirken kapatma, hatada "Tekrar dene" var |
| 5 | Metinler: kesilen "Seyahatleri…" sekmesi, çevrilmemiş "Backpacker / Smart-Casual", karışan sen/siz | ✅ Bitti: 16 dilde ana ekran ve seyahat ekranında kesilen yazı kalmadı; bütçe adları sadeleşti (Ekonomik / Orta / Lüks); sen diline çevrildi |

## Nasıl doğrulandı

- Her maddeden sonra: tip kontrolü, lint, 16 dil dosyası karşılaştırması, birim testleri (379 test) ve web derlemesi.
- Uygulama, canlı sisteme dokunmayan yerel bir sunucuyla tarayıcıda 375×667 (iPhone SE) boyutunda gezildi: kayıt, giriş, tanışma soruları, seyahat oluşturma, hata ve internetsiz durumları, koyu ve açık tema.
- Pro ekranı sahte bir mağazayla denendi (gerçek satın alma değil).
- iOS ve Android paketleri hatasız oluşuyor.

## Doğrulanamayanlar

- Gerçek telefonda hiçbir değişiklik denenmedi (Apple/Google ile giriş, klavye, satın alma, bildirim).
- Gerçek ya da deneme (sandbox) satın alma.
- Yeni çeviriler anadili konuşan biri tarafından okunmadı.

## Kalanlar (kod tarafı, acil değil)

- Sunucu cevap vermezken hata kartı yaklaşık 15 saniyede çıkıyor (kütüphanenin tekrar denemeleri); kısaltılabilir.
- Gizlilik bildiriminde (`app.config.ts`) `NSPrivacyTracking: false` yazıyor, ama uygulama reklam için izleme izni istiyor. Apple incelemesi öncesi reklam sağlayıcının belgesiyle karşılaştırılmalı.
- Yayından sonra: çevrimdışı harita, iPad, Apple Watch, Expo SDK 58.

## Yayın için senin yapman gerekenler

1. **Bu dalı onayla:** `iyilestirme` main'e alınıp yeni derleme alınmalı. Derleme 71'de bu düzeltmeler yok.
2. **Telefonda dene:** yeni hesap aç, seyahat oluştur, deneme (sandbox) hesabıyla Pro satın al ve geri yükle.
3. **App Store Connect → Business:** Paid Apps sözleşmesi, banka ve vergi bilgileri "Active" olmalı.
4. **Ürünler:** `yola_pro_monthly`, `yola_pro_yearly`, `yola_trip_pass` "Ready to Submit" olmalı ve sürüme eklenmeli (her birine ekran görüntüsü).
5. **Supabase sırları:** `APNS_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID` (uçuş kartının uzaktan güncellenmesi için). Değerleri sohbete yazma.
6. **Mağaza sayfası:** 6,9 inç iPhone ekran görüntüleri; gizlilik adresi https://ali61616161.github.io/AI/privacy, koşullar https://ali61616161.github.io/AI/terms, destek adresi.
7. **Formlar:** yaş sınırı (kullanıcı içeriği ve mesajlaşma: evet), App Privacy (izleme ve reklam kimliği: evet).
8. **İnceleme hesabı:** şifreli, ücretsiz planda bir deneme hesabı ve inceleme notu.
9. **Güvenlik:** Google Cloud bütçe uyarısı kur; sohbete yapıştırılan Transitland anahtarını iptal et.
10. Yeni derlemeyi seç ve incelemeye gönder.

## Kararsız kalınca seçilenler

- "Başlayalım" kayda gider, eski kullanıcılar için altına ayrı "Giriş yap" eklendi (tanıtım ve 5 tanışma sorusu aynen kaldı).
- Onay kutusu işaretlenmeden düğmeler artık gri değil, basınca neden yazıyor; onay yine zorunlu.
- Kesilen yazılar için metni kısaltmak yerine düğmelerde iki satıra izin verildi.
