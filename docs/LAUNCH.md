# Yayına çıkış kontrol listesi (15. adım)

Kod yayına hazır; aşağıdakiler hesaplar ve anahtarlar bağlanınca yapılır. Anahtarları sohbete
yapıştırmayın: bulut ortamının değişkenlerine (veya EAS / Supabase sırlarına) bu adlarla ekleyin.

## 1. Supabase

| Değişken | Nereden |
|---|---|
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` | Supabase hesabı → yeni proje |

```bash
npx supabase link --project-ref $SUPABASE_PROJECT_REF
npx supabase db push
npm run db:types
npx supabase secrets set GEMINI_API_KEY=... GOOGLE_MAPS_API_KEY=... GOOGLE_TRANSLATE_API_KEY=... \
  REVENUECAT_SECRET_KEY=... REVENUECAT_WEBHOOK_AUTH=... [AFFILIATE_*=...]
for f in parse-document generate-itinerary replan places translate travel-info trip-report subscription delete-account; do npx supabase functions deploy $f; done
npx supabase functions deploy revenuecat-webhook --no-verify-jwt
```

- **Apple ile girişin iptali (App Store 5.1.1(v), Apple TN3194):** Apple ile giren kullanıcı hesabını silince Apple'daki yetkisi de iptal edilir. Apple Developer → Certificates, IDs & Profiles → Keys'te "Sign in with Apple" açık bir anahtar oluşturun (APNs anahtarı bu yetki eklenirse aynı olabilir) ve şu sırları ekleyin: `APPLE_SIGNIN_KEY` (.p8 içeriği), `APPLE_SIGNIN_KEY_ID`, `APPLE_TEAM_ID`, isteğe bağlı `APPLE_CLIENT_ID` (varsayılan `com.akturangroup.yola`). Sırlar yoksa hesap yine silinir, iptal atlanır ve `delete-account` günlüğüne uyarı yazılır.
- **İçerik filtresi (App Store 1.2):** gezgin sohbeti, görünen ad ve tanıtım yazısı `public.moderation_terms` listesine göre sunucuda süzülür. Terim eklemek için SQL düzenleyicide: `insert into public.moderation_terms (term, match) values ('kelime', 'word');`
- Auth → Email: giriş e-postası şablonunda **kod** (`{{ .Token }}`) gösterilmeli; özel SMTP (ör. Resend, `RESEND_API_KEY`) bağlanmalı.
- Auth → URL Configuration: `yola://` yönlendirmesi.
- Storage: `documents` bucket'ı migration ile oluşur (özel).
- Realtime: `messages` ve `match_invites` yayına migration ile eklenir.

## 2. Google Cloud

| Değişken | API'ler |
|---|---|
| `GOOGLE_MAPS_API_KEY` (sunucu) | Places API (New), Weather API, Cloud Translation API, **Routes API** ("Nasıl giderim?" toplu taşıma/araba/yürüyüş güzergahı) — anahtarı bu API'lerle sınırlayın |
| `GOOGLE_MAPS_ANDROID_API_KEY` (uygulama) | Maps SDK for Android — anahtarı `com.akturangroup.yola` paketi ve imza SHA-1 ile sınırlayın |
| `GEMINI_API_KEY` | Google AI Studio |

Not: Google Places içerik saklama kuralları gereği plan kalemlerindeki puan/yorum sayısı `place_checked_at` ile tutulur; uzun süreli saklama yerine periyodik yenileme veya gösterimde canlı sorgu kararı bu adımda verilecek.

### Ulaşım ve ortaklık (affiliate) bağlantıları

Güzergahlar Google Routes API'den gelir: Google'a tarifelerini veren dünyadaki ulusal ve özel
demiryolları, bölgesel trenler, metro, tramvay, otobüs, feribot, teleferik ve fünikülerler. Her adımda
işletmecinin resmi sitesi gösterilir. Bilet bağlantıları `supabase/functions/_shared/transport.ts`
içinde araç ve bölgeye göre seçilir. Kimlik girilmeden de çalışır (Rome2rio her yer/her araç,
Google Flights uçuş), ama komisyon kazanılmaz. Ortaklık programına kabul edilince panelden alınan
"deep link" şablonu Supabase sırrı olarak eklenir. Yer tutucular: `{from} {to} {date} {adults} {lang} {from_iata} {to_iata}`.

