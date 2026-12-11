# Bookish: App Store inceleme hazırlık denetimi

Tarih: 11 Aralık 2026. Yalnızca okuma yapıldı: kaynak dosya, veritabanı ya da Supabase değiştirilmedi. Çalışma ağacı diskteki haliyle incelendi, yani commit'lenmemiş kulüp limiti değişiklikleri ve uygulanmamış iki migration (`20261211040000_postit_limiti.sql`, `20261211050000_kulup_limiti.sql`) da dahil.

Çalıştırılan kontroller:

- `npx tsc --noEmit` hatasız.
- `npm run lint` temiz.
- `npm test`: 114 test, hepsi geçti.
- Yasal sayfaların altısı da HTTP 200 döndü.
- Supabase testleri çalıştırılmadı.

Kısaltmalar:

- **DOĞRULANMADI:** Koddan kanıtlanamayan, cihazda ya da panelde bakılması gereken konu.
- **ELLE (ASC):** App Store Connect'te yapılacak bir iş.

---

## 1. Yönetici özeti

**Genel durum:** Altyapı sağlam. 2 Aralık test raporundaki dört P0'ın dördü de kapanmış:

- Şikâyet ve engelleme var.
- RLS'teki `using (true)` sızıntıları kapatılmış.
- Uygulama içinde gizlilik, destek ve koşullar bağlantıları var.
- Hesap silme çalışıyor.

Bunlara ek olarak:

- Her tabloda RLS açık.
- Kimse kendini yönetici yapamıyor.
- İstemcide yalnızca publishable key var.
- Hesap silme uygulamanın içinden yapılabiliyor ve tüm satırları cascade ile siliyor.
- İzinler bağlam içinde isteniyor.
- Kaba bir kelime filtresi var.

**Gönderimi engelleyen riskler (P0):**

1. Paylaşım kartı iOS paylaşım menüsüyle paylaşılıyor ve menüde "Resmi Kaydet" seçeneği çıkıyor. Ancak `NSPhotoLibraryAddUsageDescription` tanımlı değil. iOS bu durumda uygulamayı kapatır (2.1 çökme reddi). Cihazda DOĞRULANMADI.
2. Gizlilik politikası, yeni ölçüm verisiyle (`user_days`, `events`) çelişiyor. Politika "analiz aracı kullanmıyoruz" ve "son açılış saat düzeyinde" diyor. Oysa artık her okurun geldiği günler süresiz ve kullanıcıya bağlı tutuluyor. App Privacy etiketi de buna göre doldurulmalı (5.1.1, 5.1.2).
3. ELLE (ASC): Kayıt e-posta koduyla yapıldığı için inceleme ekibine doğrulanmış, yönetici olmayan bir demo hesap ve inceleme notu verilmeli. Ayrıca App Privacy, yaş derecelendirmesi (sosyal medya ve UGC soruları dahil), gizlilik ve destek URL'leri girilmeli.

**En önemli eksikler (P1):**

- Moderasyonda kullanıcıyı uzaklaştırma (ban) yolu yok. Oysa Kullanım Koşulları bunu vaat ediyor.
- Profil şikâyetinde ad ve tanıtım yazısı kaldırılamıyor.
- Yeni şikâyet yöneticiye bildirilmiyor, ama koşullarda 24 saat sözü var.
- Kulüp notları, açık kulüp adları ve açıklamaları ile genel listeler şikâyet edilemiyor.
- Ortak kitap kataloğuna herkes istediği başlıkla kitap yazabiliyor ve yönetici bunu düzeltemiyor.
- Hesap silme ajanda (planners) fotoğraflarını bırakıyor.
- Hesap silinince ya da çıkış yapılınca telefondaki önbellek silinmiyor.
- ErrorBoundary yok: herhangi bir render hatası uygulamayı tamamen çökertir.
- 12 ekran oturum korumasının dışında.
- Widget eklentisinin gizlilik manifesti yok.
- iOS 26 SDK zorunluluğu DOĞRULANMADI.

**Genel değerlendirme:** Ürün inceleme açısından olgun. Engeller az sayıda ve çoğu küçük işler. Kod tarafındaki P0 ve P1'ler birkaç günlük iş. **P0'lar kapanmadan App Store incelemesine gönderilmemeli.**

---

## 2. Apple yönergelerine uyum

