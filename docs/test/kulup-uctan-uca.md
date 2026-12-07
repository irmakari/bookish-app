# Kulüp: uçtan uca test senaryoları

Kapsam: alt menüdeki **Kulüp** sekmesi ve oradan gidilen her sayfa: kulüp listesi, kulüp kur, davet koduyla katıl (ve davet linki), kulüp sayfası, davet sheet'i, sohbet, sayfa notları, okuma odası (kafe), sıradaki kitap, ilk avatar, kitap detayı, üye profili.
Ortam: iPhone 16 simülatörü (iOS 18.1), dev client + Metro, **canlı Supabase** (yazan senaryolar gerçek hesaba yazar; geri alınmayanlar en altta). İki kişilik senaryolar için ikinci hesap web önizlemede.
Test tarihi: 2026-12-07.

İşaretler: `[x]` geçti · `[!]` hata bulundu · `[-]` atlandı (neden yanında) · `[ ]` henüz yok
Tür: **K** = kodsal test · **S** = simülatörde kullanıcı gözüyle · **2K** = iki hesapla (simülatör + web)
Hata numaraları (C1…) aşağıdaki **Bulgular** bölümüne bakar.

## 0. Kodsal kontroller
- [x] K0.1 TypeScript (`npm run typecheck`) hatasız
- [x] K0.2 Lint (`npm run lint`) hatasız
- [x] K0.3 Birim testler (`npm test`) yeşil — 37 test
- [x] K0.4 Veritabanı testleri (`supabase/tests/run.sh`) yeşil; kulüp için ayrı test dosyası (`clubs.test.sql`): — 43 kulüp kontrolü dahil, 0 hata
  - üye olmayan kulübü, üyeleri, kitabı, notları, sohbeti göremiyor
  - `club_preview` kodla yalnız ad / açıklama / kitap / üye sayısı veriyor; yanlış kod boş
  - `join_club`: küçük harf ve boşluklu kod çalışıyor; ikinci kez katılmak çift üyelik yapmıyor; 30 kişide "full"
  - kurucu kulüpten "ayrılamıyor", yalnız kapatabiliyor; üye kendi üyeliğini silebiliyor, başkasınınkini silemiyor
  - `start_club_book` yalnız kurucu; önceki kitap `done` oluyor, aynı anda tek `current`
  - not / mesaj yalnız üye yazabiliyor; başka kulübün kitabına bağlı mesaj reddediliyor; başkasının notu / mesajı silinemiyor
  - kulüp kapanınca üyelik, kitaplar, notlar, mesajlar gidiyor
- [x] K0.5 Kulüp ekranlarındaki her `router.push` hedefinin route dosyası var (`/club/new`, `/club/join`, `/club/[id]`, `/club/[id]/chat|notes|room|next`, `/avatar`, `/book/[id]`, `/friend/[id]`)
- [x] K0.6 Saf hesaplar: `daysLeftLabel` (yarın / bugün / doldu / tarih yok), `pageDueToday` (başlangıç günü 0, bitiş günü son sayfa, süre bitince son sayfada kalıyor), `unreadIn` (kendi mesajın okundu sayar), `deadlineFrom` — `daysLeftLabel` ve `pageDueToday` test edildi (`clubDates.test.ts`); `unreadIn` ve `deadlineFrom` için hâlâ test yok
- [x] K0.7 TR ve EN çevirilerinde anahtarlar eşit (`en: Strings` tipi zorluyor)

## 1. Kulüp sekmesi / liste (S)
- [x] S1.1 Alt menüden Kulüp açılıyor, sekme seçili; başlık "Birlikte okuyun / Kulüpler"
- [x] S1.2 Kulüp kartı: ad, kitap kapağı / adı / yazarı, ilerleme çubuğu, üye yüzleri ve "N okur", "s. X / Y · N gün kaldı"
- [!] S1.3 Okunmamış mesaj varsa kartta sayı rozeti; sohbeti açıp dönünce rozet kayboluyor — C9: rozet yalnız yenileyince geliyordu; düzeltildi, artık canlı geliyor
- [x] S1.4 Karta dokununca kulüp sayfası açılıyor
- [!] S1.5 Boş durum: kulübü yoksa "Henüz bir kulübün yok" ve açıklama; yüklenirken boş durum yanıp sönmüyor — C5: yüklenirken açıklama yanıp sönüyordu; düzeltildi (kodda; boş hesapla ekranda bakılmadı)
- [x] S1.6 Aşağı çekince yenileniyor
- [x] S1.7 "Kulüp kur" ve "Davet koduyla katıl" satırları doğru sayfaları açıyor

