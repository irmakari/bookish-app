# Profil: uçtan uca test senaryoları

Kapsam: alt menüdeki **Profil** sekmesi ve oradan gidilen her sayfa.
- Başlık: bildirimler, ayarlar, profil düzenle, takipçi / takip.
- **Özet:** okuma mumu, yıl hedefi → hedef sayfası, meydan okumalar (liste, başlat, kodla katıl, davetler, meydan okuma sayfası, arkadaş davet et), okuma takvimi, istatistikler, Wrapped.
- **Koleksiyon:** ayın tablosu → tablo / galeri, okuma panosu, pul koleksiyonu → pullar, puanların, envanter.
- **Listeler:** istek listesi → çark, listelerim → liste / yeni liste, son alıntılar → paylaşım kartı / alıntı ekle.
- **Ayarlar:** hesap (profil, avatar, rafımı kimler görebilir, engellediklerin), okuma (hedefler, takvim, istatistik, yılın özeti, tanıtım), görünüm (tema, ex libris, dil), bildirimler, veriler (Goodreads), çıkış ve hesap silme.

Kitap detayı, arkadaş profili, kişiler ve alıntı ekleme önceki turlarda test edildi ([akis-kesfet](akis-kesfet-uctan-uca.md), [ekle](ekle-uctan-uca.md), [rafim](rafim-uctan-uca.md)). Burada yalnızca profilden açılıyor mu diye bakıldı.

Ortam: iPhone 16 simülatörü (iOS 18.1), dev client + Metro, **canlı Supabase**, hesap "Irmak Arı". Yazan senaryolar gerçek hesaba yazar; geri alınmayanlar en altta.
- **Çıkış yap** ve **Hesabı sil** yalnızca onay penceresine kadar denendi, Vazgeç'e basıldı. Tekrar girmek şifre ister, hesabı silmek geri alınamaz.

Test tarihi: 2026-12-07.

İşaretler: `[x]` geçti · `[!]` hata bulundu · `[-]` atlandı (neden yanında) · `[ ]` henüz yok
Tür: **K** = kodsal test · **S** = simülatörde kullanıcı gözüyle
Hata numaraları (P1…) aşağıdaki **Bulgular** bölümüne bakar.

## 0. Kodsal kontroller
- [x] K0.1 TypeScript (`npm run typecheck`) hatasız
- [x] K0.2 Lint (`npm run lint`) hatasız
- [x] K0.3 Birim testler (`npm test`) yeşil: 44 test
- [x] K0.4 Profil ve alt sayfalardaki her `router.push` hedefinin route dosyası var
- [x] K0.5 Puan listesi yalnız bitirilen (ya da yarım bırakılan) kitapları sayıyor: `src/lib/rated.test.ts` (P1)
- [x] K0.6 Hedef hızı: kalan gün kalan kitaba yetmiyorsa "Acele yok" denmiyor: `src/lib/goalPace.test.ts` (P3)
- [x] K0.7 TR ve EN çevirilerinde anahtarlar eşit (`en: Strings` tipi zorluyor)

## 1. Profil başlığı (S)
- [x] S1.1 Alt menüden Profil açılıyor; avatar, ad, @kullanıcı adı, şehir (varsa), bio (varsa). Kullanıcı adı yokken tek "@" kalmıyor (P15)
- [x] S1.2 Kalem → Profili düzenle
- [x] S1.3 "N takipçi" → Kişiler / takipçiler; "N takip" → Kişiler / takip ettiklerin
- [x] S1.4 Zil → Bildirimler; okunmamış varsa kırmızı nokta, sayfadan dönünce nokta kalkıyor
- [!] S1.5 "⋯" → Ayarlar; ikonun etiketi sabit Türkçeydi (P15)
- [x] S1.6 Özet / Koleksiyon / Listeler sekmeleri geçiyor

## 2. Özet (S)
- [x] S2.1 Okuma mumu: başlık, alt satır ve haftanın 7 mumu (bugün koyu harf) seriyle tutarlı
- [!] S2.2 Yıl hedefi kartı: 24 günde 23 kitap kalmışken "Acele yok" diyordu (P3)
- [-] S2.3 Aylık hedef varsa kartta ikinci çubuk: bu hesapta aylık hedef yok, yalnız kod okundu
- [x] S2.4 Kart → Hedef sayfası; "Bitirdiğin kitaplar" bağlantısı
- [x] S2.5 Meydan okumalar kartı: davet rozeti, süren sayısı, Başlat, Kodla katıl
- [x] S2.6 Okuma takvimi kartı: ay adı, gün başlıkları, okunan günler kitabın renginde, bitiş günü çerçeveli → Takvim
- [x] S2.7 "Tüm istatistikler" → İstatistikler
- [x] S2.8 Aralık–Ocak: Wrapped kartı, kitap sırtları, "N kitap, N saat, bir yıl" → Wrapped

