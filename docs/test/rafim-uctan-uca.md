# Rafım: uçtan uca test senaryoları

Kapsam: alt menüdeki **Rafım** sekmesi ve oradan gidilen her sayfa (kitap detayı, okuma oturumu, okuma günlüğü, sergi modu, tablo, paylaşım/inceleme, sheet'ler).
Ortam: iPhone 16 simülatörü (iOS 18.1), dev client + Metro, **canlı Supabase** (yazan senaryolar gerçek hesaba yazar; geri alınmayanlar en altta).
Test tarihi: 2026-12-06. Test kitabı: "Test Kitabı QA" (100 sayfa), test sonunda raftan kaldırıldı.

İşaretler: `[x]` geçti · `[!]` hata bulundu · `[-]` atlandı (neden yanında) · `[ ]` henüz yok
Tür: **K** = kodsal test · **S** = simülatörde kullanıcı gözüyle
Hata numaraları (B1…) aşağıdaki **Bulgular** bölümüne bakar.

## 0. Kodsal kontroller
- [x] K0.1 TypeScript (`npm run typecheck`) hatasız
- [x] K0.2 Lint (`npm run lint`) hatasız → **2 hata, Rafım dışı:** `tr.ts:1246` ve `en.ts:1251`'de `challenges.finished` iki kez tanımlı; ikincisi ("Biten meydan okumalar") birincisini ("Bitenler") eziyor. Commit'lenmemiş meydan okuma değişikliğinden geliyor (B10). **2026-12-07:** `npm run lint` hatasız (B10 kapandı).
- [x] K0.3 Veritabanı testleri (`supabase/tests/run.sh`) yeşil (failures: 0)
- [x] K0.4 Sayfa / yüzde ayrıştırma (`parsePage`, yüzde ↔ sayfa) sınır değerleri: boş, 0, son sayfa, son sayfa+1, negatif yok, %0, %100, %101
- [x] K0.5 Rafım ekranındaki her `router.push` hedefinin route dosyası var (`/exhibit`, `/book/[id]`, `/session/[id]`, `/journal/[id]`, `/painting`, `/compose`, `/share/card`, `/add`)
- [x] K0.6 TR ve EN çevirilerinde anahtarlar eşit (`en.ts` tipini `tr.ts`'ten alıyor; typecheck geçti)

## 1. Rafım ana ekranı (S)
- [x] S1.1 Alt menüden Rafım açılıyor, sekme seçili görünüyor
- [x] S1.2 Başlık: "Kitaplığın" / "Rafım" ve alt başlık "N kitap · M tanesi okunuyor" doğru sayıyla (kitap kaldırınca 7→6, 5→4 güncellendi)
- [x] S1.3 Raf çiziliyor: kitap sırtları, raflar, süsler, mum; boş/kırık görsel yok
- [x] S1.4 Filtre sekmeleri: seçilmeyenler soluklaşıyor, rafın şekli bozulmuyor (UX notları: boş filtrede mesaj yok, filtre satırı kesik)
- [x] S1.5 Lamba düğmesi: ışıklar kapanıyor / açılıyor
- [x] S1.6 Mum'a dokununca seri açıklaması çıkıyor
- [x] S1.7 "Şu an okuyorsun" listesi: ilerleme çubuğu, "s. X / Y · %Z" doğru
- [x] S1.8 Okunan kitap satırına dokununca kitap detayı açılıyor
- [x] S1.9 "Devam" düğmesi doğru kitabın okuma oturumunu açıyor
- [-] S1.10 Toz / "okumuyorsun" satırları: hesapta bayat kitap yok, satır çıkmadı (veriyle denenemedi)
- [x] S1.11 Ay tablosu kartı görünüyor ("Aralık tablonu tamamla · 6/31") ve tablo sayfasını açıyor
- [x] S1.12 Sayfa kaydırması akıcı; son içerik alt menünün üstünde kalıyor

## 2. Rafı düzenleme (S)
- [x] S2.1 Düzenle → ipucu kartı + süs tepsisi; filtreler, alt bölümler ve sergi düğmesi gizleniyor
- [x] S2.2 Süs eklenince rafa geliyor (yeni rafa, ~1 sn gecikmeyle); çarpı siliyor
- [-] S2.3 Tablolarım: henüz biten ay tablosu yok, liste boş ("Bir ayı her gün okuyunca…" mesajı doğru)
- [x] S2.4 Kitabı basılı tutup başka rafa sürükleme → yeni yerinde kalıyor (Rafım ve Sergi aynı düzeni paylaşıyor)
- [!] S2.5 "Varsayılan düzene dön" **gerçek hesapta basılmadı**: kodda onay da geri alma da yok, tek dokunuş tüm düzeni siliyor (B5, düzeltildi: artık onay soruyor; Vazgeç denendi, Sıfırla denenmedi)
- [x] S2.6 Bitti (tik) → normal görünüm, filtre "Okuyorum"dan "Tümü"ne sıfırlandı
- [x] S2.7 Uygulama yeniden açılınca düzen korunuyor

## 3. Sergi modu (S)
- [x] S3.1 Genişlet düğmesi sergi modunu açıyor ("Irmak Arı'nın kitaplığı · 7 kitap · Aralık 2026")
- [x] S3.2 Işık aç/kapa, düzenle (süs ekle/kaldır, sürükle), paylaş (iOS paylaşım menüsü açıldı, paylaşılmadan kapatıldı). Notlar: dosya artık "kitapligim.png" adıyla gidiyor, hazırlanırken paylaş düğmesinde gösterge dönüyor (B16 düzeltildi, 2026-12-07)
- [x] S3.3 Kapat → Rafım'a dönüyor, sergide yapılan düzen Rafım'da görünüyor

## 4. Kitap detayı (S)
- [x] S4.1 Sırta dokununca kitap raftan çıkıp açılıyor (animasyon), detay sayfası geliyor
- [x] S4.2 Geri düğmesi kitabı rafa geri koyuyor (aynı yuvaya), Rafım'a dönülüyor
- [x] S4.3 Soldan kenar kaydırması geri götürüyor: listeden açılınca sistem hareketi, raftan açılınca sayfanın kendi hareketi (kitap rafa kapanarak dönüyor)
- [x] S4.4 Bilgiler: sayfa, yıl, yayınevi; durum etiketi doğru (uzun yayınevi adı artık tek satırda, B11 düzeltildi, 2026-12-07)
- [x] S4.5 Durum etiketi → durum sheet'i; mevcut durum tikli
- [x] S4.6 Durum değişimi toast veriyor, rafta / listede yansıyor; Okuyacağım'a alınan kitap ayracını koruyor (B2 düzeltildi, 2026-12-07); Okudum'dan geri alınan kitap doğru sayfaya dönüyor (B3 düzeltildi, 2026-12-07); Yarım bıraktım'da "0 sayfa kaldı" yazmıyor (B4 düzeltildi, 2026-12-07)
- [x] S4.7 "Okudum" seçince bitiş tarihi soruluyor; ardından "o gün kaç sayfa" soruluyor. O güne bu kitap için sayfa zaten girilmiş ve ayraç son sayfadaysa sorulmuyor; sayfa girilmiş ama kalan varsa soru o güne kaç sayfanın yazılı olduğunu söylüyor (B6 düzeltildi, 2026-12-07)
- [x] S4.8 Okudum / Yarım bıraktım kitapta yıldız puanı verilebiliyor ve değişiyor
- [x] S4.9 İlerleme kartı: yüzde, "Sayfa X / Y · N sayfa kaldı" doğru
- [x] S4.10 Ayraç rengi değişiyor, raftaki sırtta yansıyor
- [x] S4.11 "Sayfa gir": geçersiz sayfada hata, Kaydet kapalı; geçerli sayfada ilerleme güncelleniyor
- [x] S4.12 Sayfa ↔ Yüzde modu aynı yeri koruyor (mod kitaba kalıcı yazılıyor, UX notu)
- [x] S4.13 Son sayfa girilince "Bitirdin mi?" açılıyor; "Okudum olarak işaretle" kitabı Okudum'a taşıyor (B1 düzeltildi, 2026-12-07)
- [x] S4.14 Zaman çizelgesi: başlama / bitiş düzenlenebiliyor; bitiş başlamadan ve son okuma gününden önce seçilemiyor (B7, 2026-12-07)
- [x] S4.15 "…" menüsü: İnceleme paylaş, Durumu değiştir, Kapağın fotoğrafını çek, Kapağı galeriden seç, Raftan kaldır. Galeri → kırpma ekranı açıldı, Vazgeç temiz döndü. "Kullan" basılmadı: kapak herkese açık `covers` kovasına yükleniyor; kitap silinince dosya artık siliniyor (B8 düzeltildi). Karışık fotoğrafta sırt rengi artık gölgeye değil kapağın rengine gidiyor (B17 düzeltildi, 2026-12-07)
- [x] S4.16 İnceleme paylaş → compose doğru kitapla açılıyor; yayınlandı (sonra Akış'a atıyor, UX notu)
- [x] S4.17 Raftan kaldır → onay; Vazgeç kitabı bıraktı, Kaldır sildi, "Raftan kaldırıldı" toast'ı, Rafım'a dönüldü, sayılar güncellendi. B8 sonrası: okuma geçmişi de siliniyor, sayfalar istatistikten düşüyor
- [x] S4.18 Arkadaş post-it'i (Gece Yarısı Kütüphanesi, themartinipolice) görünüyor, dokununca büyüyor, boşluğa dokununca kapanıyor. İlerideki sayfaların kilidi: veride örnek yok, denenemedi
- [x] S4.19 Var olmayan kitap id'si → "bulunamadı" + Rafa dön

## 5. Okuma oturumu (S)
- [x] S5.1 Oturum ekranı: mum sönük, 00:00, "Hazır olduğunda başla"
- [x] S5.2 Başla / Duraklat / Sürdür doğru
- [x] S5.3 Süre varken Kapat → "kaydetmeden çık" onayı; vazgeçince ekranda kalıyor
- [x] S5.4 Bitir → "Nereye geldin?", okunan sayfa ipucu, ruh hali
- [x] S5.5 Kaydet → toast, geri dönüş, ilerleme ve mum güncel (12 sn artık "1 dk" sayılmıyor, B9 düzeltildi). Son sayfada kaydedince "Bitirdin mi?" açılıyor, "Henüz değil" kitaba döndürüyor (B1 düzeltildi)
- [x] S5.6 Süre yokken "Sadece sayfa gir" → sayfa sheet'i, kaydedince geri (son sayfa da aynı düzeltmeden geçiyor, B1)
- [x] S5.7 Okuyacağım kitapta Başla → durum Okuyorum oluyor

## 6. Okuma günlüğü (S)
- [x] S6.1 Kitap detayındaki defter günlüğü açıyor
- [x] S6.2 + → ekleme sheet'i (not, alıntı, fotoğraf, kamera, çıkartma)
- [x] S6.3 Not ekle / düzenle / sil (onaylı) çalışıyor; + menüsünden Not artık açılıyor (B1 düzeltildi)
- [x] S6.4 Alıntı + menüsünden eklendi; "Alıntı kartı yap" kart ekranını, "Akışta paylaş" gönderi ekranını açıyor (B1 düzeltildi; paylaşılmadı)
- [x] S6.5 Çıkartma seçici + menüsünden açılıyor; Fotoğraf seçici de sheet kapanınca açılıyor, Vazgeç temiz dönüyor (B1 düzeltildi)
- [x] S6.6 Kâğıt türü değişiyor
- [x] S6.7 Sayfalar arası geçiş; son sayfadaki not silinince başlık ve görünüm kalan sayfaya dönüyor (B13 düzeltildi, 2026-12-07)
- [x] S6.8 Sayfayı paylaş → paylaşım kartı açılıyor
- [x] S6.9 Kapat → kitap detayına dönüyor

## 7. Genel
- [x] S7.1 Değişiklikler uygulama yeniden açılınca korunuyor
- [x] S7.2 Cihaz loglarında JS hatası yok; tek kırmızı satır B1'in "already presenting" uyarısıydı; düzeltmeden sonra o da yok. (Metro arka planda çalıştığı için konsolu okunamadı; ekranda kırmızı hata çıkmadı.)

---

## Bulgular

### Kritik
- **B1 — DÜZELTİLDİ (2026-12-07).** Sheet'ten sheet'e geçiş ekranı donduruyordu (iOS). `Sheet` bir RN `<Modal>`; kapanma animasyonu bitmeden ikinci Modal açılınca iOS "Attempt to present RCTFabricModalHostViewController … which is already presenting" diyor ve ekran hiçbir dokunuşu almıyor (çıkış: uygulamayı kapatmak). Yerler:
  - `src/features/library/editors.tsx` PageForm Kaydet → `onClose(); onFinished()` (kitap detayı ve oturumda son sayfa → "Bitirdin mi?")
  - `src/app/session/[id].tsx` `save()` son sayfada `setEnding(false); setFinishing(true)` ve PageSheet `onFinished`
  - `src/app/journal/[id].tsx` + menüsü → Not / Alıntı / Çıkartma / Fotoğraf; alıntı kartı → `/share/card`
  - `src/app/club/[id]/room.tsx` (3 yer), `src/app/gallery.tsx:68` + `MonthPainting.tsx:113`
  - Doğru kalıp zaten var: kitap "…" menüsü, sonraki işi state'te bekletip `onHidden`'da çalıştırıyor.
  - **Düzeltme:** `Sheet.tsx`'e `useAfterSheet()` eklendi (sonraki adımı tutar, `onHidden`'da çalıştırır). PageSheet, oturum, defter (+ menüsü, fotoğraf seçici, alıntı kartı, akışta paylaş) ve tablo paylaşımı buna geçti. Kulüp odası "aynı anda tek sheet" kuralına geçti: "Hâlâ okuyor musun?" oda boşalınca ağ cevabından önce kapandığı için kuyruk orada yetmiyordu.
  - **Simülatörde doğrulandı:** defter + menüsünün dört seçeneği, alıntı kartı, akışta paylaş, oturumda ve kitap detayında son sayfa → "Bitirdin mi?". Cihaz logunda "already presenting" yok.
  - **Yalnızca kodda (tip kontrolü + lint):** kulüp odası (oturup ≥1 dk okumak ve 2 saat beklemek gerekiyor) ve tablo paylaşımı (tamamlanmış ay tablosu yok).

### Yüksek
- **B2** ~~Okuyacağım'a almak sayfayı sessizce 0'lıyor; yeniden sayfa girilince aynı sayfalar ikinci kez sayılıyor (100 sayfalık kitapta "Bugün 125 sayfa okudun"). İstatistik, mum ve ay tablosu şişiyor.~~ **Düzeltildi (2026-12-07).**
  - **Düzeltme:** `libraryStore.ts` `setStatus`: Okuyacağım'a alınan kitap ayracını koruyor; yalnızca bitmiş (Okudum) kitap 0'a dönüyor, çünkü yeniden okumak yeni okuma. Kitap detayında Okuyacağım düğmesi ayraç varsa "Okumaya devam et", yoksa "Okumaya başla" diyor.
  - **Simülatörde doğrulandı:** 20 sayfalık kitapta s. 5 → Okuyacağım (ayraç 5'te, oturum "Sayfa 5 / 20") → s. 8 girildi → kitap kendiliğinden Okuyorum'a geçti, geçmiş "8 sayfa okudun" (eskiden 13 olurdu). Okudum → Okuyacağım: sayfa 0, "Okumaya başla".
  - **Kalan:** sayfayı geri düzeltip tekrar ilerlemek aynı sayfaları yine sayıyor (ayrı konu). Okudum'dan Okuyacağım'a dönen kitabın geçmişinde "s. 0'a geldin" yazıyor; doğru ama tuhaf duruyor.
- **B3** ~~Okudum → Okuyorum'a dönünce sayfa %100'de kalıyor.~~ **Düzeltildi (2026-12-07).**
  - **Düzeltme:** `libraryStore.ts` `setStatus`: Okudum'dan Okuyorum'a ya da Okuyacağım'a dönen kitap için iki durum var. Uygulama açıkken az önce Okudum yapılıp geri alınan kitap, bitirmeden önceki sayfasına dönüyor (yanlış dokunuşu geri almak; bitiş sayfa saymadığı için çift sayım yok). Daha önce bitmiş kitap yeniden okuma sayılıyor: sayfa 0, Okuyorum'da başlama günü bugün. Yarım bıraktım'a geçiş bu kuralın dışında (B4).
  - **Simülatörde doğrulandı:** 20 sayfalık kitapta s. 7 → Okudum (tarihsiz) → Okuyorum: "Sayfa 7 / 20", %35. Yeniden Okudum, uygulamayı kapatıp açınca Okuyorum: "Sayfa 0 / 20", "Okumaya başla".
  - **Kalan:** önceki sayfa yalnızca uygulama açıkken hatırlanıyor; kapatıp açınca geri alma da yeniden okuma gibi 0'a dönüyor. Bitirince "O gün kaç sayfa" sorusuna sayfa girilip sonra geri alınırsa, o sayfalar ileride bir daha sayılabilir. B6'dan sonra aynı gün, ayraç sondayken yeniden bitirince soru tekrar açılmıyor; ama geri alınan kitapta "Sayfa gir" ile ilerlerken aynı sayfalar yine sayılabilir (simülatörde görüldü: 20 sayfalık kitapta geçmiş "35 sayfa okudun" dedi).
- **B4** ~~%100'deki kitap Yarım bıraktım yapılınca "0 sayfa kaldı" yazıyor.~~ **Düzeltildi (2026-12-07).**
  - **Düzeltme:** `libraryStore.ts` `setStatus`: az önce Okudum yapılıp Yarım bıraktım'a alınan kitap, B3'teki gibi bitirmeden önceki sayfasına dönüyor. Çok önce bitmiş kitapta nerede bırakıldığı bilinmiyor; sayfa olduğu gibi kalıyor, okur "Sayfa gir" ile düzeltiyor (geri gitmek sayfa saymıyor). `tr.ts` / `en.ts` `book.pageLeft`: son sayfadaki kitapta "· 0 sayfa kaldı" kısmı yazılmıyor, yalnızca "Sayfa 20 / 20".
  - **Simülatörde doğrulandı:** s. 6 → Okudum (tarihsiz) → Yarım bıraktım: "Bıraktığın yer %30 · Sayfa 6 / 20 · 14 sayfa kaldı". Yeniden Okudum, uygulamayı kapatıp açınca Yarım bıraktım: "%100 · Sayfa 20 / 20" ("kaldı" yok). Sayfa gir → 12: "Sayfa 12 / 20 · 8 sayfa kaldı", geçmiş 6 sayfada kaldı (geri gitmek sayılmadı).
  - **Kalan:** çok önce bitmiş kitap Yarım bıraktım'a alınınca "Bıraktığın yer %100" görünüyor; doğru sayfayı okurun girmesi gerekiyor.
- **B5** ~~"Varsayılan düzene dön" onaysız ve geri alınamaz; tek dokunuş süsleri, yerleşimi ve rafa konan tabloları siliyor (`DecorTray.tsx:95`).~~ **Düzeltildi (2026-12-07).**
  - **Düzeltme:** `DecorTray.tsx`: düğme önce `confirm` ile soruyor: "Raf varsayılan düzene dönsün mü?", ne gideceğini anlatan metin (süsler ve kitap sırası sıfırlanır, tablolar raftan iner ama Tablolarım'da kalır, düzen geri gelmez), kırmızı "Sıfırla" ve "Vazgeç". Metinler `tr.ts` / `en.ts` `shelf.resetTitle` / `resetBody` / `resetAction`.
  - **Simülatörde doğrulandı:** Rafım → kalem → "Varsayılan düzene dön": pencere açıldı. Vazgeç: süsler, kediler, nazarlıklar ve kitap sırası olduğu gibi kaldı.
  - **Kalan:** Sıfırla gerçek hesapta denenmedi (rafı silmemek için); sıfırlama kodu değişmedi. Geri alma (undo) yok, onay onun yerine.

### Orta
- **B6** ~~Okudum seçince "O gün kaç sayfa okudun?" bugünün sayfası zaten girilmişken de soruluyor (çift sayım riski); toast giriş alanını örtüyor.~~ **Düzeltildi (2026-12-07).**
  - **Düzeltme:** `StatusSheet.tsx`: bitiş günü için bu kitaba ait sayfalı bir okuma kaydı varsa ve ayraç son sayfadaysa soru hiç açılmıyor, sheet kapanıyor. Kayıt var ama kalan sayfa varsa soru açılıyor ve `PagesThatDay.tsx` "O güne bu kitaptan N sayfa zaten yazılı. Buraya yalnızca ondan sonra okuduklarını yaz." diyor; "Kalan N sayfayı okudum" çipi yalnızca kalanı ekliyor. Soru açıldığında "Okudum rafına geçti" toast'ı soru kapanınca (Kaydet, Atla ya da aşağı kaydırma) gösteriliyor, giriş alanının üstüne binmiyor.
  - **Simülatörde doğrulandı:** "QA B6" (20 sayfa) Okuyorum, bugün kayıt yok → Okudum → Bugün: soru açıldı, ekranda toast yok; Atla'dan sonra toast geldi. Okuyorum'a geri alındı (s. 0), Sayfa gir 5 → Okudum → Bugün: soru açılmadı, toast hemen geldi; geçmişte bugün yalnızca 5 sayfa. İkinci sürüm, "QA B6b" (20 sayfa): Okuyorum, Sayfa gir 5 → Okudum → Bugün: soru açıldı, "O güne bu kitaptan 5 sayfa zaten yazılı…" yazısı ve "Kalan 15 sayfayı okudum" çipi; çip + Kaydet → toast soru kapanınca geldi, geçmiş "20 sayfa okudun, s. 20'ye geldin". Okuyorum'a geri alındı (s. 5), Son sayfa + Kaydet → Henüz değil → Okudum → Bugün: soru açılmadı, toast hemen geldi.
  - **Kalan:** geri alınan kitapta "Sayfa gir" ile yeniden ilerlemek aynı sayfaları bir kez daha sayıyor (B3 notu).
- **B7** ~~Zaman çizelgesi "dün bitirdi" ile "bugün okuyor"u aynı anda gösterebiliyor.~~ **Düzeltildi (2026-12-07).**
  - **Neden:** bitiş günü sorulurken kitabın son okuma günü hesaba katılmıyordu. Bugün sayfa girip Okudum → Dün demek mümkündü; geçmişte bitişten sonraki bir günde okuma görünüyordu.
  - **Düzeltme:** `libraryStore.ts` `lastReadingDay`: bu okumada (başlama gününden beri) sayfa ya da dakika yazılan son gün. `DayPicker.tsx` `FinishDateChoice`: bu günden önceki günler seçilemiyor; "Dün" bu durumda kapalı ve altında "Bu kitabı en son okuduğun gün: Bugün. Bitirdiğin gün bundan önce olamaz." yazıyor. "Başka bir gün" takviminde de önceki günler kapalı. `StatusSheet.tsx` bunu rafındaki kitap için geçiyor. Kitap sayfasında bitiş tarihini düzeltirken (`book/[id].tsx`) alt sınır, başlama günü ile son okuma gününden geç olanı.
  - **Simülatörde doğrulandı:** "QA B7" (20 sayfa) Okuyorum, Sayfa gir 10 (bugün) → Okudum: "Dün" soluk ve basınca bir şey olmuyor, altında "Bu kitabı en son okuduğun gün: Bugün. Bitirdiğin gün bundan önce olamaz." "Başka bir gün": yalnızca 7 Aralık seçilebiliyor, 6'ya basmak seçmiyor, ay/yıl geri okları kapalı. 7 Aralık → Kaydet → "O gün kaç sayfa" (B6 metniyle) → Atla. Geçmişte "Bitirdin" ile "10 sayfa okudun" aynı günde (Bugün). "Bitirdin"e dokunup tarih düzeltmede de 7 Aralık'tan önceki günler kapalı.
  - **Kalan:** önceden kaydedilmiş çelişkili tarihler olduğu gibi kalıyor; okur bitiş tarihini kitap sayfasından düzeltebilir (önceki günler kapalı). Okumayı geç giren okur (dün bitirdi, sayfaları bugün girdi) artık "Dün" diyemiyor; bitiş günü bugün oluyor.
- **B8** ~~Kitap kaldırılınca `reading_sessions` kalıyor (istatistikte hayalet okuma); `covers` (herkese açık) ve `journal` kovasındaki dosyalar da silinmiyor. Onay metni "Notların ve alıntıların da silinir" diyor; aslında defter (çıkartma, fotoğraf) de siliniyor, okuma geçmişi kalıyor.~~ **Düzeltildi (2026-12-07).**
  - **Neden:** `removeFromLibrary` yalnızca not, alıntı ve defter satırlarını siliyordu; okuma günleri hem cihazda hem sunucuda kalıyordu, resim dosyalarına hiç dokunulmuyordu.
  - **Düzeltme:** `libraryStore.ts` `removeFromLibrary`: kitabın okuma günleri cihazdaki listeden hemen düşüyor, sunucuda `reading_sessions` satırları da siliniyor. Defterin fotoğraf yolları silmeden önce okunuyor; satırlar gidince `journal` kovasındaki dosyalar ve okurun kendi kapağı (`covers`, herkese açık) siliniyor. Dosya silme başarısız olursa okura "kaydedilemedi" denmiyor (kitap zaten gitti). Onay metni (TR/EN): "Notların, alıntıların, defterin ve okuma geçmişin de silinir; okuduğun sayfalar istatistiklerinden düşer."
  - **Simülatörde doğrulandı:** "QA B8" (elle eklenen): profil 295 → Sayfa gir 10 → 305 → kaldır → 295, yeniden açınca 295; yeni onay metni göründü. Elle eklenen kitabın okumaları zaten çözülemeyip istatistikten düştüğü için asıl kanıt katalog kitabıyla: "Semaver" Okuyorum, Sayfa gir 10 → profil 305, bugünün mumu yandı; uygulama yeniden açıldı, yine 305 (kayıt sunucuda). Kaldır → 295, bugünün mumu söndü; yeniden açınca yine 295 ve mum sönük. Okuma günleri açılışta sunucudan yüklendiği için (`mine('reading_sessions', …)`) satırın sunucudan da silindiği görülüyor. Metro günlüğünde "Not saved" yok.
  - **Kalan:** kovadaki dosyaların silindiği uygulamadan görülemiyor (Storage panelinden bakılabilir). Kapak sonradan değiştirildiyse eski kapak dosyası zaten kalıyordu, hâlâ kalıyor. Elle eklenen kitabın ortak `books` satırı ve onun kapağı silinmiyor (başka okurlar da kullanıyor olabilir). Bu düzeltmeden önce kaldırılan kitapların okuma günleri sunucuda kalıyor (aşağıda "Canlıda kalan test verisi").
- **B9** ~~12 saniyelik oturum "1 dk" olarak kaydediliyor (`Math.max(1, …)`).~~ **Düzeltildi (2026-12-07).**
  - **Neden:** seans süresi en az 1 dakikaya yuvarlanıyordu; birkaç saniyelik seans da takvime "1 dk okuma" olarak giriyordu. Okuma odası ise tam dakika sayıyor, bir dakikadan kısa oturumu hiç yazmıyor.
  - **Düzeltme:** `session/[id].tsx` `save`: dakika okuma odasındaki gibi tam dakika (`Math.floor(elapsed / 60)`). Ne dakika ne sayfa varsa okuma günü yazılmıyor. Toast: sayfa + dakika → eski metin; yalnız sayfa → "5 sayfa. Mum yanmaya devam ediyor"; yalnız dakika → "1 dk okudun"; hiçbiri yoksa ayraç değiştiyse ayraç metni, değişmediyse "Bir dakikadan kısa sürdü, takvimine eklenmedi" (TR/EN yeni iki metin).
  - **Simülatörde doğrulandı:** "Semaver" (katalog) Okuyorum. 14 sn seans, sayfa değişmeden Kaydet → "Bir dakikadan kısa sürdü, takvimine eklenmedi"; okuma geçmişinde okuma satırı yok. 10 sn seans, sayfa 5 → "5 sayfa. Mum yanmaya devam ediyor"; geçmiş "5 sayfa okudun, s. 5'e geldin" (dakika yok). 1 dk 13 sn seans, sayfa değişmeden → "1 dk okudun"; geçmişte bugün "5 sayfa okudun, s. 5'e geldin · 1 dk". Kitap sonra kaldırıldı (B8 ile okuma günleri de silindi).
  - **Kalan:** önceden kaydedilmiş "1 dk"lık kısa seanslar olduğu gibi kalıyor. Okuma odasıyla aynı kural (aşağı yuvarlama): 1 dk 50 sn "1 dk" sayılıyor.
- **B10** ~~`challenges.finished` TR/EN'de çift tanım (lint hatası, Rafım dışı).~~ **Kendiliğinden kapandı (2026-12-07), kod değişikliği yok.**
  - **Neden:** çift tanım, test sırasında commit'lenmemiş meydan okuma çalışmasındaydı ("Bitenler" hiçbir commit'te yok). O çalışma commit'lenirken (`b795595` "Translate challenges into English") tek tanım kaldı: `challenge.finished` = "Biten meydan okumalar" / "Finished challenges".
  - **Doğrulandı:** `npm run lint` ve `npx eslint src/i18n/tr.ts src/i18n/en.ts` hatasız; `challenge` bloğunda başka yinelenen anahtar yok.

### Düşük
- **B11** ~~Yayınevi ("HarperCollins") kelime ortasından kırılıyor.~~ **Düzeltildi (2026-12-07).**
  - **Neden:** sayfa, yıl ve yayınevi üç eşit sütundu; uzun bir yayınevi adı dar sütuna sığmayıp harf ortasından bölünüyordu.
  - **Düzeltme:** `book/[id].tsx`: `Fact`'e `wide` eklendi; yayınevi sütunu diğerlerinin iki katı yer alıyor (`factWide: { flex: 2 }`).
  - **Simülatörde doğrulandı:** 1984 sayfası: "HarperCollins" tek satırda, sayfa ve yıl yerinde.
  - **Kalan:** bundan da uzun bir ad iki satıra iner ama kelime arasından kırılır.
- **B12** ~~Katalog başlıklarında Türkçe harf yok ("Gece Yarisi", "Hayvan Ciftligi").~~ **Düzeltildi (2026-12-07), canlıda.**
  - **Neden:** Google Books aynı kitabı bazen Türkçe harfsiz gönderiyor; `book-search` ilk geleni alıp kataloğa öyle yazıyordu.
  - **Düzeltme:** `supabase/functions/book-search/index.ts`: sonuçlar Türkçe harfler katlanmış başlık + yazarla eşleniyor (`fold`); aynı kitabın iki yazımından Türkçe harfli olan tutuluyor (`betterSpelling`), kataloğa da o yazılıyor. Kataloğa önceden yazılmış iki başlık için `docs/taslak/katalog_turkce_harfler.sql` (önce select, sonra iki update).
  - **Doğrulandı:** SQL canlıda çalıştırıldı; `books` tablosunda iki başlık "Hayvan Çiftliği" ve "Gece Yarısı Kütüphanesi". Uygulama yeniden açılınca rafta ve "Şu an okuyorsun" listesinde ikisi de Türkçe harfli.
  - **Deploy sonrası:** `book-search` canlıya alındı (2026-12-07). Harfsiz "sabahattin ali icimizdeki" araması: "İçimizdeki Şeytan" ve ötekiler Türkçe harfli geldi, aynı kitabın harfsiz kopyası listede yok. Rafa bir şey eklenmedi.
  - **Kalan:** kaynağın yalnızca harfsiz gönderdiği bir başlık ("Sabahattin Ali Üc Roman") öyle kalıyor; seçilecek başka yazım yok. Katalogda başka harfsiz başlık olabilir; SQL yalnızca bu ikisini düzeltti.
- **B13** ~~Günlükte silmeden sonra başlık "Sayfa 2 / 1".~~ **Düzeltildi (2026-12-07).**
  - **Neden:** son sayfadaki tek şey silinince sayfa kapanıyordu ama açık sayfa numarası olduğu gibi kalıyordu.
  - **Düzeltme:** `journal/[id].tsx`: açık sayfa, sayfa sayısını aşarsa çizim sırasında son sayfaya çekiliyor.
  - **Simülatörde doğrulandı:** 2. sayfadaki not silinince başlık "Sayfa 1 / 1" oldu, görünüm 1. sayfaya döndü, arkadaşın post-it'i yerinde.
- **B14** ~~Diğer sayfalarda içerik varken boş 1. sayfa "Defterin boş" diyor.~~ **Düzeltildi (2026-12-07).**
  - **Neden:** "Defterin boş" yalnızca 1. sayfaya bakıyordu; kitap sayfasındaki açık defter de yalnızca 1. sayfayı gösteriyordu.
  - **Düzeltme:** `journal/[id].tsx`: "Defterin boş" yalnızca bütün sayfalar boşken; içerikli defterin boş sayfasında sayfa metni. `OpenBookSpread.tsx`: kitap sayfasındaki defter, okurun kendi içeriği olan ilk sayfayı gösteriyor (post-it'ler sayılmıyor).
  - **Simülatörde doğrulandı:** notu 2. sayfada olan defterde kitap sayfasının sağ yaprağında o not göründü. Not silinince yalnız arkadaşın post-it'i kaldı ve "Defterin boş" yazdı, bu doğru.
- **B15** ~~Alıntı formundaki ikonlar dolu leke gibi görünüyor.~~ **Düzeltildi (2026-12-07).**
  - **Neden:** çiplerdeki kamera ve fotoğraf ikonları `2bcd418`'de zaten çizgiye çevrilmişti. Kalan, alıntı ikonuydu: çizgi olarak çizilen tırnak başları "99" gibi okunuyordu.
  - **Düzeltme:** `Icon.tsx` `quote`: iki tırnağın başı baskıdaki gibi dolu daire, kuyruğu çizgi. `Svg`'ye `color` verildi ki `currentColor` dolgusu mürekkep rengini alsın.
  - **Simülatörde doğrulandı:** defterin + sheet'inde ve ekle sekmesinde alıntı karosu ” olarak görünüyor; çipler çizgi.
- **B16** ~~Sergi paylaşımı: iOS'ta `fileName` kullanılmıyor, dosya "DD738D63-….png" adıyla gidiyor; menü ~2 sn gecikmeyle açılıyor, arada yükleniyor göstergesi yok.~~ **Düzeltildi (2026-12-07).**
  - **Neden:** görüntü rastgele adla önbelleğe kaydedilip o adla paylaşılıyordu. Gecikmenin bizdeki kısmı küçük: ölçümde yakalama ~140 ms, taşıma ~30 ms (ilk seferde 270 + 300 ms); kalan süre iOS'un paylaşım menüsünü hazırlaması.
  - **Düzeltme:** `shareImage.ts`: yakalanan dosya `expo-file-system` ile kartın adına taşınıyor (`kitapligim.png`), `UTI: 'public.png'` ile paylaşılıyor. `package.json`: `expo-file-system` doğrudan bağımlılık (zaten Expo ile geliyordu, `yarn.lock` değişmedi). `exhibit.tsx`: paylaşım sürerken paylaş düğmesinde ikon yerine gösterge dönüyor (`accessibilityState.busy`).
  - **Simülatörde doğrulandı:** Sergi → paylaş: düğmede gösterge döndü, menüde "kitapligim · PNG Görüntüsü · 1,7 MB"; menü kapanınca ikon geri geldi.
  - **Kalan:** iOS'un menüyü açma süresi bizde değil; gösterge bu süreyi kapsıyor.
- **B17** ~~Kapak kırpma: sırt rengi en sık 16'lık renk kovası; karışık fotoğrafta gölgeler kazanıyor ve sırt siyah çıkıyor.~~ **Düzeltildi (2026-12-07).**
  - **Neden:** tek bir koyu gölge tonu, ışıkla birçok tona dağılmış kapak renginden sık çıkıyordu.
  - **Düzeltme:** `bookPhotoAnalysis.ts` `mainColour`: doygun pikseller renk tonuna göre 24 dilime, ötekiler koyu / orta / açık gri bantlara ayrılıyor. En kalabalık üç komşu ton dilimi (0° çevresinde de) en kalabalık gri bantla karşılaştırılıyor; renk biraz öncelikli (×1.35). Sonuç, kazananın piksellerinin ortalaması. `bookPhotoAnalysis.test.ts`: düz kırmızı, gölgeli mavi, kırmızı yazılı siyah kapak, krem kapak ve 0°'nin iki yanındaki kırmızı için beş test.
  - **Simülatörde doğrulandı:** galeriden kapak seçilip kırpma ekranına gelindi: bordo kitap bordo sırt, şelale fotoğrafının ortası lavanta verdi. Yosunlu fotoğraf (IMG_0003): eski #0A0703, yeni #5A4420. Her seferinde Vazgeç; hiçbir şey yüklenmedi.
  - **Kalan:** çoğu gerçekten koyu olan fotoğrafta (IMG_0005'in sol karesi, piksellerin %75'i çok koyu) sırt yine koyu çıkıyor; bu doğru sayılır.
- **B18** ~~Süs eklemek ~1 sn gecikmeli; yeni süs hep en sona (gerekirse yeni rafa) gidiyor, kullanıcı nereye geldiğini aramak zorunda.~~ **Düzeltildi (2026-12-07).**
  - **Neden:** yeni süs dizinin sonuna ekleniyordu; son raf doluysa görünmeyen yeni bir raf açılıyordu. Dokunuşta geri bildirim de yoktu, gecikme gibi hissediliyordu.
  - **Düzeltme:** `layout.ts` `roomFor`: süs, en alttan başlayarak yeri olan ilk rafın sonuna gidiyor; hiçbir şeyin rafı değişmiyorsa. Hiçbir rafta yer yoksa sona (yeni raf). `shelfStore.ts`: açık raflar genişliklerini bildiriyor (`reportShelfWidth`), dar olan karar veriyor; `addDecor` / `addPainting` bunu kullanıyor ve yeni gelenin yerini kısa süre tutuyor (`arrivalIndex`). `Bookcase.tsx`: yeni süs küçükten büyüyerek geliyor, görünmüyorsa sayfa onu ortalayacak kadar kayıyor. `DecorTray.tsx`: karoya dokununca dokunma titreşimi. Yan düzeltme: düzenleme modunda mumun ✕'ine basınca "mumun bekliyor" toast'ı da çıkıyordu; artık çıkmıyor.
  - **Simülatörde doğrulandı:** üst raftan nazarlık kaldırılınca yeni mum üst rafın sonuna gitti (önceden görünmeyen 3. raf açılıyordu). Hiç yer yokken 3. raf açıldı ve sayfa onu gösterecek kadar kaydı. Nazarlık geri eklenince sağ üste gitti, sayfa yukarı kaydı. Düzenleme modunda mumun ✕'i toast vermedi. Raf eski haline getirildi.
  - **Kalan:** büyüme animasyonu durağan ekran görüntüsünde yakalanamadı. Sergide yerleşim ayrıca denenmedi (aynı kod; açık rafların dar olanı karar veriyor).

## UX taraması (Rafım ve çevresi)

**Eksik**
- Boş filtrede (ör. Yarım bıraktım'da kitap yoksa) mesaj yok; raf sadece soluk.
- Başlıktaki üç ikonun (genişlet, lamba, kalem) etiketi yok; ilk kullanımda ne yaptıkları belli değil.
- Lamba durumu kalıcı değil; Sergi de her açılışta ışıklar açık başlıyor.
- Sheet'lerde Vazgeç düğmesi yok (sadece aşağı kaydırma).
- Oturumdan çıkış diyaloğunda "Kaydet ve çık" yok; birincil düğme "Kaydetme".
- Raftan kaldırma toast'ında "Geri al" yok; "Varsayılan düzene dön"de onay yok (B5, düzeltildi: onay eklendi).
- Paylaşım hazırlanırken gösterge yok (B16, düzeltildi: düğmede gösterge dönüyor).

**Fazla / gereksiz**
- Yüzde/sayfa çipi kitabın modunu kalıcı değiştiriyor; tek seferlik bir bakış için fazla etkili.
- İnceleme yayınlandıktan sonra Akış'a atması, kullanıcıyı kitaptan koparıyor.

**Kafa karıştıran**
- Sekme "Raf", sayfa başlığı "Rafım".
- Filtre satırı ekranın sağında kesik ("Yarım br…") ve kaydırılabildiğine dair ipucu yok.
- "Şu an okuyorsun" listesi seçili filtreyi izlemiyor.
- Mumun anlamı ancak dokununca öğreniliyor.
- Ruh hali satırı sheet'in en altında, gözden kaçıyor.
- Tablo sayfasında iki aynı "<" var: biri geri, biri önceki ay.
- Düzenleme ipucu Rafım'da ve Sergi'de farklı metinle anlatılıyor.
- Menü → compose geçişinde belirgin gecikme var.

## Canlıda kalan test verisi
- 1984 üzerinde "Test incelemesi (silinecek)" inceleme gönderisi (Akış'tan silinmeli).
- "Test Kitabı QA"nın `reading_sessions` kayıtları (2026-12-06, toplam ~125 sayfa): B8 düzeltmesinden önce kaldırıldığı için sunucuda kalıyor. Aşağıdaki B1–B7 kitaplarınınkiler de öyle. Elle eklenen kitaplar olduğu için uygulamada istatistiğe girmiyorlar, ama satırlar duruyor. Temizlemek istersen önce bak, sonra sil (Supabase SQL):
  `select * from reading_sessions rs where not exists (select 1 from user_books ub where ub.user_id = rs.user_id and ub.book_id = rs.book_id);`
  Doğruysa aynı koşulla `delete from reading_sessions rs where not exists (…);`
- Kitap, alıntısı ("QA test alıntısı (silinecek)"), defteri ve Kareli kâğıt ayarı kitapla birlikte silindi. Raf düzeni testten önceki haline döndü.
- B1 doğrulaması (2026-12-07): "Test Kitabı B1" (10 sayfa) eklendi, okundu olarak işaretlendi ve kaldırıldı. Alıntısı kitapla silindi; bugünkü `reading_sessions` kayıtları (~10 sayfa, 1 dk) kalıyor (B8).
- B2 doğrulaması (2026-12-07): "Test Kitabı B2" (20 sayfa, tarihsiz Okudum) eklendi ve kaldırıldı. Bugünkü `reading_sessions` kayıtları (~8 sayfa) kalıyor (B8).
- B3 doğrulaması (2026-12-07): "Test Kitabı B3" (20 sayfa, tarihsiz Okudum) eklendi ve kaldırıldı. Bugünkü `reading_sessions` kayıtları (~7 sayfa) kalıyor (B8).
- B4 doğrulaması (2026-12-07): "Test Kitabı B4" (20 sayfa, tarihsiz Okudum) eklendi ve kaldırıldı. Bugünkü `reading_sessions` kayıtları (~6 sayfa) kalıyor (B8).
- B6 doğrulaması (2026-12-07): "QA B6" (20 sayfa) eklendi, bugün bitirildi ve kaldırıldı. Bugünkü `reading_sessions` kaydı (5 sayfa) kalıyor (B8).
- B6 ikinci sürüm doğrulaması (2026-12-07): "QA B6b" (20 sayfa) eklendi, bugün bitirildi ve kaldırıldı. Bugünkü `reading_sessions` kayıtları (toplam 35 sayfa) kalıyor (B8).
- B7 doğrulaması (2026-12-07): "QA B7" (20 sayfa) eklendi, bugün bitirildi ve kaldırıldı. Bugünkü `reading_sessions` kaydı (10 sayfa) kalıyor (B8).
- B9 doğrulaması (2026-12-07): "Semaver" yeniden eklendi, üç seans kaydedildi, kaldırıldı; okuma günleri kitapla silindi.
- B8 doğrulaması (2026-12-07): "QA B8" (elle eklenen) ve katalogdaki "Semaver" eklendi, 10'ar sayfa girildi, kaldırıldı. İkisinin de okuma günleri kitapla silindi; geride kayıt kalmadı. Elle eklenen "QA B8"in ortak `books` satırı duruyor.
