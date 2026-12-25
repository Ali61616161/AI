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
| 5 | Metinler: kesilen "Seyahatleri…" sekmesi, çevrilmemiş "Backpacker / Smart-Casual", karışan sen/siz | Sırada |