| Sır | Ortak | Kullanıldığı yer |
|---|---|---|
| `AFFILIATE_BOOKING_URL` | Booking.com | Otel önerileri |
| `AFFILIATE_GETYOURGUIDE_URL`, `AFFILIATE_TIQETS_URL` | GetYourGuide, Tiqets | Müze/etkinlik biletleri |
| `AFFILIATE_TRAINLINE_URL`, `AFFILIATE_OMIO_URL` | Trainline, Omio | Avrupa tren/otobüs (Omio uçak da) |
| `AFFILIATE_12GO_URL` | 12Go | Asya tren, otobüs, feribot |
| `AFFILIATE_FERRYHOPPER_URL` | Ferryhopper | Avrupa feribotları |
| `AFFILIATE_BUSBUD_URL` | Busbud | Amerika ve dünya otobüsleri |
| `AFFILIATE_KIWI_URL`, `AFFILIATE_SKYSCANNER_URL` | Kiwi.com, Skyscanner | Uçuşlar |
| `AFFILIATE_DISCOVERCARS_URL` | DiscoverCars | Araç kiralama (araba ile kaçamaklar) |
| `AFFILIATE_ROME2RIO_URL` | Rome2rio | Varsayılan yedeğin yerine (isteğe bağlı) |

Şablon `https://` ile başlamalı ve en az bir yer tutucu içermelidir; aksi hâlde yok sayılır.

### Uçuş, fiyat takibi, eSIM (isteğe bağlı sırlar)

| Sır / değişken | Ne için | Nereden |
|---|---|---|
| `AERODATABOX_KEY` (Supabase sırrı) | Uçuş durumu ve gecikme/iptal bildirimi | RapidAPI → AeroDataBox (BASIC ücretsiz); `x-rapidapi-key` değeri |
| `TRAVELPAYOUTS_TOKEN` (Supabase sırrı) | Uçak bileti fiyat takibi (6 saatte bir kontrol) | travelpayouts.com (ücretsiz kayıt) → Profil → API token. Yoksa takip kaydedilir ama kontrol yapılmaz |
| `TRAVELPAYOUTS_MARKER` (Supabase sırrı) | Bugün sekmesindeki "fırsatlar" bilet bağlantılarına ortak numarası eklenir (komisyon) | Travelpayouts paneli → Profil → "Marker" (herkese açık bir sayı). Yoksa bağlantı düz açılır |
| `AFFILIATE_BOOKING_URL` (Supabase sırrı) | Otel bağlantılarına ortaklık kimliği | Booking.com ortaklık paneli (ya da Awin/Travelpayouts) → arama bağlantısı şablonu; `{query} {checkin} {checkout} {adults} {children} {lang}` yer tutucuları. Yoksa düz arama bağlantısı |
| `AFFILIATE_ESIM_AIRALO_URL`, `AFFILIATE_ESIM_HOLAFLY_URL`, `AFFILIATE_ESIM_SAILY_URL` (Supabase sırrı) | eSIM kartındaki bağlantılara ortaklık (uygulamayı yeniden derlemeden) | Ortaklık panelindeki deep link şablonu, hedef adres yerine `{url}` (ör. `https://airalo.pxf.io/c/123/456/789?u={url}`). `EXPO_PUBLIC_AFFILIATE_*` değişkenleri yedek olarak durur |
| `AFFILIATE_AMAZON_TAGS` (Supabase sırrı) | Bavul listesindeki "satın al" bağlantıları (Amazon) | Amazon Associates mağaza kimlikleri, JSON: `{"TR":"yola-21","DE":"yola0d-21","US":"yola-20"}` (her mağaza ülkesinin kendi kimliği). Yoksa düz arama bağlantısı |
| `EXPO_PUBLIC_AFFILIATE_AIRALO`, `EXPO_PUBLIC_AFFILIATE_HOLAFLY`, `EXPO_PUBLIC_AFFILIATE_SAILY` (EAS değişkeni) | eSIM kartındaki bağlantılara komisyon | Ortaklık panelindeki "deep link" şablonu, hedef adres yerine `{url}` yazılmış (ör. `https://airalo.pxf.io/c/123/456/789?u={url}`). Yoksa düz bağlantı açılır |

