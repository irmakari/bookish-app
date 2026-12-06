# Dil seçenekleri: Türkçe ve English

## Ne yapıldı

**Kurulum (`src/i18n/`).** Yeni kütüphane ya da native modül yok, yani yeni bir native build gerekmiyor.

- `tr.ts` sözlüğün kendisi. `en.ts` aynı şekle göre yazıldı: bir anahtar eksikse `tsc` hata verir.
- Düz metin `string`; içine sayı ya da isim giren metin bir fonksiyon. Böylece her dil, sayıyı ve ismi kendi dil bilgisine göre yerleştiriyor (Türkçe ekler, İngilizce çoğullar).
- `t()` o anki dilin sözlüğünü verir. Kök layout, ağacı `tema-dil` anahtarıyla çiziyor. Dil değişince her ekran yeniden çiziliyor; tema değişince de aynısı oluyor.
- `locale()` tarih ve sayı biçimi için. Türkçede `tr-TR`, İngilizcede `en-GB`: gün aydan önce geliyor, saat 24 saatlik.
- `localized()`, `statusLabel`, `monthNames`, `decorLabel`, `themeLabel` gibi sabit tabloları o anki dilden okuyor. Bu tabloları kullanan yerler değişmedi.
- `upperTr` İngilizcede düz büyük harf kullanıyor (i → I).

**Seçim.** Ayarlar > Görünüm > Dil: Türkçe / English.

- Okur seçene kadar telefonun dili geçerli: Türkçe ya da İngilizce, ikisi de değilse Türkçe.
- Seçim cihazda saklanıyor (`bookish.language`).
- Telefonun dili native modül olmadan okunuyor: webde tarayıcının dil listesinden, telefonda `Intl` ile. Bölge TR ise (ör. `en-TR`) Türkçe sayılıyor.
- Daha kesin sonuç için `expo-localization`, okuma odası native build'ine eklenebilir.

**Çevrilen ekranlar.**

- Sekme çubuğu.
- Raf, Akış (Keşfet dahil), Kitap ekle ve Kulüpler sekmeleri.
- Ayarlar ve alt sayfaları: profil düzenleme, engellenenler, ex libris.
- Ortak arayüz parçaları: geri, kapat, vazgeç, bitti, yıldız.
- Giriş ekranları: karşılama, giriş, kayıt, şifre sıfırlama, e-posta doğrulama ve Supabase hata mesajları. Giriş yapmamış okur Ayarlar'a ulaşamadığı için bu ekranlarda telefonun dili geçerli.
- Kitap sayfası ve parçaları: önizleme, okuma geçmişi, durum ve tarih seçimi, ilerleme, not ve alıntı pencereleri, okuma seansı, defter, çıkartma ve kâğıt adları, okuma ruh halleri.
- Gönderi kartı, sayfa notları, kulüp kartı, tablo satırı, süs tepsisi, mum ve eski notlar kartı.
- `timeAgo` ve telefonun kendi kurduğu hatırlatma bildirimleri. Dil değişince hatırlatmalar yeniden kuruluyor.

## Veritabanının yazdığı metinler

Taslak `docs/taslak/dil.sql`, testi `supabase/tests/language.test.sql`. Yerel testler hem taslakla hem taslaksız 0 hatayla geçti; taslak iki kez çalıştırılınca da geçti.

- `profiles.language` eklendi: `'tr'` ya da `'en'`, varsayılanı `'tr'`.
- `private.phrases` tablosu ve `private.phrase(alıcı, anahtar, ...)`, metni alıcının dilinde kuruyor. Türkçe metinler şimdikilerle kelimesi kelimesine aynı.
- Bu dile göre yazılanlar: meydan okuma daveti ve katılım, post-it, paylaşılan not, okuma odası ve takip (bildirim kutusu). Kulüp sohbeti gönderenin adı ve mesajı olduğu için dile bağlı değil.
- Uygulama, profil okunduğunda ve dil değiştiğinde dili sunucuya yazıyor (`profileStore`). Sütun yokken hiçbir şey göndermiyor, yani taslak uygulanmadan önce de güvenli.
- Taşıma: bildirim kutusu migration'ından sonra `supabase/migrations/20261206080000_dil.sql` olarak taşı, sonra push'la.
- Bilinen sınır: kutudaki eski satırlar yazıldıkları dilde kalıyor. Okur dil değiştirince eskiler değişmiyor.