## 3. Hedef sayfası (S)
- [!] S3.1 "2026 hedefin · N / H kitap", çubuk, hız cümlesi: aynı "Acele yok" hatası (P3)
- [x] S3.2 12 aylık raf: bu ay vurgulu, biten kitaplar ayına dizili
- [x] S3.3 "Bitirdiklerin": aya göre gruplu, "4 Aralık günü bitirdin", sıra rozeti; satır → kitap
- [x] S3.4 "Hedefi değiştir" Ayarlar'ı açıyor (hedef satırı sayfanın ortasında; bkz. UX)

## 4. Meydan okumalar (S)
- [x] S4.1 Liste: Başlat, Kodla katıl; Davetler / Süren / Biten bölümleri; aşağı çekince yenileniyor
- [!] S4.2 Davet kartı: "Geç" daveti onaysız siliyordu (P7). Şimdi "Reddet" + onay; Vazgeç'e basıldı
- [x] S4.3 Başlat: 1/4 "Kiminle?" adımı açılıyor (gönderilmedi)
- [x] S4.4 Kodla katıl: kod kutusu; yanlış kodda "Bu kodla bir meydan okuma yok" mesajı
- [!] S4.5 Meydan okuma sayfası: ilerleme, sıralama, davet kodu kartı tamam; berabere olanlar 1 ve 2 sıradaydı (P14)
- [!] S4.6 Arkadaş davet et: seçici açılıyor; arkadaşı olmayanın "Davet kodunu paylaş" düğmesi yalnız geri dönüyordu (P6)
- [!] S4.7 Davetler sayfası: boş durum düğmesi profile dönüyordu, cümle yarımdı (P8)
- [x] S4.8 Sil (kurucu) / Ayrıl (üye) onayı, Vazgeç

## 5. Takvim (S)
- [x] S5.1 Ay ve yıl, önceki / sonraki ay okları, bugün çerçeveli
- [x] S5.2 Okunan günde kapak, bitiş gününde pul, birden çok kitapta "+N"
- [x] S5.3 Güne dokununca günün notu / sayfa ekle
- [x] S5.4 "Aralık ayında" dört kutu: kitap, sayfa, gün, en uzun seri

## 6. İstatistikler (S)
- [x] S6.1 Ay / Yıl / Tüm zamanlar sekmeleri ve dönem okları; ilk kayıttan geriye gitmiyor
- [x] S6.2 Dört kutu profil ve takvimle aynı sayıları veriyor (1 kitap, 295 sayfa, 6 gün)
- [!] S6.3 Zamanlayıcı kullanmayan okur "0 saat" görüyordu (P4). Bu hesapta 1 saat var; yeni hâl yalnız kodda
- [x] S6.4 Ayın takvimi, pul sayısı, grafikler; Yıl görünümünde Wrapped bağlantısı

## 7. Wrapped (S)
- [x] S7.1 Açılıyor, üstte ilerleme çizgileri, ✕ kapatıyor
- [x] S7.2 Sağa / sola dokununca ileri / geri, kendiliğinden ilerliyor
- [x] S7.3 Sayılar profil kartıyla aynı

## 8. Koleksiyon (S)
- [!] S8.1 Ayın tablosu kartı "6 / 31" birimsizdi (P13); şimdi "6 / 31 gün" → Tablo sayfası
- [x] S8.2 Tablo sayfası: "6 / 31 parça", renk anahtarı, tabloyu değiştir, paylaş; Galeri 12 ay
- [x] S8.3 Okuma panosu kartı: bu ay biten kitaplar → Pano sayfası
- [x] S8.4 Pul koleksiyonu: pullar, "Tümü" → Pullar sayfası (Tarihe / Puana / Sayfaya göre)
- [!] S8.5 Puanların kartı hâlâ okunan 1984'ü sayıyordu (P1) ve sayfa "Ay"da açılıyordu (P2)
- [x] S8.6 Envanterin → Envanter sayfası (6 kitap, 7 süs, 0 tablo; süsler, tablolar)

## 9. Listeler (S)
- [x] S9.1 İstek listesi kartı: kapaklar → kitap; sayı → İstek listesi sayfası (arama, kalp, çark)
- [x] S9.2 "Çarkı çevir" 2 seçenekte çıkıyor → Çark (Körlük / Kürk Mantolu Madonna); çevrilmedi
- [x] S9.3 Listelerim kartı → Listeler (boş durum, "Yeni liste")
- [x] S9.4 Son alıntılar: hiç yokken "Alıntı ekle" → alıntı ekle