## 2. Kulüp kur (S)
- [x] S2.1 Sayfa açılıyor: ad, açıklama, ilk kitap seçici ("Rafından" okunanlar / okunacaklar), süre çipleri (varsayılan 1 ay)
- [x] S2.2 Ad ya da kitap yokken "Kulübü kur" kapalı (kodda: `disabled={!ready}`)
- [x] S2.3 Kitap arama: raftan + çevrimiçi sonuç, sonuç yokken mesaj, Türkçe harfsiz arama — "kurk mantolu" Kürk Mantolu Madonna'yı buldu
- [x] S2.4 Kitap seçilince kart, "Değiştir" ile geri dönülüyor
- [x] S2.5 Ad 40, açıklama 200 karakterde duruyor (kodda: 40 / 200)
- [x] S2.6 Bir şey yazıp geri → "Kulüp kurulmadı" onayı; Vazgeç sayfada bırakıyor
- [x] S2.7 Kur → kulüp sayfası açılıyor (geri tuşu yeni kulüp formuna dönmüyor); kitap rafa "okunuyor" olarak giriyor; liste kartı geliyor

## 3. Davet koduyla katıl (S + 2K)
- [x] S3.1 Sayfa açılıyor, kod kutusu odakta, klavye büyük harf
- [x] S3.2 Küçük harf / tire / boşluk temizleniyor, 8 karakterde duruyor
- [!] S3.3 Yanlış kod → "Bu kodla bir kulüp yok" — C2: hata yazısı yeni kod yazınca da kalıyordu; düzeltildi
- [x] S3.4 Doğru kod → önizleme kartı: ad, açıklama, üye sayısı, şu an okunan kitap, "Kulübe katıl"
- [x] S3.5 Zaten üyesi olduğun kodda düğme "Kulübe git"
- [!] S3.6 Davet mesajı ya da linki yapıştırınca kod ayıklanıyor — C1: yapıştırılan mesaj anlamsız bir kod üretiyordu; düzeltildi, simülatörde ve web'de doğrulandı
- [x] S3.7 Davet linki (`bookish://club/join?code=…`) uygulamayı katıl sayfasında kodla açıyor — küçük harfli kodla bile
- [!] 2K3.8 İkinci hesap kodla katılıyor: toast, kulüp sayfası açılıyor, kitap rafına ekleniyor; birinci hesapta üye sayısı artıyor — C3: toast "… kulübü kulübüne" diyordu; düzeltildi ("Katıldın: QA Kulübü")

## 4. Kulüp sayfası (S)
- [x] S4.1 Başlık: "Kitap kulübü", ad, açıklama, üye yüzleri ve "N okur", sağda davet ikonu
- [x] S4.2 Tek üyeyken "Arkadaşlarını çağır" satırı var; ikinci üye gelince kalkıyor
- [x] S4.3 Davet sheet'i: kod büyük ve seçilebilir, "Davet linkini paylaş" iOS paylaşım menüsünü açıyor, mesajda link ve kod var — kopyala düğmesi yok, bkz. UX taraması
- [x] S4.4 "Şu an okuyoruz": kitap kartı → kitap detayı; kalan gün notu
- [!] S4.5 Üye ilerlemesi: en ileriden geriye sıralı, kendi ayracın vurgulu, "kurucu" etiketi, bitirenlerde "bitirdi", bugünün hedef çizgisi ve açıklaması doğru — C6: hedefin önündeyken de "bugün s. X'e gelmiş olmalısın" yazıyordu; düzeltildi
- [-] S4.6 Üyeye dokununca profili, kendine dokununca kitap detayı ayrıca bakılmadı (sohbetteki avatar profili açıyor, 2K5.11)
- [-] S4.7 Kitap rafında yoksa "rafında okunuyor olarak yok" kutusu ve "Rafa ekle" çalışıyor iki hesapta da kitap raftaydı
- [!] S4.8 Sohbet önizlemesi: son 2 mesaj; ileriden gelen mesaj "s. X · senden ileride" olarak gizli; "N yeni mesaj" / "Sohbete git" — C7: "Bitirdik"ten sonra eski kitabın ileriden mesajları mühürsüz kalıyordu; düzeltildi
- [x] S4.9 Sayfa notları önizlemesi: açık notlar, mühürlü not sayısı, "Not yaz" / "Tümü ve yaz"
- [!] S4.10 "Birlikte okuduklarımız": geçmiş kitaplar, dokununca kitap detayı — C8: geçmiş kitabın notlarına ulaşılamıyordu; kapak artık o kitabın notlarını açıyor
- [x] S4.11 Kurucu: "Bitirdik, sıradaki kitap" ve "Kulübü kapat"; üye: yalnız "Kulüpten ayrıl"
- [x] S4.12 Ayrıl / kapat onayında Vazgeç hiçbir şey yapmıyor
- [x] S4.13 Olmayan / ayrılınmış kulüp id'si → "Bu kulübü göremiyorsun"
- [x] S4.14 Aşağı çekince yenileniyor; geri tuşu Kulüp sekmesine — bir kez Raf'a döndü; Fast Refresh sonrasıydı, tekrar etmedi