## Kalanlar

Bunlar hâlâ yalnızca Türkçe. İngilizce seçilince bu ekranlar Türkçe görünür ama ay adları İngilizce olur. Sırayla:

1. **Başka oturumun açık işleri.** Commit ve merge edildikten sonra çevrilmeli:
   - `src/app/(tabs)/profile.tsx`: Özet / Koleksiyon / Listeler.
   - `src/app/onboarding.tsx` ve `src/features/onboarding/StoryScenes.tsx`.
   - `src/app/notifications.tsx` ve `src/features/notifications/inboxStore.ts`.
2. **Ekleme:** `add/search`, `manual`, `scan`, `crop`, `quote`, `ScanCamera`, `coverCrop`, `GoodreadsImport` (Ayarlar'dan açılan sayfa), `goodreads.ts`.
3. **Kulüp:** `club/[id]/index`, `room`, `chat`, `notes`, `next`, `club/new`, `club/join`, `BookPicker`, `MemberProgress`, `stillReading`, `readingActivity`, `clubStore`.
4. **Akış ve kişiler:** `compose`, `post/[id]`, `postit`, `PostItNote`, `friend/[id]`, `people`, `SafetySheet`, `reports.ts`, `feedStore` (5 satır).
5. **Meydan okumalar:** `challenge/new`, `[id]`, `join`, `invite`, `ChallengesCard`, `EndedChallenges`, `FriendPicker`, `challengeStore`. Bunlara `unitLabel` ve `kindLabel` de dahil.
6. **Yıl ve istatistik:** `stats`, `wrapped`, `goal`, `calendar`, `stamps`, `painting`, `gallery`, `board`, `exhibit`, `inventory`, `wheel`, `picks`, `ratings`, `wishlist`, `lists`, `list/[id]`, `list/new`, `MonthPainting`, `WeekCandles`, `MonthCalendar`, `PolaroidBoard`, `StampShelf`, `Bars`, `data/stats.ts`. Tablo adları da bu gruba giriyor: `data/paintings.ts`, `specialPaintings.ts`.
7. **Paylaşım:** `share/card`, `share/painting`, `shareImage`.
8. **Avatar ve okuma odası:** `avatar.tsx`, `features/avatar/avatar.ts`.
9. **Yönetim ve geliştirici:** `admin.tsx`, `styleguide.tsx`, `TabPlaceholder`. Bunlar okura görünmüyor, en sona kalabilir.
10. **`toLocaleString('tr-TR')`:** yukarıdaki dosyalarda 30 kadar yer var. Çevrilirken `locale()` ile değiştirilmeli.
11. **Native (sonraki native build ile):**
    - `app.json` izin metinleri (kamera, fotoğraflar).
    - iOS'ta `CFBundleLocalizations` ya da `expo.locales`.
    - Widget ve canlı etkinlik metinleri (`targets/widget/*.swift`).
    - İstenirse `expo-localization`.
12. **Katalog verisi:** `data/books.ts` içindeki kitap adları ve yayınevleri veri olduğu için çevrilmiyor. "Türk edebiyatının klasikleri" rafı iki dilde de aynı kitapları gösteriyor.

Not: akıştaki "3 gün önce" gibi zamanlar, akış yüklenirken yazılıyor. Dil değişince sekmeye dönüldüğünde, akış yenilenince güncelleniyorlar.

Not: kapaklarda büyük harfle yazılan yazar adları seçili dile göre büyütülüyor. Bu yüzden İngilizcede “AHMET HAMDI”, Türkçede “MATT HAİG” görünüyor. Adı kendi diline göre büyütmek daha doğru olur; Kitap grubunun dışında, ayrı bir küçük iş.