## 10. Bildirimler (S)
- [x] S10.1 Yeni / Daha önce grupları, zaman, ikon; satır doğru sayfayı açıyor
- [!] S10.2 İlk yüklemede boş sayfa duruyordu (P9); şimdi dönen gösterge
- [!] S10.3 Aşağı çekince gelenler okundu sayılmıyordu (P9)
- [!] S10.4 Davet bildirimi İngilizce: "Irmak Test invited you to a challenge" (P10, açık)

## 11. Ayarlar (S)
- [x] S11.1 Hesap: Profili düzenle, Avatarı düzenle, Takip ettiklerin (sayı), Rafımı kimler görebilir (sheet, 3 seçenek), Engellediklerin
- [x] S11.2 Okuma: yıllık hedef ±, aylık hedef (yok / 1–100), Okuma takvimi, İstatistikler, Yılın özeti, Tanıtımı tekrar izle
- [x] S11.3 Görünüm: 5 tema, seçilen çerçeveli; Ex libris; Dil (Türkçe)
- [!] S11.4 Bildirimler: anahtarların VoiceOver adı yoktu, iki anahtar aynı adı taşıyordu (P5)
- [x] S11.5 Goodreads'ten içe aktar satırı var (dosya seçilmedi)
- [!] S11.6 Sürüm 1.0.0; gizlilik politikası / destek bağlantısı yok (açık, karar)
- [!] S11.7 Çıkış yap: metin bozuktu, basınca bekleme durumu yoktu (P11). Vazgeç'e basıldı
- [!] S11.8 Hesabı sil: metin kurduğun kulüp ve meydan okumaların herkes için kapandığını söylemiyordu (P12). Vazgeç'e basıldı

## 12. Profili düzenle (S)
- [x] S12.1 Alanlar dolu geliyor: ad, kullanıcı adı, bio (sayaç), şehir
- [x] S12.2 Değişiklik yokken Kaydet kapalı
- [x] S12.3 Bir şey değiştirip geri → "kaydedilmedi" onayı ("Çık", kaydedilmedi)
- [-] S12.4 Kaydet: canlı profile yazmamak için basılmadı

## 13. Ex libris ve Engellediklerin (S)
- [x] S13.1 Ex libris: canlı önizleme (1984 / Irmak Arı), stil ve "Etikette yazan" seçenekleri; değişiklik yokken Kaydet kapalı
- [x] S13.2 Engellediklerin: "Kimseyi engellemedin" boş durumu

## 14. Genel (S)
- [x] S14.1 Ekranda kırmızı hata yok
- [-] S14.2 Karanlık tema: tema değişimi canlı hesaba yazdığı için denenmedi

---

## Bulgular