| Yönerge | Şart | Mevcut durum | Kanıt | Durum | Öneri |
|---|---|---|---|---|---|
| **1.2** UGC: içerik süzme | Sakıncalı içeriğin paylaşılmasını süzen bir yöntem | Türkçe ve İngilizce küfür/hakaret filtresi var. Yalnızca istemcide çalışıyor. | `src/lib/contentFilter.ts`, şu dosyalarda kullanılıyor: `compose.tsx`, `postit.tsx`, `club/new.tsx`, `settings/profile.tsx`, `list/new.tsx`, `challenge/new.tsx`, `lib/composer.ts` | Uyumlu | Sunucu tarafı tekrarı isteğe bağlı (P3) |
| **1.2** UGC: şikâyet | Sakıncalı içeriği bildirme ve zamanında yanıt | Gönderi, yorum, post-it, kulüp mesajı ve profil şikâyet edilebiliyor. Yönetici "Kaldır/Kapat" diyebiliyor. Kulüp notu, açık kulüp adı ve açıklaması, liste, meydan okuma adı ve katalog kitabı şikâyet edilemiyor. Yeni şikâyet yöneticiye bildirilmiyor. | `features/safety/reports.ts`, `SafetySheet.tsx`; `reports.kind` kısıtı `20261206010000_blocks_and_reports.sql:126`; `admin_resolve_report` `:204-225`; `app/admin.tsx:323-400` | Kısmen | P1-1, P1-2, P1-3 |
| **1.2** UGC: kullanıcı engelleme | Kötüye kullanan kullanıcıyı engelleme | Kullanıcılar birbirini engelleyebiliyor ve engel çoğu yerde sunucuda uygulanıyor. Geliştiricinin birini servisten uzaklaştırma yolu yok. | `feedStore.ts:688`, `settings/blocked.tsx`; ban ya da askıya alma kodu yok | Kısmen | P1-1 |
| **1.2** UGC: iletişim | Yayımlanmış iletişim bilgisi | Destek sayfası ve destek@bookishapp.online var | `lib/legalLinks.ts`, `docs/yasal/destek.tr.md` | Uyumlu. Adresin çalıştığı DOĞRULANMADI. | Adrese bir deneme e-postası gönder |
| **1.2** Koşullar | Kullanıcının sıfır tolerans içeren koşulları kabul etmesi | Kayıt ekranında "hesap oluşturarak kabul edersin" satırı var. Koşulların 3. maddesi "sıfır tolerans" diyor. | `(auth)/sign-up.tsx:197-201`, `kullanim-kosullari.tr.md:19` | Uyumlu | Onay kutusu isteğe bağlı (P3) |
| **2.1** Uygulama bütünlüğü | Çökme yok, eksik özellik yok, demo hesap | Fotoğraf kaydetmede olası çökme, ErrorBoundary yok, "yakında" metni görünüyor, demo hesap verilmemiş | Bkz. P0-1, P1-8, P2-6 | Risk | P0-1, P0-3, P1-8 |
| **2.3** Meta veri | Doğru ekran görüntüleri ve açıklama | 10 adet 1320×2868 (6,9") ekran görüntüsü hazır. Görüntüler geliştirme vitrinindeki uydurma okurlarla çekilmiş. Açıklama, alt başlık ve anahtar kelime metni repoda yok. | `docs/magaza/app-store-son/` | ELLE (ASC) | Görüntüler gerçek özellikleri gösteriyorsa sorun yok |
| **4.8** Apple ile giriş | Yalnızca üçüncü taraf girişi varsa gerekli | Yalnızca e-posta/şifre var | `features/auth/authApi.ts` | Gerekli değil | Yok |
| **5.1.1(i)** Gizlilik politikası | ASC'de ve uygulama içinde | Ayarlar'da ve kayıt ekranında var. Sayfalar yayında (200). İçerik güncel değil. | `settings/index.tsx:275-277`, `sign-up.tsx:197-201` | Kısmen | P0-2 |
| **5.1.1(ii)** İzin açıklamaları | Amaç açıklaması, bağlam içinde istek | Kamera ve fotoğraf açıklamaları Türkçe ve İngilizce, net. Bildirim izni yalnızca hatırlatıcı açılınca isteniyor. Mikrofon açıklaması gereksiz. Fotoğraflara kaydetme açıklaması eksik. | `app.json` plugins, `locales/*.json`, `settings/index.tsx:71-75`, `ScanCamera.tsx:43-45` | Kısmen | P0-1, P2-1 |
| **5.1.1(v)** Hesap silme | Uygulama içinden başlatılan, verileri silen | Var. Satırlar cascade ile siliniyor, dosyalar siliniyor. `planners` kovası ve telefondaki önbellek kalıyor. | `functions/delete-account/index.ts:65,92`, `authApi.ts:162-167` | Kısmen | P1-4, P1-5 |
| **5.1.2** Veri kullanımı ve paylaşımı | Toplanan verinin doğru beyanı | Birinci taraf ölçüm verisi (gelinen günler, olaylar) politikada yok | `20261211030000_olcum.sql`, `lib/track.ts`, `gizlilik-politikasi.tr.md:9,49` | Uyumsuz | P0-2 |
| **Gizlilik manifesti** (ITMS-91053) | Required-reason API beyanı | Ana uygulamada Expo üretiyor. Widget `UserDefaults(suiteName:)` kullanıyor ama kendi manifesti yok. | `targets/widget/Snapshot.swift:52`, `Words.swift:16` | DOĞRULANMADI | P1-9 |
| **SDK şartı** | 28 Nisan 2026'dan beri iOS 26 SDK ve Xcode 26 ile yükleme | `eas.json`'da imaj belirtilmemiş, yani SDK 57 varsayılanı kullanılıyor | `eas.json` | DOĞRULANMADI | P1-10 |
| **Yaş derecelendirmesi** | Yeni anket, sosyal medya ve UGC soruları | Politika "13 yaş altı değil" diyor. Uygulamada akış, sohbet ve kullanıcı içeriği var. | `gizlilik-politikasi.tr.md:149` | ELLE (ASC) | P0-3 |
| **Şifreleme** | Export compliance | `ITSAppUsesNonExemptEncryption: false` | `app.json` | Uyumlu | Yok |

Kaynaklar: [Apple SDK asgari şartları (28.04.2026)](https://developer.apple.com/news/upcoming-requirements/?id=04282026a), [Expo: App Store Connect SDK 26](https://expo.dev/blog/app-store-connect-minimum-sdk-26), [Apple yaş derecelendirmesi güncellemeleri](https://developer.apple.com/support/upcoming-requirements/requirement-20260131a), [Yaş anketine sosyal medya soruları](https://developer.apple.com/news?id=tlur8uvi).

---

## 3. Güvenlik denetimi

Genel tablo:

- 43 public tablonun hepsinde RLS açık.
- Her UPDATE politikasında WITH CHECK var.
- Her INSERT, kullanıcı sütununu `auth.uid()`'ye sabitliyor.
- Tüm SECURITY DEFINER fonksiyonları `search_path = ''` kullanıyor ve `public`/`anon`'dan revoke edilmiş.
- `anon` rolünün hiçbir tabloya erişimi yok.
- Repoda service_role anahtarı, `sb_secret` ya da JWT bulunmadı.
- Yönetici kimliği, erişimi tamamen kapalı `public.admins` tablosunda.

**Kritik ya da yüksek seviye güvenlik açığı bulunmadı.**

### RLS ve yetki açıkları

- **Katalog zehirleme (Orta).** `"Readers add books"` politikası yalnızca `created_by = auth.uid()` kontrol ediyor, `id` serbest (`20261130000000_init.sql:102-104`).
  - Biri PostgREST üzerinden `isbn-978…` kimliğiyle hakaret içeren bir başlık yazarsa, `book-search` `ignoreDuplicates` ile bu satırı kalıcı kılar (`functions/book-search/index.ts:277`).
  - Yönetici yalnızca kapağı kaldırabiliyor, başlığı düzeltemiyor.
  - Taslak düzeltme hazır ama uygulanmadı: `docs/taslak/katalog_ilk_yazma.sql`.
- **Kulüp sahibi `owner` sütununu değiştirebiliyor (Orta, doğrulandı).**
  - `"The owner edits the club"` politikası (`20261201000000_book_clubs.sql:90-92`) sütun kısıtlaması olmadan güncellemeye izin veriyor. Sahiplik `club_members.role` ile kontrol edildiği için `update clubs set owner = '<başkası>'` geçer.
  - Sonuçları:
    - Bekleyen "en çok 2 kulüp kur" limitinden kaçılabilir.
    - Kurban hiç kurmadığı kulüpler yüzünden limite takılır.
    - Kurban hesabını silerse kulüp cascade ile silinir.
    - `invite_code` tahmin edilebilir bir değere çevrilebilir.
- **Engel bazı tablolarda sunucuda uygulanmıyor (Düşük).** Etkilenen tablolar:
  - `club_notes` (istemci de süzmüyor: `clubStore.ts:305,532,545`)
  - `club_progress`
  - `post_likes`
  - `follows` (select `true`, `init.sql:235`)
  - `lists` ve `list_items`
  - `challenge_*`
  - Yanıt verilen yorumun yazarı
- **Geçiş dönemi politikası hâlâ açık (Düşük-Orta).** `"Club members see each other's current club book (transitional)"` politikası (`20261206000000_privacy_visibility.sql:30-33`) `library_visibility`'ye bakmadan `user_books` satırını gösteriyor, puan dahil. Açık kulüplere herkes katılabildiği için gizli raflı birinin puanı görülebilir.
- **Şikâyet edenin göremediği metni okuyabilmesi (Düşük).** `private.report_fill` metni kopyalıyor (`blocks_and_reports.sql:158-169`) ve şikâyet eden kişi kendi şikâyetindeki `excerpt`'i okuyabiliyor. Engellenmiş biri, elindeki UUID ile içeriği okuyabilir.

### Storage

| Kova | Erişim | Not |
|---|---|---|
| `covers` | Herkese açık | Klasör sahipliği doğru. "Kendi kapağım" fotoğrafı da burada, yani URL'yi bilen herkes görebilir (`libraryStore.ts:776`). Raf gizli olsa da durum aynı. Düşük. |
| `avatars` | Herkese açık | Profil zaten herkese açık. Sorun yok. |
| `journal` | Özel | Gerçekten özel. |
| `planners` | Özel | Paylaşılan ajanda dışında özel. Hesap silmede temizlenmiyor (P1-4). |

Başkasının klasörüne yazma, üzerine yazma ya da silme mümkün değil.

### Kimlik doğrulama

- Oturum, `expo-sqlite/localStorage` içinde şifresiz duruyor (`src/lib/supabase.ts:1,22`). Uygulama sandbox'ında olduğu için düşük risk. İstenirse SecureStore'a geçilebilir (P3).
- Yenileme yalnızca uygulama öndeyken çalışıyor. Yenileme başarısız olursa giriş ekranına dönülüyor (`AuthProvider.tsx:38-41`).
- Kullanıcı adı ile giriş için `sign-in` fonksiyonu kullanılıyor:
  - E-postayı yalnızca şifreyi bilen ve adresi doğrulanmamış kişiye döndürüyor. İyi.
  - Kendi hız limiti yok ve `X-Forwarded-For` başlığını GoTrue'ya aktarıyor (`sign-in/index.ts:63-67`). Kaba kuvvet korumasının çalıştığı DOĞRULANMADI.
- Şifre sıfırlamada uygulama kod kabul edildikten sonra öldürülürse, sonraki açılışta kurtarma oturumuyla giriş yapılmış olarak açılır (`authApi.ts:124`, `forgot-password.tsx:41-46`). Düşük.
- Hesap silme yeniden kimlik doğrulama istemiyor (Düşük).
- DOĞRULANMADI (Supabase panelinde bakılacak):
  - E-posta doğrulamasının açık olması
  - Sızdırılmış şifre koruması
  - Asgari şifre gücü
  - Auth hız limitleri
  - Fonksiyon başına `verify_jwt` (repoda `config.toml` yok)

### Veri sızıntısı riski

- `follows` tablosu giriş yapan herkese açık, yani gizli raflı kişilerin sosyal grafiği de görünüyor (Düşük).
- Gizli yönetici hesapları `is_admin_account()` ile bulunabiliyor (Düşük).
- Push token devralınabiliyor: `register_push_token` mevcut token'ı çağırana aktarıyor (`20261206040000_push_bildirimleri.sql:57-58`). Expo erişim token'ı da kullanılmıyor (Düşük-Orta).

### Hesap silme

- Bütün foreign key'ler `ON DELETE CASCADE`. İstisnalar `books.created_by` ve `reports.reported`, ikisi de `SET NULL`. Silmeyi engelleyen bir kısıt yok.
- Eksikler:
  - `planners` kovası silinmiyor (`delete-account/index.ts:65` yalnızca `['avatars','journal']` diyor).
  - Telefondaki `bookish.*.<uid>` önbellek anahtarları silinmiyor.
- `storage.objects.owner` alanının hâlâ `auth.users`'a FK ile bağlı olup olmadığı DOĞRULANMADI. Bağlıysa, ajanda fotoğrafı olan bir kullanıcının silinmesi hata verebilir.

---

## 4. UGC ve moderasyon denetimi

**Var olanlar:**

- Şikâyet: 5 tür, 4 sebep, 500 karakter açıklama. Sunucu içeriğin kopyasını alıyor ve günde 20 sınırı var.
- Şikâyet sonrası engelleme önerisi.
- Engellenenler ekranı (`settings/blocked.tsx`).
- Yönetici paneli (`app/admin.tsx`):
  - Şikâyetleri kaldırma ve kapatma
  - Profil fotoğrafını ve kitap kapağını kaldırma
  - Kullanıcı, kulüp ve son etkinlik listeleri
- Kelime filtresi.
- Koşullarda sıfır tolerans ve 24 saat sözü.
- Bunları kapsayan testler: `blocks_reports.test.sql` (32 kontrol), `admin_photos.test.sql`.

**Eksikler:**

1. **Kullanıcıyı uzaklaştırma yok.** `admin_resolve_report('remove')` profil için hiçbir şey yapmıyor. Ban ya da askıya alma kodu yok. Koşullar ise "sahibini uzaklaştırmayı hedefliyoruz" diyor (`kullanim-kosullari.tr.md:34`).
2. **Profil metni kaldırılamıyor.** Ad, kullanıcı adı ve tanıtım yazısı yönetici tarafından temizlenemiyor. Yalnızca fotoğraf kaldırılabiliyor.
3. **Şikâyet edilemeyen içerikler:**
   - Kulüp notları (`club/[id]/notes.tsx`)
   - Açık kulüp adı ve açıklaması (herkesin gördüğü keşif listesi)
   - Herkese açık listeler
   - Meydan okuma adları
   - Katalog kitap başlıkları
4. **Yöneticiye bildirim yok.** Yeni şikâyet push ya da e-posta tetiklemiyor, yönetici paneli elle açmak zorunda. 24 saat sözünü tutmak zorlaşıyor.
5. **Engel boşlukları.** Engellenen kişinin kulüp notları görünmeye devam ediyor (bkz. bölüm 3).
6. **Sunucu tarafında hız limiti olmayan yazmalar:** `posts`, `comments`, `club_messages`, `club_notes`, `books`, `post_likes`, `follows`. Ayrıca yanıt push'ları seyreltilmiyor (`push_reply` için `thread = null`), yani bir script bir kişiye yüzlerce bildirim gönderebilir.

**1.2 açısından:** Şikâyet, engelleme, filtre ve iletişim zorunlu dörtlüsü var, inceleme genelde bunu arar. Reddedilme riski en çok iki yerde:

- Herkesin gördüğü ama şikâyet edilemeyen alanlar, özellikle açık kulüpler.
- Koşullarda vaat edilen uzaklaştırma yetkisinin olmaması.

---

## 5. Teknik ve kararlılık denetimi

### Kritik

- **Fotoğraflara kaydetme çökmesi.** `features/share/shareImage.ts:30` PNG'yi `Sharing.shareAsync` ile paylaşım menüsüne veriyor. Menüde "Resmi Kaydet" çıkıyor ve `NSPhotoLibraryAddUsageDescription` olmadan iOS uygulamayı kapatıyor. `app.json` içinde ne bu anahtar var ne de onu ekleyen bir plugin (`expo-image-picker` eklemiyor). Simülatörde DOĞRULANMADI. Test: paylaşım kartı → Resmi Kaydet.

### Bozuk ya da kırılgan akışlar

- **ErrorBoundary yok.** `src/` içinde `ErrorBoundary` ya da `componentDidCatch` geçmiyor. Release build'de herhangi bir render hatası uygulamayı tamamen kapatır.
- **12 ekran `Stack.Protected` dışında.** Bu ekranlar `_layout.tsx:99-163` içinde tanımlanmamış:
  - `add/planner`
  - `challenge/[id]`, `challenge/index`, `challenge/invite`, `challenge/invites`, `challenge/join`, `challenge/new`
  - `goal`
  - `list/[id]`, `list/new`, `lists`
  - `planner/[id]`
  
  Olası sonuçlar:
  - Bir derin bağlantı giriş yapılmadan bu ekranları açabilir.
  - Oturum düşerse kullanıcı boş bir ekranda kalabilir.
  
  Çalışma zamanındaki etkisi DOĞRULANMADI.
- **Giriş yapılmadan açılan kulüp davet bağlantısı kayboluyor.** Giriş ekranından sonra davet kodu hatırlanmıyor. DOĞRULANMADI.
- **Çevrimdışı yazma kaybı.** Kitaplık yazma kuyruğu yeniden denemiyor (`libraryStore.ts:139-151`). Bir sonraki başarılı okuma durumun tamamını değiştiriyor (`:1121-1123`). Çevrimdışıyken eklenen bir kitap kaybolabilir.
- **Çevrimdışı boş durumlar.** Akış, bildirimler ve kulüpler çevrimdışıyken "henüz bir şey yok" boş durumunu gösteriyor (`feedStore.ts:1260`, `inboxStore.ts:76`, `clubStore.ts:293`). Ağı kesik bir inceleyici boş bir uygulama görür.
- **Gönderiyi iki kez paylaşma riski.** `compose.tsx:115-139` hızlı çift dokunuşa karşı korunmuyor. Klavyedeki Return tuşu da giriş, kayıt ve şifre ekranlarında korumasız. DOĞRULANMADI.

### iOS'a özgü sorunlar

- **Gereksiz mikrofon izni.** `NSMicrophoneUsageDescription` tanımlı ama uygulama ses kaydetmiyor. Bunu `expo-camera` ve `expo-image-picker` plugin'leri ekliyor.
- **Ayarları açan buton yok.** `Linking.openSettings()` hiçbir yerde çağrılmıyor. İzin reddedilince yalnızca bir toast çıkıyor.
- **Karanlık mod uyumsuzluğu.** `userInterfaceStyle: "automatic"`, ama uygulama teması sistemi takip etmiyor (`theme/colors.ts:299-330`). Sistem karanlıkken klavye ve paylaşım menüsü açık temayla uyuşmayabilir.
- **İzin açıklaması tutarsızlığı.** Yerel `ios/` klasöründeki eski Info.plist'te dev-launcher'ın `NSLocalNetworkUsageDescription` anahtarı var. Production prebuild'de bu anahtarın olmadığı DOĞRULANMADI.
- **Aygıt dili.** Aygıt Türkçe ya da İngilizce değilse uygulama Türkçe açılıyor (`i18n/language.ts:45-47`). İnceleme ekibi genelde İngilizce cihaz kullanır, onlar için sorun yok.

### Production yapılandırması

- `eas.json`:
  - production profili `autoIncrement` ile ayarlı.
  - `appVersionSource: remote`.
  - Kanal: `production`.
  - `runtimeVersion` fingerprint politikasıyla belirleniyor.
- Bundle id: `com.irmakari.bookish`. Dev varyantı ayrı bir bundle id kullanıyor (`app.config.js`). Sürüm 1.0.0.
- İkon 1024×1024 ve alfa kanalı yok. Splash yapılandırılmış.
- iOS deployment target: uygulama 16.4, widget 17.0.
- Ortam değişkenleri tanımlı değilse uygulama açılışta hata fırlatır (`lib/supabase.ts:11-16`). `eas env:list production` ile DOĞRULANMADI.
- **Geliştirme içerikleri:**
  - `vitrin` ekranı ve `showcase` verisi `__DEV__` ile korunuyor, production'a uydurma veri gitmiyor.
  - `styleguide` ekranı korunmuyor, `bookish://styleguide` ile açılabiliyor.
  - `vitrin` ekranı production'da geri butonu olmayan boş bir ekran açıyor.
  - Çıplak `console.log` yok.
  - localhost ya da test hesabı yok.
- **Bekleyen dağıtım:**
  - Commit'lenmemiş istemci değişiklikleri sunucudaki iki uygulanmamış migration'ın hata metinlerine bağlı.
  - Build ya da OTA alınmadan önce migration'ların production'a gitmesi gerekiyor.
  - Bu değişiklikler build'e commit'siz girmemeli (`docs/build-kontrol-listesi.md` madde 1).

---

## 6. App Store gönderim kontrol listesi

### Kaynak kod

- [x] `NSPhotoLibraryAddUsageDescription` ekle (app.json `ios.infoPlist` ve `locales/*.json`). Alternatif olarak paylaşımda kaydetme seçeneğini kaldır.
- [x] `expo-camera` ve `expo-image-picker` plugin'lerinde `microphonePermission: false` yap, `locales` içindeki mikrofon satırını sil.
- [x] Kök ErrorBoundary ekle (`src/app/_layout.tsx`).
- [x] 12 ekranı `Stack.Protected guard={signedIn}` içine al.
- [x] Hesap silinince ve çıkış yapılınca `bookish.*.<uid>` önbellek anahtarlarını temizle.
- [x] Kulüp notu ve açık kulüp için şikâyet seçeneği ekle. Liste ve meydan okuma için de isteğe bağlı. — kulüp notu ve kulüp yapıldı; liste ve meydan okuma yapılmadı.
- [x] "Yakında" metnini kaldır (`i18n/tr.ts:720`, `en.ts:721`). Kullanılmayan `TabPlaceholder.tsx` dosyasını sil.
- [x] `styleguide` ve `vitrin` ekranlarını release build'de ana sayfaya yönlendir.
- [x] Widget için `targets/widget/PrivacyInfo.xcprivacy` ekle (UserDefaults, sebep `CA92.1`). — sebep `1C8F.1` (App Group); ana uygulamaya da `app.json` `privacyManifests` eklendi.
- [x] İsteğe bağlı: `+not-found.tsx` sayfası, "Ayarları aç" butonu, çift gönderim korumaları. — `+not-found` ve çift gönderim yapıldı; "Ayarları aç" yapılmadı.

### Supabase ve veritabanı (deploy'u sen yaparsın)

- [x] `delete-account` fonksiyonuna `planners` kovasını ekle ve fonksiyonu yeniden deploy et. — kod hazır; **deploy elle yapılacak.**
- [x] `clubs` tablosunda güncellemeyi sütun bazlı izinle sınırla (`owner` ve `invite_code` dışarıda kalsın). — taslak: `docs/taslak/kulup_ve_katalog_guvenligi.sql`.
- [x] `docs/taslak/katalog_ilk_yazma.sql` taslağını uygula. Yöneticiye kitap başlığını düzeltme ya da silme RPC'si ekle. — aynı taslakta; yönetici `admin_find_books` ve `admin_fix_book` ile başlık düzeltir (silme yok, kitap raflarda kalır).
- [x] Moderasyon için kullanıcıyı askıya alma ya da ban yolu ekle. Profil şikâyeti "kaldır"ında ad ve tanıtım yazısını temizle. — taslak: `docs/taslak/moderasyon.sql`.
- [x] Yeni şikâyet geldiğinde yöneticiye push ya da e-posta gönder. — push, aynı taslakta.
- [x] `report_kind`'a `club_note` ve `club` ekle. — aynı taslakta.
- [x] Engel politikalarını `club_notes`, `post_likes`, `lists`, `club_progress` ve `challenge_*` tablolarına genişlet. — `club_notes`, `post_likes`, `lists`, `list_items`, `follows` ve yanıt yorumları yapıldı; `club_progress` ve `challenge_*` yapılmadı.
- [ ] Posts, comments, club_messages ve books için saatlik hız limiti koy. Yanıt push'larını seyrelt.
- [ ] Geçiş dönemi kulüp politikasını kaldır.
- [ ] Bekleyen iki migration'ı uygula: `postit_limiti` ve `kulup_limiti`.
- [ ] Panelden kontrol et: e-posta doğrulaması, sızdırılmış şifre koruması, Auth hız limitleri, fonksiyonların `verify_jwt` ayarı, Expo push erişim token'ı.

### App Store Connect (elle)

- [ ] Gizlilik politikası URL'si: `https://bookishapp.online/en/privacy-policy/` ve TR karşılığı. Önce metni güncelle (P0-2).
- [ ] Destek URL'si: `https://bookishapp.online/en/support/`.
- [ ] App Privacy anketi. Toplanan veriler:

  | Veri türü | Kapsam | Kullanım amacı |
  |---|---|---|
  | E-posta | İletişim bilgisi | Uygulama işlevi |
  | Ad, kullanıcı adı | Kullanıcı içeriği | Uygulama işlevi |
  | Fotoğraflar | Kullanıcı içeriği | Uygulama işlevi |
  | Gönderi, yorum, sohbet | Diğer kullanıcı içeriği | Uygulama işlevi |
  | Kullanıcı kimliği | Tanımlayıcı | Uygulama işlevi |
  | Ürün etkileşimi (`user_days`, `events`) | Kullanım verisi | Analiz |
  | Cihaz push anahtarı | — | — |

  - Hepsi kullanıcıya bağlı, hiçbiri takip için değil.
  - Push anahtarı Apple'ın sınıflandırmasında genelde "veri toplama" sayılmaz. Yine de kontrol et.
- [ ] Yaş derecelendirmesi anketi: kullanıcı içeriği, sosyal akış, mesajlaşma ve sosyal medya soruları. Politikadaki "13 yaş" ile uyumlu bir derece seç.
- [ ] App Review Information:
  - Doğrulanmış, yönetici olmayan demo hesap (kullanıcı adı ve şifre).
  - Hesapta dolu bir raf, bir kulüp ve bir gönderi olsun.
  - Not: "Kayıt e-posta koduyla doğrulanır. Şikâyet: ⋯ menüsü → Şikâyet et. Engelle: profil → ⋯. Hesap silme: Ayarlar → Hesabı sil."
- [ ] Ad, alt başlık, açıklama ve anahtar kelimeler. Repoda metin yok. "Bookish" adının ASC'de alınabilir olduğu DOĞRULANMADI.
- [ ] Ekran görüntüleri: `docs/magaza/app-store-son/` (10 adet 6,9"). iPad desteği kapalı olduğu için iPad görüntüsü gerekmiyor.
- [ ] Telif hakkı, kategori (Kitaplar), fiyat (ücretsiz), ülkeler.
- [ ] destek@bookishapp.online adresine deneme e-postası gönder.

### Test

- [ ] Simülatörde paylaşım kartı → Resmi Kaydet: çöküyor mu?
- [ ] Çıkış yaptıktan sonra `bookish://lists` ve `bookish://challenge/join?code=…` bağlantılarını aç.
- [ ] Oturum düşerken listeler ve meydan okuma ekranları açıksa ne oluyor?
- [ ] Uçuş modunda akış, kulüpler ve kitap ekleme. Ağ geri gelince eklenen kitap kalıyor mu?
- [ ] Kamera, fotoğraf ve bildirim izinlerini reddederek tüm akışları dene.
- [ ] Ajanda fotoğrafı olan bir test hesabını sil. Storage'da dosya kalıyor mu, silme hata veriyor mu?
- [ ] Silinen hesabın telefonunda yeni bir hesapla giriş yap. Eski veri görünüyor mu?
- [ ] İngilizce cihazda baştan sona inceleme yolu: kayıt, kitap ekleme, gönderi, şikâyet, engelleme, hesap silme.
- [ ] Production build log'unda Xcode ve iOS SDK sürümünü kontrol et (26 ya da üstü olmalı). Yükleme sonrası ITMS-91053 e-postası geldi mi?
- [x] `supabase/tests/run.sh`'ı yeni politikalarla çalıştır. — iki taslakla birlikte 0 hata.

---

## 7. Önceliklendirilmiş eylem planı

### P0: Gönderimden önce zorunlu

**P0-1 · Fotoğraflara kaydetme izin açıklaması eksik**
- **Neden önemli:** İnceleme sırasında olası bir çökme (2.1).
- **Dosyalar:** `app.json` (`ios.infoPlist`), `locales/tr.json`, `locales/en.json`, `src/features/share/shareImage.ts:30`.
- **Çözüm:** `NSPhotoLibraryAddUsageDescription` anahtarını ekle, örneğin "Paylaşım kartını fotoğraflarına kaydetmen için". Native değişiklik olduğu için build gerekir.
- **Zorunlu:** Evet. Önce simülatörde doğrula.

**P0-2 · Gizlilik politikası ölçüm verisini anlatmıyor**
- **Neden önemli:** Politika ile gerçekte toplanan veri uyuşmuyor (5.1.1, 5.1.2; KVKK aydınlatma yükümlülüğü). `docs/mvp-ve-plus-analizi.md:287` de "politika ve etiket güncellenmeden toplanmamalı" diyor. Politikanın 9. satırı "analiz aracı kullanmıyoruz", 49. satırı "saat düzeyinde son açılış" diyor.
- **Dosyalar:** `docs/yasal/gizlilik-politikasi.tr.md`, `privacy-policy.en.md`, `README.md` (orada da "analiz aracı yok" yazıyor) ve web sitesi; `supabase/migrations/20261211030000_olcum.sql`, `src/lib/track.ts`.
- **Çözüm:** "Kullanım ölçümü" bölümü ekle:
  - Uygulamayı hangi günler açtığın ve birkaç olay (raf doldu, limit aşıldı).
  - Kendi sunucumuzda tutulur, üçüncü tarafa gitmez.
  - Yalnızca yönetici toplamları görür.
  - Saklama süresini yaz.
  
  Ek olarak:
  - `user_days` için bir saklama süresi belirle.
  - Tarihi güncelle.
  - ASC'de "Product Interaction → Analytics, Linked, Not tracking" beyanı yap.
- **Zorunlu:** Evet.

**P0-3 · App Store Connect girdileri**
- **Neden önemli:** Bunlar olmadan gönderilemez ya da 2.1 nedeniyle reddedilir (demo hesap yok).
- **Dosyalar:** Yok, ASC'de yapılacak.
- **Çözüm:** Bölüm 6'daki ASC listesi: demo hesap ve not, App Privacy, yaş anketi, URL'ler, meta veri.
- **Zorunlu:** Evet.

### P1: Yüksek reddedilme riski ya da önemli güvenlik sorunu

**P1-1 · Moderasyonda kullanıcıyı uzaklaştırma ve profil metni temizleme yok**
- **Neden önemli:**
  - 1.2'deki "kötüye kullananı servisten engelleme" şartı karşılanmıyor.
  - Koşullardaki vaat tutulamıyor.
- **Dosyalar:** `supabase/migrations/20261206010000_blocks_and_reports.sql:204-225`, `src/app/admin.tsx`, `src/features/admin/adminApi.ts`.
- **Çözüm:**
  - `profiles` tablosuna `suspended_at` sütunu ekle.
  - RLS ile askıya alınmış kullanıcının yazmasını engelle, içeriğini gizle.
  - Yönetici RPC'si ekle (gerekirse Supabase Auth ban).
  - Profil şikâyetinde "kaldır" ad ve tanıtım yazısını sıfırlasın.
- **Zorunlu:** Şiddetle önerilir.

**P1-2 · Bazı UGC alanları şikâyet edilemiyor**
- **Neden önemli:** 1.2.
- **Dosyalar:** `reports.kind` kısıtı (`blocks_and_reports.sql:126`), `report_fill`, `admin_resolve_report`, `src/app/club/[id]/notes.tsx`, `src/features/club/ClubList.tsx`, `src/app/club/[id]/index.tsx`, `features/safety/reports.ts`.
- **Çözüm:** `club_note` ve `club` türlerini ekle ve SafetySheet'i bu ekranlara bağla. Listeler ve meydan okumalar sonra eklenebilir.
- **Zorunlu:** Açık kulüpler ve kulüp notları için evet.

**P1-3 · Yeni şikâyet yöneticiye bildirilmiyor**
- **Neden önemli:** 1.2 "zamanında yanıt" şartı ve koşullardaki 24 saat sözü.
- **Dosyalar:** `blocks_and_reports.sql`, `push_bildirimleri.sql` (outbox), `functions/send-push`.
- **Çözüm:** `reports` tablosuna insert trigger ekle. Trigger `admins` tablosundaki hesaplara push outbox kaydı ya da Resend e-postası üretsin.
- **Zorunlu:** Önerilir.

**P1-4 · Hesap silme ajanda fotoğraflarını bırakıyor**
- **Neden önemli:**
  - 5.1.1(v) ve KVKK/GDPR silme yükümlülüğü.
  - Politika "fotoğrafların hemen silinir" diyor.
  - `storage.objects.owner` FK ile bağlıysa silme işlemi hata verebilir.
- **Dosyalar:** `supabase/functions/delete-account/index.ts:65`.
- **Çözüm:** Kova listesine `'planners'` ekle ve fonksiyonu yeniden deploy et.
- **Zorunlu:** Evet (küçük iş).

**P1-5 · Telefondaki önbellek silinmiyor**
- **Neden önemli:**
  - "Kalıcı olarak silinir" vaadiyle çelişiyor.
  - Paylaşılan cihazda eski kullanıcının verisi kalıyor.
- **Dosyalar:** `src/features/auth/authApi.ts:153-167`, `src/features/**/*Store.ts` (`bookish.<alan>.<uid>` anahtarları).
- **Çözüm:** Silmede ve çıkışta `bookish.*.<uid>` anahtarlarını temizleyen tek bir yardımcı fonksiyon yaz.
- **Zorunlu:** Önerilir.

**P1-6 · Ortak katalog zehirlenebiliyor**
- **Neden önemli:** Herkese görünen kitap başlıkları değiştirilebiliyor ve düzeltilemiyor (UGC, güvenlik).
- **Dosyalar:** `20261130000000_init.sql:102-104`, `functions/book-search/index.ts:248-277`, `docs/taslak/katalog_ilk_yazma.sql`.
- **Çözüm:** Taslağı uygula. Yöneticiye kitap düzeltme ve silme yetkisi ver.
- **Zorunlu:** Önerilir.

**P1-7 · Kulüpte `owner` ve `invite_code` sütunları değiştirilebiliyor**
- **Neden önemli:**
  - Başka kullanıcının kulüp kotasını doldurmak mümkün.
  - Yeni limit atlatılabilir.
  - Davet kodu zayıflatılabilir.
- **Dosyalar:** `20261201000000_book_clubs.sql:90-92`, `20261130000100_grants.sql:8`.
- **Çözüm:**
  - `revoke update on public.clubs from authenticated;`
  - Ardından `grant update (name, about, color, ...)` ile yalnızca düzenlenebilir sütunlara izin ver.
  - Buna bir test ekle.
- **Zorunlu:** Kulüp limiti yayına girmeden önce evet.

**P1-8 · ErrorBoundary yok**
- **Neden önemli:** Her render hatası uygulamayı tamamen kapatıyor (2.1).
- **Dosyalar:** `src/app/_layout.tsx`.
- **Çözüm:** `export function ErrorBoundary(...)` ekle. Hata ekranında "Tekrar dene" olsun. Gerekirse ağır ekranlara (oda, günlük, kırpma) ayrı ayrı.
- **Zorunlu:** Önerilir.

**P1-9 · Widget gizlilik manifesti yok**
- **Neden önemli:** ITMS-91053: required-reason API beyanı olmadan yükleme reddedilebilir.
- **Dosyalar:** `targets/widget/` (`Snapshot.swift:52`, `Words.swift:16`).
- **Çözüm:** `PrivacyInfo.xcprivacy` ekle: `NSPrivacyAccessedAPICategoryUserDefaults`, sebep `CA92.1` (gerekirse `1C8F.1`). @bacons/apple-targets'ın dosyayı pakete kopyaladığını build'de doğrula.
- **Zorunlu:** DOĞRULANMADI. Yükleme sonrası uyarı gelirse zorunlu.

**P1-10 · iOS 26 SDK zorunluluğu**
- **Neden önemli:** 28 Nisan 2026'dan beri eski SDK ile yükleme reddediliyor.
- **Dosyalar:** `eas.json`.
- **Çözüm:** Build log'unda Xcode 26 ya da üstünün kullanıldığını kontrol et. Gerekirse `ios.image` sabitle.
- **Zorunlu:** Kontrol zorunlu.

**P1-11 · 12 ekran oturum korumasının dışında**
- **Neden önemli:** Oturum düşünce ya da derin bağlantıyla bozuk gezinme (2.1).
- **Dosyalar:** `src/app/_layout.tsx:99-163`.
- **Çözüm:** Listeler, meydan okuma, hedef ve ajanda ekranlarını Protected bloğuna `Stack.Screen` olarak ekle.
- **Zorunlu:** Önerilir.

**P1-12 · Bekleyen migration ve commit'lenmemiş istemci değişiklikleri**
- **Neden önemli:** Sunucudaki şema ile build'deki istemci kodu uyuşmazsa limitler sunucuda uygulanmaz ve istemcideki hata metinleri boşa çıkar.
- **Dosyalar:** `supabase/migrations/20261211040000_*`, `20261211050000_*`, değiştirilmiş `src/` dosyaları.
- **Çözüm:** Önce migration'ı uygula (sen), sonra commit, sonra build. P1-7'yi kulüp limitinden önce yap.
- **Zorunlu:** Build öncesi evet.

**P1-13 · EAS production ortam değişkenleri**
- **Neden önemli:** Tanımlı değilse uygulama açılışta çöker.
- **Dosyalar:** `src/lib/supabase.ts:11-16`.
- **Çözüm:** `eas env:list production` ile iki değişkenin de tanımlı olduğunu doğrula.
- **Zorunlu:** Kontrol zorunlu.

### P2: Önemli iyileştirmeler

| # | Sorun | Dosya | Çözüm | Gönderim öncesi zorunlu mu |
|---|---|---|---|---|
| P2-1 | Gereksiz mikrofon izin açıklaması (5.1.1 veri en aza indirme) | `app.json` plugins, `locales/*.json` | `microphonePermission: false` | Hayır, ama ucuz. P0-1 ile aynı build'de yap. |
| P2-2 | Sunucuda yazma hız limitleri yok, yanıt push'ları ile spam mümkün | `blocks_and_reports.sql` deseni, `dusunce_ve_yanitlar.sql:107-120` | Saatlik limit trigger'ları, `thread = 'reply:'||parent` | Hayır |
| P2-3 | Engel boşlukları: club_notes, post_likes, lists, challenge_*, follows | İlgili migration'lar | "Not across a block" restrictive politikaları | Hayır |
| P2-4 | Geçiş dönemi kulüp politikası gizli raftaki puanı açıyor | `20261206000000_privacy_visibility.sql:30-33` | Politikayı kaldır, `club_progress` RPC'si yeterli | Hayır, ama gizlilik vaadiyle çelişiyor |
| P2-5 | Çevrimdışı eklenen kitabın kaybolması | `libraryStore.ts:139-151,1121-1123` | Başarısız yazmaları sakla ve tekrar dene | Hayır |
| P2-6 | "Otomatik okuma yakında" metni (2.1 eksik özellik) | `i18n/tr.ts:720`, `en.ts:721`, `editors.tsx:227` | Cümleyi kaldır | Önerilir |
| P2-7 | Giriş yapılmadan açılan davet kayboluyor | `club/join.tsx`, `_layout.tsx` | Bekleyen yolu sakla, girişten sonra aç | Hayır |
| P2-8 | Şifre sıfırlama yarıda kalırsa oturum açık kalıyor | `authApi.ts:124`, `forgot-password.tsx:41-46` | Açılışta "sıfırlama sürüyor" bayrağına bak ve çıkış yap | Hayır |
| P2-9 | Push token devralma, Expo erişim token'ı yok | `push_bildirimleri.sql:57-58`, `functions/send-push` | Token başka kullanıcıdaysa reddet, Expo push security'yi aç | Hayır |
| P2-10 | Şikâyet edenin göremediği metni okuyabilmesi | `blocks_and_reports.sql:142-169` | `excerpt`'i şikâyet edene gösterme | Hayır |
| P2-11 | Çevrimdışıyken boş durum "henüz yok" diyor | `feedStore.ts:1260`, `inboxStore.ts:76`, `clubStore.ts:293` | Ayrı bir "bağlantı yok" durumu | Hayır |

### P3: İsteğe bağlı

- `styleguide` ekranını release'te yönlendir, `vitrin` ekranındaki boş ekranı düzelt (`app/styleguide.tsx`, `app/vitrin.tsx:31`).
- `+not-found.tsx` sayfası.
- İzin reddinde `Linking.openSettings()` butonu.
- Return tuşu ve compose için çift gönderim korumaları.
- `userInterfaceStyle`'ı temaya bağla ya da `"light"` yap.
- İngilizce dışı cihazlarda varsayılan dil İngilizce olsun.
- Kelime filtresinin sunucu tarafında da çalışması.
- Kayıtta koşullar için açık onay kutusu.
- Oturumu SecureStore'da sakla.
- `book-search` için hız limiti.
- Hesap silmede yeniden kimlik doğrulama.
- `follows` ve `is_admin_account` görünürlüğünü daralt.
- Yönetici ekranı yalnızca Türkçe ve çevrimdışıyken sonsuz spinner gösteriyor. Demo hesabın yönetici olmadığından emin ol.
- Silinen kullanıcının gönderdiği şikâyetlerin cascade ile kaybolması, moderasyon geçmişi açısından.

---

## 8. Son karar

**NOT READY: kritik engeller var.**

Engeller az ve küçük:

1. Fotoğraflara kaydetme izin açıklaması (çökme riski).
2. Gizlilik politikasının ve App Privacy beyanının ölçüm verisini yansıtması.
3. App Store Connect girdileri, özellikle demo hesap.

Bunlar kapandıktan sonra P1-1, P1-2, P1-4 ve P1-7 ile birlikte uygulama **CONDITIONALLY READY** durumuna gelir. Son adım, bölüm 6'daki test listesinin simülatörde yürütülmesi.

Dahili TestFlight Apple incelemesi gerektirmediği için bugünkü haliyle mümkün. Dış test grubu açmadan önce P0-1 ile P0-2'nin kapanması ve kısa bir beta açıklaması önerilir.

## 9. Uygulama turu (11 Aralık 2026)

Yukarıdaki işaretli maddeler yerelde yapıldı ve doğrulandı: `tsc`, `expo lint`, 126 birim testi ve `supabase/tests/run.sh` (iki taslakla ve taslaksız, ikişer kez uygulanarak) hatasız. Hiçbir şey commit edilmedi, production'a hiçbir şey gönderilmedi.

Elle yapılacaklar:

1. Taslaklar 12 Aralık'ta `supabase/migrations/` altına taşındı (`postit_limiti` ve `kulup_limiti` production'da zaten uygulanmış çıktı):
   1. `20261212000000_kulup_ve_katalog_guvenligi.sql`
   2. `20261212005000_kulup_sahibi_onarimi.sql`
   3. `20261212010000_moderasyon.sql`
   4. `20261212020000_moderasyon_ek.sql`

   Hepsi tek push ile gider. CLI v3'te `--linked` çalışmıyor: önce `npx supabase db push --remote=<ref> --dry-run` ile yalnızca bu dördünü gördüğünü doğrula, sonra `--dry-run` olmadan çalıştır. Katalog kuralı yalnızca arama yedeğini kaldıran uygulama sürümüyle (bu turdaki `libraryStore`/`catalogue.ts`) birlikte anlamlı: eski sürümler book-search hata verdiğinde kitap kaydedemez.
2. `npx supabase functions deploy delete-account`.
3. Uygulama sürümü: `app.json` değişiklikleri (izin metinleri, mikrofonun kalkması, gizlilik bildirimleri) native build ister; okuma odası build'ini bekliyor. JS değişiklikleri migration'lar uygulandıktan sonra OTA ile gidebilir.
4. Web sitesindeki gizlilik politikası sayfalarını `docs/yasal` metinleriyle güncelle.
5. App Store Connect: App Privacy'de "Usage Data → Product Interaction" (Analytics, kimliğe bağlı, izleme yok); yaş derecelendirmesinde kullanıcı içeriği ve mesajlaşma; App Review notlarına demo hesabı ve moderasyon (şikâyet, engelleme, askıya alma) açıklaması.