## 5. Sohbet (S + 2K)
- [x] S5.1 Açılıyor: üstte kulüp adı, "kitap · sen s. X", sağda kapak → kitap detayı
- [x] S5.2 Boşken açıklama; boş kutuda gönder kapalı
- [!] S5.3 Mesaj gönderiliyor, sağda balon ve saat; kulüp sayfasında önizlemede görünüyor — C10: son satır balonu doldurunca saat metnin üstüne biniyordu; düzeltildi
- [x] S5.4 Basılı tut → menü: Yanıtla, Mesajı sil (kendi); sil onayı
- [!] S5.5 Sağa kaydırınca yanıt; yanıt çubuğu ve iptal; giden mesajda alıntı — C4: "Irmak Test adlı okura yanıt" çeviri gibiydi; artık "Yanıt: Irmak Test"
- [x] S5.6 Gün ayıracı (Bugün / Dün / tarih); aynı kişinin art arda mesajları gruplanıyor
- [-] S5.7 Klavye açılınca kutu klavyenin üstünde, liste en sonda ayrıca bakılmadı
- [x] 2K5.8 Diğer hesabın mesajı canlı geliyor (yenilemeden); kulüp listesinde okunmamış rozeti — rozet canlı (C9 sonrası)
- [x] 2K5.9 İleriden yazılmış mesaj mühürlü; dokununca açılıyor
- [x] 2K5.10 Başkasının mesajında menü: Yanıtla, Şikâyet et (sheet açılıyor), Engelle (onay, Vazgeç) — şikâyet sheet'i açıldı, gönderilmedi; engelle onayı denenmedi
- [x] 2K5.11 Avatara dokununca üyenin profili

## 6. Sayfa notları (S + 2K)
- [x] S6.1 Açılıyor: "kulüp · sen s. X" ve kitap adı; boşken "İlk notu sen bırak"
- [x] S6.2 Sayfa kutusu bulunduğun sayfayla dolu; değiştirilebiliyor, kitabın sayfa sayısını geçemiyor
- [x] S6.3 Not ekleniyor, sayfa sırasında yerini alıyor, görünüyor
- [x] S6.4 Kendi notunu "Sil" ya da basılı tutarak silme (onaylı)
- [x] 2K6.5 Diğer hesabın ileri sayfadaki notu mühürlü ("N sayfa sonra açılacak"); sayfa ilerleyince açılıyor — "25 sayfa sonra açılacak"
- [-] S6.6 Klavye açılınca kutu klavyenin üstünde ayrıca bakılmadı

## 7. Okuma odası (S)
- [x] S7.1 Avatarı yoksa önce avatar oluşturma açılıyor; kaydedince odaya giriliyor
- [x] S7.2 Oda açılıyor: kafe çizimi, üstte kulüp adı ve "boş" / "N kişi", gündüz / akşam düğmesi
- [x] S7.3 "Otur ve oku" → bir koltuğa oturuluyor, saat işliyor; boş koltuğa dokunarak yer değiştirme
- [x] S7.4 Mola / devam; "Bitir" → 1 dk altıysa "kalktın" toast'ı, üstüyse sayfa sorusu — "Kalktın" toast'ı; 1 dk üstü denenmedi
- [x] S7.5 12 saniye dokunulmazsa karanlık okuma ekranı; dokununca geri — "Bitir" bu yüzden ilk dokunuşta tepki vermiyor gibi görünüyordu; hata değil
- [-] S7.6 Kendine dokununca kişi sheet'i, avatar düzenle ayrıca bakılmadı
- [-] S7.7 Geri ile kulüp sayfası; otururken çıkınca kulüp sayfasında "Odadasın · okumaya dön" ayrıca bakılmadı
- [x] 2K7.8 Diğer hesap odadayken simülatörde "Şu an 1 kişi okuyor" ve odada görünüyor