| # | Nerede | Sorun | Düzeltme | Durum |
|---|---|---|---|---|
| P1 | Profil › Koleksiyon › Puanların, Puanlar sayfası | Okunmakta olan kitabın (1984) eski yıldızları sayılıyordu | `everyRating()` yalnız `read` ve `dnf` sayıyor (`src/lib/rated.ts`, birim testi) | Düzeltildi, simülatörde doğrulandı |
| P2 | Puanların kartı → Puanlar | Kart tüm zamanları gösteriyor, sayfa "Ay"da açılıyordu | Karttan `period=all` ile açılıyor | Düzeltildi, doğrulandı |
| P3 | Profil hedef kartı, Hedef sayfası | 24 günde 23 kitap kalmışken "Acele yok" | "Acele yok" yalnız kitap başına bir hafta varsa (`src/lib/goalPace.ts`, birim testi) | Düzeltildi, doğrulandı |
| P4 | İstatistikler | Zamanlayıcı kullanmayan okur "0 saat" görüyordu | Saat hiç yoksa "–" ve "okurken süre tutunca dolar" | Düzeltildi, yalnız kodda (bu hesapta saat var) |
| P5 | Ayarlar › Bildirimler | Anahtarların erişilebilirlik adı yoktu; iki anahtar "Meydan okumalar" | `Switch` etiket + ipucu; arkadaş grubundaki "Meydan okuma davetleri" | Düzeltildi, kodda (VoiceOver açılmadı) |
| P6 | Arkadaş davet et | Arkadaşı olmayanın "Davet kodunu paylaş" düğmesi yalnız geri dönüyordu | Paylaşım sayfası açılıyor (`shareInvite`, meydan okuma sayfasıyla ortak) | Düzeltildi, kodda (bu hesabın arkadaşı var) |
| P7 | Davet kartı, davet önizlemesi | "Geç" daveti sorusuz ve geri dönüşsüz siliyordu | "Reddet" + onay penceresi | Düzeltildi, doğrulandı |
| P8 | Davetler sayfası boş durumu | Düğme profile dönüyordu; "Katıldıkların meydan okumalarında." yarım cümle | Meydan okumalar sayfasına gidiyor; cümle tamamlandı | Düzeltildi |
| P9 | Bildirimler | İlk yüklemede boş ekran; aşağı çekince gelenler okunmamış kalıyordu | Dönen gösterge; yenileme de okundu işaretliyor | Düzeltildi |
| P10 | Bildirimler | Davet metni İngilizce ve eski ("Open your profile to join") | Sunucu yazdığı anda yazdığı dilde saklıyor | **Açık**: karar gerek |
| P11 | Ayarlar › Çıkış yap | "Bu cihazdan hesabından çıkış yapılır." bozuk; basınca bekleme yok | Yeni metin; "Çıkış yapılıyor…" ve çift dokunma koruması | Düzeltildi, metin doğrulandı |
| P12 | Ayarlar › Hesabı sil | Kurulan kulüp ve meydan okumaların herkes için silindiği söylenmiyordu | Metne listeler, kulüpler, meydan okumalar eklendi (FK `on delete cascade` kontrol edildi) | Düzeltildi, doğrulandı |
| P13 | Ayın tablosu kartı | "6 / 31" birimsiz | "6 / 31 gün" | Düzeltildi, doğrulandı |
| P14 | Meydan okuma sıralaması | Eşit sayıdakiler 1. ve 2. | Eşitler aynı sırayı paylaşıyor | Düzeltildi |
| P15 | Profil başlığı | "⋯" etiketi sabit "Ayarlar"; kullanıcı adı yokken tek "@" | Çeviriden; "@" yalnız ad varsa | Düzeltildi |
| P16 | Engellediklerin | "X engeli kalksın mı?" dilbilgisi | "X için engel kalksın mı?" | Düzeltildi |

## UX taraması (Profil ve çevresi)

Karar ya da sunucu işi gerekenler:
- **Gizlilik politikası, kullanım koşulları, destek** bağlantısı Ayarlar'da yok. App Store için gerekli; adresler sizde.
- **E-posta / şifre değiştirme** Ayarlar'da yok.
- **Anlık bildirim izni** satırı yok: `registerForPush` hiç çağrılmıyor, "Arkadaşlarından" grubu yalnız push hazırken görünüyor. Okuma odası yerel derlemesini bekliyor.
- **Bildirim dili** (P10): metin sunucuda yazılırken alıcının o anki diline göre sabitleniyor. Ya istemci `kind` + parametrelerden kendi dilinde çizer, ya da sunucu dili değişince eski satırlar eski dilde kalır.
- **Herkese açık listeler engeli tanımıyor**: `lists` / `list_items` için `blocked_between` kısıtı yok. Göç taslağı `docs/taslak` altında yazılıp yerel testle denenmeli.

İstemcide küçük işler (bu turda yapılmadı):
- Profil güncellemesi iyimser yazılıyor, sunucu reddederse geri alınmıyor (`profileStore.ts`).
- Ex libris "Kaydedildi" mesajı sunucu yanıtından önce çıkıyor; sayfadan çıkışta kaydedilmedi uyarısı yok.
- Hatırlatma anahtarları izin verilmeden açık görünüyor; "Meydan okumalar" hatırlatması varsayılan açık.
- Hedef stepper'ı her dokunuşta bir istek gönderiyor.
- "Hedefi değiştir" Ayarlar'ın en üstüne açıyor; hedef satırı sayfanın ortasında.
- Galeri ve pano ilk kayıttan önceki aylara gidiyor (Ocak–Kasım 0/31 boş tablolar).
- Bildirimlerde hata durumu yok: istek düşerse "Bildirim yok" görünüyor.
- Son alıntılar en fazla 3 tane; "Tümünü gör" yok.
- Bir meydan okuma bittikten sonra seçili kitaplar hâlâ değiştirilebiliyor; davet geri çekilemiyor, meydan okuma düzenlenemiyor.
- Ocak ayında, geçen yıl hiç kitap bitirmemiş okura geçen yılın Wrapped kartı çıkıyor.

## Canlıda kalan test verisi

Yok. Bu turda canlıya yazan bir şey kaydedilmedi:
- Profili düzenle: bio değiştirildi, "Çık" ile kaydedilmeden çıkıldı.
- Davet "Reddet", Çıkış yap, Hesabı sil: onay penceresinde Vazgeç.
- Kodla katıl: olmayan bir kod (ABCD1234) yalnız sorgulandı.
