# Yol haritası

Sırada bekleyen özellikler. Her biri onay alınınca başlar; bitince buradan silinir.
Küçük, unutulmaması gereken işler [takip-listesi.md](takip-listesi.md)'de, gizlilik ayrıntıları [rls-onerisi.md](rls-onerisi.md)'de.

## Step 7 — Kalanlar

Step 6 (ex libris) ve Step 7'nin büyük kısmı yapıldı: tek paylaşım düzenleyicisi (`share/card`), ortak spoiler kuralı (`features/spoiler`), gönderi ekranındaki ipucu, envanter sayfası, rafın hızlanması ve görünmeyen animasyonların durması. Kalan iki isteğe bağlı madde:

- İlk kitap eklenince rafı açıp yeni sırtı göstermek.
- Aramayla eklenen kitapların sırt rengini kapaktan almak (bkz. takip listesi).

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
- **Taslak:** [taslak/M2_gorunurluk.sql](taslak/M2_gorunurluk.sql), yerel test veritabanında denendi (`supabase/tests`). Onay gerekiyor; `db push`'u kullanıcı çalıştırır.

## M3 — Temizlik

M2 yerleştikten sonra.

- M2'deki geçici kulüp kuralı kaldırılır.
- Eski `delete_account()` kaldırılır.
- Fotoğraf boyut sınırı 5 MB'a iner.

## Ertelenenler

- **Keşfet'te listeler:** Arkadaşların ve herkese açık okuma listeleri Keşfet'te bir bölüm olarak görünür.