## 8. Sıradaki kitap (S, kurucu)
- [x] S8.1 Açılıyor: kulüp adı, "Sıradaki kitap", "… birlikte okunanlara geçer"; şu anki kitap seçicide yok
- [x] S8.2 Kitap seçmeden "Başlayalım" kapalı
- [x] S8.3 Başlat → toast, kulüp sayfası yeni kitapla; eski kitap "Birlikte okuduklarımız"da; yeni kitap rafa ekleniyor
- [x] S8.4 Üye olmayan / kurucu olmayan → "Kitabı sadece kulübü kuran seçer"

## 9. Ayrılma ve kapatma (S + 2K)
- [x] 2K9.1 Üye ayrılıyor: Kulüp sekmesine dönüyor, kart yok; kurucuda üye sayısı azalıyor
- [!] S9.2 Kurucu kapatıyor: onay, Kulüp sekmesine dönüş, kart yok — C11: onay metni sohbetin de silindiğini söylemiyordu; düzeltildi
- [x] 2K9.3 Kapatılan kulübün sayfası / sohbeti açıksa diğer hesapta "göremiyorsun"

## 10. Genel (S)
- [x] S10.1 Sekmeler arasında gidip gelince Kulüp sekmesi tazeleniyor
- [-] S10.2 Ekranda kırmızı hata yok; Metro logunda kulüp kaynaklı uyarı yok Metro loguna ayrıca bakılmadı; ekranda kırmızı hata görülmedi
- [-] S10.3 Karanlık mod: kart, sohbet balonları, davet bileti okunur karanlık mod denenmedi

---

## Bulgular

| # | Nerede | Sorun | Düzeltme | Durum |
|---|---|---|---|---|
| C1 | Davet koduyla katıl (kulüp ve meydan okuma) | Davet mesajının tamamı yapıştırılınca kutu metnin ilk 8 harfinden anlamsız bir kod alıyordu; kulüp bulunamıyordu. | `src/lib/inviteCode.ts`: önce linkteki `code=`, yoksa mesajdaki son 8 haneli kod, yoksa yazılanın ilk 8 harfi. İki katıl sayfası da kullanıyor; birim testi var. | Düzeldi, simülatör + web |
| C2 | Davet koduyla katıl | "Bu kodla bir kulüp yok" yazısı, yeni kod yazılırken de kalıyordu. | Her yazışta hata durumu sıfırlanıyor. | Düzeldi |
| C3 | Katılınca toast | "QA Kulübü kulübüne katıldın" (kulübü kulübüne). | `Katıldın: {ad}` | Düzeldi, web |
| C4 | Sohbet yanıt çubuğu | "Irmak Test adlı okura yanıt" çeviri gibi duruyordu. | `Yanıt: {ad}` / `Yanıt: kendi mesajın` | Düzeldi, simülatör |
| C5 | Kulüp listesi, sayfa notları | Yüklenirken bir an boş durum yazısı görünüyordu. | Boş durum ancak veri gelince gösteriliyor. | Düzeldi (kodda) |
| C6 | Kulüp sayfası, üye ilerlemesi | Okur hedefin önündeyken de "bugün s. X'e gelmiş olmalısın" diyordu. | Öndeyse "Bugünün hedefi s. X · öndesin" (`dueAhead`); hesap `clubDates.ts`'e taşındı, testli. | Düzeldi |
| C7 | Sohbet ve kulüp sayfasındaki sohbet önizlemesi | **Spoiler sızıntısı:** "Bitirdik, sıradaki kitap"tan sonra eski kitaba yazılmış, okurun ilerisindeki mesajlar mühürsüz görünüyordu (mühür yalnız şu anki kitaba bakıyordu). | `clubLineAhead` (`clubSpoiler.ts`) mesajı yazıldığı kitaba göre mühürlüyor; o kitabı rafında bitirmeyen için mühür kalıyor. 6 birim testi var. | Düzeldi, web ("s. 85 · senden ileride") |
| C8 | Kulüp sayfası, "Birlikte okuduklarımız" | Uyarı "notlar orada kalır" diyordu ama geçmiş kitabın notlarına gidilemiyordu (kapak kitap detayını açıyordu). | Kapak `/club/[id]/notes?book=…` açıyor: salt okunur, "KULÜP · BİRLİKTE OKUDUK", "Kitabın sayfası" bağlantısı, ileriden notlar mühürlü, yazma alanı yok. | Düzeldi, simülatör + web |
| C9 | Kulüp listesi | Okunmamış mesaj rozeti yalnız aşağı çekince güncelleniyordu. | `listenToClubChats()`: liste açıkken yeni mesajlar canlı geliyor. | Düzeldi, simülatör (1 → 2 yenilemeden) |
| C10 | Sohbet balonu | Son satır balonu tam doldurunca saat son kelimenin üstüne biniyordu ("bile." ile "11:23"). Saat için bırakılan boşluklar satır sonunda taşıp yer açmıyordu. | Boşluk yerine saatin görünmez bir kopyası; sığmazsa saat alt satıra iniyor. | Düzeldi, simülatör |
| C11 | Kulübü kapat onayı | Metin sohbetin de silindiğini söylemiyordu (veritabanında siliniyor). | "Kulüp, üyelikler, sohbet ve tüm notlar herkes için silinir." | Düzeldi, simülatör |