Bildirimler (uçuş + fiyat) yalnızca `ENABLE_PUSH=1` ile derlenen sürümde çalışır (`production-push` profili).
Kilit ekranı / Dynamic Island etkinliği ve ana ekran widget'ı yalnızca `ENABLE_WIDGET=1` ile derlenen sürümde çalışır.

## 3. RevenueCat ve mağaza ürünleri

1. App Store Connect ve Play Console'da ürünler: `yola_trip_pass` (tüketilmeyen / tek seferlik), `yola_pro_monthly`, `yola_pro_yearly` (otomatik yenilenen, aynı abonelik grubunda).
2. RevenueCat: proje, iOS ve Android uygulamaları, ürünler, "pro" entitlement ve varsayılan offering (Trip Pass dahil).
3. Uygulama anahtarları (EAS ortam değişkeni): `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`.
4. Sunucu: `REVENUECAT_SECRET_KEY` (v1 secret), webhook adresi `https://<proje>.supabase.co/functions/v1/revenuecat-webhook`, Authorization değeri `REVENUECAT_WEBHOOK_AUTH`.

## 4. EAS (Expo)

```bash
npx eas-cli@latest login            # EXPO_TOKEN
npx eas-cli@latest init             # projectId app.config'e eklenir
npx expo install expo-updates       # OTA güncellemeler (projectId gerektirir)
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value ...
# aynı şekilde: EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, EXPO_PUBLIC_REVENUECAT_*, GOOGLE_MAPS_ANDROID_API_KEY
npx eas-cli@latest build --profile development --platform all   # cihazda test
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --profile production                  # eas.json → ascAppId doldurulmalı
```

## 5. Mağazalar

- Apple Developer Program ve Google Play Console hesapları (şirket adına: D-U-N-S).
- `src/config/brand.json` → `legal` bloğu (şirket, adres, e-posta) doldurulur, `npm run legal:export`, GitHub Pages açılır.
- `store/README.md`: metinler, yaş sınırı, gizlilik etiketleri, veri güvenliği formu, inceleme hesabı.
- Google Play: yeni kişisel hesaplarda 12 test kullanıcısıyla 14 gün kapalı test.

## 6. Canlı test (gerçek anahtarlarla)

- Bilet okuma (gerçek PDF/ekran görüntüsü), rota kalitesi, Planı Değiştir, mekan doğrulama doğruluğu
- Konuşma çevirisi (iOS/Android ses tanıma izinleri), kamera çevirisi
- Satın alma (sandbox) → plan değişimi, webhook, geri yükleme, iade
- Sosyal mod iki cihazla: görünürlük, davet, sohbet (Realtime), engelleme
- Çevrimdışı: uçak modunda belgeler ve plan
- Hesap silme


## 7. Yayın öncesi hesaplar (EAS ortam değişkenleri)

Değişkenler expo.dev → Yola projesi → Environment variables → **production** ortamına eklenir (Visibility: Plain text, hepsi herkese açık kimliktir; gizli anahtar değil). `Secret` olanlar bu listede yok.

| Değişken | Ne için | Nereden |
|---|---|---|
| `EXPO_PUBLIC_SENTRY_DSN` | Çökme/hata izleme | sentry.io → Developer (ücretsiz) → proje (React Native) → Settings → Client Keys (DSN). Yoksa izleme kapalıdır. |
| `ADMOB_IOS_APP_ID` | Reklam uygulama kimliği (`ca-app-pub-…~…`) | AdMob → Apps → Add app (iOS) |
| `EXPO_PUBLIC_ADMOB_IOS_NATIVE`, `EXPO_PUBLIC_ADMOB_IOS_REWARDED` | Reklam birimi kimlikleri (`ca-app-pub-…/…`) | AdMob → Ad units: Native advanced + Rewarded |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google ile giriş | Google Cloud → APIs & Services → Credentials → OAuth client ID (iOS: paket `com.akturangroup.yola`; Web application). Supabase → Auth → Providers → Google'a web kimliği + web gizli anahtarı (ve "Authorized Client IDs" alanına iOS kimliği) yazılır. |

Sentry, AdMob ve Google OAuth kimlikleri ücretsizdir. Google OAuth için geliştirici hesabı doğrulaması gerekmez: izin ekranı (OAuth consent screen) "External" seçilir, yalnızca `email`, `profile`, `openid` kapsamları kullanılır ve "Publish app" ile üretime alınır; bu kapsamlar için Google incelemesi istemez.
