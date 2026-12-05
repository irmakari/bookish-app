# Yol haritası

Sırada bekleyen özellikler. Her biri onay alınınca başlar; bitince buradan silinir.
Küçük, unutulmaması gereken işler [takip-listesi.md](takip-listesi.md)'de, gizlilik ayrıntıları [rls-onerisi.md](rls-onerisi.md)'de.

## Step 6 — Ex libris düzenleyicisi

Kitabın ilk sayfasındaki "EX LIBRIS" etiketini okur kendine göre tasarlar. Şu an etiket herkeste aynı.

- **Yeri:** Ayarlar'da küçük bir ekran.
- **Seçenekler:**
  - 3–4 stil.
  - Etikette yazacak ad: ad ya da @kullanıcı adı.
  - Bir süs (ör. çiçek, yıldız, kedi).
- **Canlı önizleme:** Seçtikçe etiket değişir.
- **Nerede görünür:** Kitap açılınca ilk sayfada (`TitlePage`), kitap defterinde ve paylaşılan kartlarda. İkinci bir etiket eklenmez; var olan etiket okurun tasarımıyla çizilir.
- **Veritabanı:** `profiles.bookplate jsonb`. Yalnızca ekleme; mevcut veriye dokunmaz.

## Step 7 — Paylaşım ve cila

Yeni özellikten çok toparlama.

- **Tek paylaşım düzenleyicisi:** Görsel paylaşmanın şu an üç ayrı yolu var: alıntı kartı, tablo kartı ve defter sayfası. Bunlar `shareImage.ts` üstünde, şablonlu tek bir düzenleyicide birleşir. Şablonlar: alıntı, not, inceleme, defter parçası.
- **Tek spoiler kontrolü:** Birkaç yerde ayrı ayrı yapılan spoiler gizleme, ortak bir yardımcıya bağlanır.
- **Gönderi ekranındaki yanlış ipucu** düzeltilir.
- **Envanter:** Süslerin, kazanılan tabloların, pulların ve rafta o an nelerin durduğunun toplu görüldüğü bir sayfa. Hepsi var olan veriden okunur. Süsler ücretsiz kalır.
- **İsteğe bağlı:**
  - Rafı hızlandırmak (`Bookcase` için `memo`).
  - Ekran görünmezken kedi ve mum animasyonlarını durdurmak.
  - İlk kitap eklenince rafı açıp yeni sırtı göstermek.
  - Aramayla eklenen kitapların sırt rengini kapaktan almak (tanıtım hikâyesi bunu vaat ediyor).

## M2 — Gizlilik ayarlarının veritabanında uygulanması

Yeni ekran yok. Gizlilik ayarları şu an yalnızca uygulamada uygulanıyor; M2 bunları veritabanı düzeyinde kilitler.

- **Notlar:** Yalnızca okurun paylaştığı notlar görünür. Bunları da yalnızca arkadaşlar, o sayfaya gelmişlerse görür.
- **Raf:** "Rafımı kimler görebilir" ayarına göre görünür (herkes / arkadaşlar / yalnızca ben).
- **Post-it:** Yalnızca karşılıklı arkadaşlar, kitap alıcının rafındaysa bırakabilir.
- **Geçici kural:** Eski sürümlerde kulüp ilerlemesi bozulmasın diye kulüp üyeleri birbirinin o anki kulüp kitabını görmeye devam eder. M3'te kalkar.
- **Ne zaman:** Okurlar 2026-12-04 OTA'sını açtıktan sonra. Daha önce uygulanırsa eski sürümde:
  - arkadaş notları azalır;
  - bazı raflar boş görünür;
  - arkadaş olmayana post-it "kaydedilemedi" der.
- **Taslak:** [taslak/M2_gorunurluk.sql](taslak/M2_gorunurluk.sql). Onay gerekiyor; `db push`'u kullanıcı çalıştırır.

## M3 — Temizlik

M2 yerleştikten sonra.

- M2'deki geçici kulüp kuralı kaldırılır.
- Eski `delete_account()` kaldırılır.
- Fotoğraf boyut sınırı 5 MB'a iner.

## Ertelenenler

- **Keşfet'te listeler:** Arkadaşların ve herkese açık okuma listeleri Keşfet'te bir bölüm olarak görünür.