## UX taraması (Kulüp ve çevresi)

Düzeltilmedi; sırayla değerlendirilecek:

1. **Kopyala yok:** davet kodu ve mesajlar kopyalanamıyor. `expo-clipboard` yerel modül ister; okuma odası native build'ine eklenebilir.
2. **Davet linki tıklanmıyor:** `bookish://` linki WhatsApp / Mesajlar'da tıklanabilir görünmüyor. Universal link (https) gerekiyor.
3. **Kurucu araçları eksik:** kulübün adı / açıklaması değiştirilemiyor, üye çıkarılamıyor, kuruculuk devredilemiyor (kurucu ayrılamıyor, yalnız kapatabiliyor).
4. **Ayrılan üye fark edilmiyor:** kurucuya bildirim yok; sadece "N okur" azalıyor.
5. **Sıradaki kitaba geçiş:** geride kalan üyeler varken kurucuya uyarı / onay yok.
6. **Eski kitaba ait mühürlü mesaj** hangi kitaba ait olduğunu söylemiyor ("s. 85 · senden ileride"); iki kitap aynı sayfa aralığındaysa kafa karıştırabilir.
7. **Katıl önizleme kartı:** üstteki renkli bant köşelerde kırpılıyor ve kulübün rengi yerine genel vurgu rengini kullanıyor.
8. **Okuma odası "Bitir"** çift dokunmaya karşı korumalı değil (meşgul durumu yok).
9. **Kapanan kulübün bildirimleri** (katıldı, not) bildirim kutusunda kalıyor; dokununca "Bu kulübü göremiyorsun" açılıyor. Metin "kulüp kapatılmış olabilir" dediği için kabul edilebilir.
10. **Üye profili:** geri oku durum çubuğuna taşmış göründü; geçiş anında çekilmiş bir ekran görüntüsü olabilir, yeniden bakılmalı.
11. Çevrimiçi kitap aramasında sonuç sıralaması (biliniyor).

## Canlıda kalan test verisi

QA Kulübü (kod C6FDC39C, "Test kulübü, silinecek") testin sonunda kurucu olarak **kapatıldı**. Üyelikleri, kitapları (1984, Hayvan Çiftliği), sohbeti, sayfa notları ve okuma odası oturumları onunla birlikte silindi (hepsi `on delete cascade`). Kalanlar:

- **Raflar:** Irmak Arı'nın rafında 1984 (s. 85) ve Hayvan Çiftliği (s. 130) okunuyor olarak; Irmak Test'in rafında 1984 ve Hayvan Çiftliği (s. 60 / s. 100). Kulübe katılınca / kitap başlayınca eklendiler. İstenirse raftan silinebilir.
- **Bildirim kutusu:** Arı'ya "Irmak Test katıldı" (ilk katılış ve yeniden katılış), Test'e kulüp notu bildirimleri yazılmış olabilir. Bağlantıları artık kapalı kulübe gidiyor.
- **Push:** Test hesabına sohbet ve okuma odası ("odada") bildirimleri gitmiş olabilir.
- **Şikâyet / engel:** yok (şikâyet sheet'i açıldı, gönderilmedi).
- Diğer kulüpler (Oda Denemesi, Canolar, Aşkım ve Ben) bu testte değiştirilmedi.
