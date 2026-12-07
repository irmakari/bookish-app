# Akış ve Keşfet: uçtan uca test senaryoları

Kapsam: alt menüdeki **Akış** sekmesi, içindeki **Akış** ve **Keşfet** yüzleri ve oradan gidilen her sayfa (gönderi detayı ve yorumlar, yeni gönderi, kişiler / arkadaş bul, arkadaş profili, kitap detayı, şikayet ve engelleme sheet'leri).
Ortam: iPhone 16 simülatörü (iOS 18.1), dev client + Metro, **canlı Supabase** (yazan senaryolar gerçek hesaba yazar; geri alınmayanlar en altta).
Test tarihi: 2026-12-07.

İşaretler: `[x]` geçti · `[!]` hata bulundu · `[-]` atlandı (neden yanında) · `[ ]` henüz yok
Tür: **K** = kodsal test · **S** = simülatörde kullanıcı gözüyle
Hata numaraları (A1…) aşağıdaki **Bulgular** bölümüne bakar.

## 0. Kodsal kontroller
- [x] K0.1 TypeScript (`npm run typecheck`) hatasız
- [x] K0.2 Lint (`npm run lint`) hatasız
- [x] K0.3 Veritabanı testleri (`supabase/tests/run.sh`) yeşil: gönderi, beğeni, yorum, gizleme, takip, post-it, engelleme kuralları — *182 kontrol geçti, 0 FAIL; yeni `feed.test.sql` 26 kontrol*
- [x] K0.4 Akış'taki her `router.push` / `navigate` hedefinin route dosyası var (`/people`, `/compose`, `/post/[id]`, `/friend/[id]`, `/book/[id]`, `/profile`, `/feed`)
- [x] K0.5 Akış filtresi (`matches`): Tümü her şeyi, Takip yalnızca takip edilenleri, Benim yalnızca kendi gönderilerini veriyor — *kod okuma + S1.5*
- [!] K0.6 Keşfet araması (`search`): boş / yalnız boşluk sonuç vermiyor; Türkçe büyük-küçük harf ("ince" → İnce Memed, "İNCE", "ı"); yazar adıyla bulunuyor — *A1 — düzeltildi, birim test 14/14*
- [x] K0.7 "Senin için" (`forYou`): raftaki kitap önerilmiyor; her öneri bir neden taşıyor
- [x] K0.8 Yeni gönderi doğrulaması: kitap yok → "kitap seç"; boş alıntı / boş düşünce / puansız inceleme engelleniyor; sayfa > kitabın sayfası hata veriyor — *kod okuma + S4.4 / S4.5*
- [x] K0.9 TR ve EN çevirilerinde anahtarlar eşit — *`en: Strings` tipi zorluyor*

## 1. Akış sekmesi (S)
- [x] S1.1 Alt menüden Akış açılıyor, sekme seçili; başlıkta "Akış / Keşfet" ve sağda "Arkadaş bul" ile "Yeni gönderi" ikonları
- [!] S1.2 İlk yüklemede boş durum yanıp sönmüyor (yükleniyor ya da önbellekteki gönderiler) — *A9 — kodda düzeltildi; ilk açılış anı simülatörde yakalanamadı*
- [-] S1.3 Aşağı çekince yenileniyor — *denenmedi*
- [x] S1.4 Kaydırınca başlık sabit kalıyor, altına ince çizgi geliyor; son gönderi alt menünün üstünde kalıyor
- [!] S1.5 Filtreler: Tümü / Takip / Benim doğru gönderileri gösteriyor — *A6 — düzeltildi, doğrulandı*
- [-] S1.6 Boş durumlar: Benim boşsa "Yeni gönderi", kimseyi takip etmiyorsa "Okur bul" düğmesi ve doğru sayfayı açıyor — *hesapta gönderi ve takip var; boş durum için canlı veriyi silmek gerekirdi*
- [-] S1.7 "Kitabında" bölümü (arkadaşların sayfa notları) yalnızca Tümü'nde ve okunan kitapta not varsa çıkıyor; kitaba dokununca kitap detayı — *arkadaşların okunan kitapta sayfa notu yok*
- [-] S1.8 10+ gönderide "Daha eski" düğmesi; bitince "Daha eski gönderi yok" — *10+ gönderi yok*

## 2. Gönderi kartı (S)
- [!] S2.1 Türler doğru çiziliyor: bitirdi / inceleme (yıldız), alıntı (kitap renginde kart), gelişme (ilerleme çubuğu), başladı, post-it — *A2 — düzeltildi, doğrulandı*
- [x] S2.2 Avatar ve isim → arkadaş profili; kendi gönderimde → Profil sekmesi
- [-] S2.3 Kartın boş yerine dokununca gönderi detayı açılıyor — *denenmedi*
- [-] S2.4 Kitaba (kapak / alıntı kartı) dokununca kitap detayı açılıyor — *denenmedi*
- [x] S2.5 Beğen / geri al: kalp ve sayı değişiyor, yenileyince korunuyor
- [x] S2.6 Yorum ikonu gönderi detayını açıyor; sayı yorum listesiyle aynı
- [-] S2.7 "Rafa ekle": toast, düğme "Rafında" oluyor, kitap Okuyacağım'a giriyor; "Rafında"ya dokununca kitap detayı — *canlı rafa kitap eklememek için atlandı*
- [!] S2.8 Okurun henüz gelmediği sayfadan alıntı / gelişme mühürlü; dokununca açılıyor — *A3 — düzeltildi, doğrulandı*
- [!] S2.9 Başkasının gönderisinde "…": Rafını gez, Gizle (toast, gönderi kayboluyor), Şikayet et (şikayet sheet'i açılıyor), Engelle (onay; Vazgeç) — *A4 doğrulandı; A5 yalnız kodda (gerçek kişinin gönderisi gizlenmedi)*
- [x] S2.10 Kendi gönderimde "…": Sil → onay; Vazgeç gönderiyi bırakıyor
- [-] S2.11 Post-it kartında "…": Şikayet et, Engelle — *akışta başkasının post-it'i yoktu*

## 3. Gönderi detayı ve yorumlar (S)
- [x] S3.1 Detay açılıyor: büyük kart, yorum sayısı başlığı, yorumlar
- [x] S3.2 Boş kutuda gönder kapalı; yorum yazılıp gönderiliyor, listenin sonuna geliyor, sayı artıyor, Akış'taki sayı da artıyor
- [x] S3.3 Kendi yorumunu "Sil" ile silme (onaylı)
- [-] S3.4 Başkasının yorumunu basılı tutunca şikayet / engelle menüsü — *başkasının yorumu gerçek kişiye ait; şikayet/engel denenmedi*
- [x] S3.5 Geri düğmesi ve kenar kaydırması Akış'a döndürüyor (kaydırma yeri korunuyor)
- [x] S3.6 Olmayan gönderi id'si → "bulunamadı" + Akış'a dön
- [x] S3.7 Detaydan kendi gönderisini silince sayfa kapanıyor, Akış'ta da yok

## 4. Yeni gönderi (S)
- [x] S4.1 "+" ikonu yeni gönderi ekranını açıyor
- [x] S4.2 Tür çipleri (Alıntı / İnceleme / Gelişme) alanları değiştiriyor
- [!] S4.3 Kitap seçici: raftaki kitaplar, arama, eşleşme yokken mesaj — *A1 — kitap seçici araması da düzeltildi*
- [x] S4.4 Eksik bilgide Paylaş kapalı ve altında neden yazıyor
- [x] S4.5 Sayfa kitabın sayfa sayısından büyükse hata
- [x] S4.6 Önizleme yazdıkça güncelleniyor
- [x] S4.7 Yazı varken geri → "çıkılsın mı" onayı; Vazgeç ekranda bırakıyor
- [!] S4.8 Paylaş → toast, Akış'a dönülüyor, gönderi en üstte — *A7 — Paylaş önizlemenin üstüne alındı, doğrulandı*
- [-] S4.9 Gelişme paylaşınca kitabın ayracı o sayfaya geliyor — *canlıya gelişme gönderisi atılmadı*
- [-] S4.10 İnceleme puanı kitaba da yazılıyor — *canlıya inceleme gönderisi atılmadı*

## 5. Kişiler / arkadaş bul (S)
- [x] S5.1 Kişi ikonu açıyor; sekmeler sayılarla (Takip edilen N / Takipçi N / Bul)
- [x] S5.2 Takip edilen ve takipçi listeleri, "seni takip ediyor" ve "şu an okuyor" alt yazısı
- [x] S5.3 Bul: yeni gelenler listesi, isim / @kullanıcı ile arama, eşleşme yokken mesaj
- [x] S5.4 Takip et / bırak: düğme, toast ve sekme sayısı değişiyor
- [x] S5.5 Satıra dokununca arkadaş profili
- [!] S5.6 Engellenen kişi Bul'da çıkmıyor — *A10 — kodda düzeltildi; engelli kimse olmadığı için simülatörde denenmedi*

## 6. Arkadaş profili (S)
- [x] S6.1 Profil açılıyor: avatar, isim, @kullanıcı, kitap / takipçi sayısı, takip düğmesi
- [x] S6.2 "Şu an okuyor" kitabına dokununca kitap detayı
- [x] S6.3 Raf görünürlüğüne göre raf ya da kilit kartı
- [-] S6.4 Okuma listeleri görünüyor ve açılıyor — *okuma listesi olan arkadaş yok*
- [x] S6.5 "…" menüsü: şikayet et / engelle (Vazgeç)
- [!] S6.6 Takip et / bırak takipçi sayısını değiştiriyor — *A8 — düzeltildi; Irmak Test'te 1 → 0 → 1 doğrulandı*
- [x] S6.7 Olmayan id → "bulunamadı"

## 7. Keşfet (S)
- [x] S7.1 Keşfet'e geçince filtreler gizleniyor, arama kutusu ve bölümler geliyor
- [!] S7.2 Arama: sonuç sayısı, Türkçe harfle arama, yazarla arama, sonuç yokken yönlendirme, kutuyu temizleme — *A1 ve A11 — "calikusu" Çalıkuşu'nu buluyor; "Tüm kitaplarda ara" Kitap ara'yı sorguyla açıyor*
- [x] S7.3 Sonuca dokununca kitap detayı; oradan rafa eklenebiliyor
- [-] S7.4 "Senin için" rayı: neden önerildiği görünüyor; rafa eklenen kitap raydan düşüyor — *bu hesap için öneri çıkmıyor; nedenin görünmesi kodda (A12)*
- [x] S7.5 "Arkadaşların şu an okuyor" rayı: kitap ve okuyanlar; dokununca kitap detayı
- [x] S7.6 "Türk edebiyatının klasikleri" rafı: kitaba dokununca kitap detayı
- [x] S7.7 Kitap detayından geri gelince Keşfet'te ve aramada kalıyor — *Kitap ara'dan dönünce arama da korunuyor*
- [-] S7.8 Keşfet'teyken aşağı çekme ve klavyenin kapanması — *denenmedi*

## 8. Genel (S)
- [x] S8.1 Sekmeler arasında gidip gelince Akış / Keşfet seçimi ve filtre korunuyor
- [-] S8.2 Değişiklikler (beğeni, yorum, takip, gizleme) uygulama yeniden açılınca korunuyor — *uygulama kapatılıp açılmadı*
- [-] S8.3 Ekranda kırmızı hata yok; cihaz logunda JS hatası yok — *test boyunca kırmızı ekran görülmedi; cihaz logu taranmadı*

---

## Bulgular

Hepsi düzeltildi. "Doğrulandı" simülatörde gözle görüldü demek; "kodda" düzeltme yapıldı ama simülatörde tekrar denenmedi demek.

| # | Nerede | Sorun | Düzeltme | Durum |
|---|---|---|---|---|
| A1 | Keşfet araması, yeni gönderi kitap seçici | Türkçe harfsiz yazınca bulmuyordu ("calikusu" → Çalıkuşu yok, "ince" / "İNCE" farkı) | Ortak `fold` (`src/lib/turkish.ts`); Keşfet, kitap seçici ve istek listesi aynı katlamayı kullanıyor | Doğrulandı + birim test |
| A2 | Gönderi kartı (kendi gönderin) | "Sen … bir alıntı paylaştı" gibi 3. şahıs | `post.mine` metinleri: "bir alıntı paylaştın", "okuduğun kitaptan yazdın", "rafına N kitap ekledin" (TR + EN) | Doğrulandı |
| A3 | Mühürlü alıntı / gelişme | Akışta açılan mühür detay sayfasında yine kapalıydı | Açılan mühürler oturum boyunca hatırlanıyor | Doğrulandı |
| A4 | "…" menüsü | "Fahri eren aksu rafını ziyaret et" (iyelik eki yok) | `genitive` ile "Fahri eren aksu'nun rafını ziyaret et" | Doğrulandı |
| A5 | Gönderi detayı → Gizle | Gizleyince "gönderi yok" ekranında kalıyordu | Gizleyince detay kapanıyor | Kodda |
| A6 | Akış filtreleri | Filtre değişince kaydırma yeri kalıyordu, yeni liste ortadan açılıyordu | Filtre ve Akış/Keşfet değişiminde en üste kaydırılıyor | Doğrulandı |
| A7 | Yeni gönderi | Paylaş düğmesi büyük önizlemenin altındaydı, kaydırmadan görünmüyordu | Paylaş ve eksik bilgi yazısı önizlemenin üstünde | Doğrulandı |
| A8 | Arkadaş profili | Takip et / bırak sonrası takipçi sayısı 1 → 1 → 2 → 0 gibi atlıyordu (sayım yazmayla yarışıyordu) | Sayım senin dışındaki takipçileri sayıyor (`otherFollowers`), sen takip durumundan ekleniyorsun | Doğrulandı (1 → 0 → 1) |
| A9 | Akış ilk açılış | Gönderiler gelmeden "henüz gönderi yok" boş durumu yanıp sönebiliyordu | Yükleme bitene kadar gösterge | Kodda |
| A10 | Kişiler → Bul | Engellenen kişi aramada çıkabiliyordu | `searchPeople` engellenenleri eliyor | Kodda |
| A11 | Keşfet araması | Sonuç yokken "Sonuç yok" çıkmaz sokaktı; Keşfet yalnız seçili kitaplarda arıyor | Açıklama + "Tüm kitaplarda ara" düğmesi, Kitap ara'yı sorguyla açıyor | Doğrulandı |
| A12 | Keşfet "Senin için" | Öneri nedeni hesaplanıyor ama gösterilmiyordu | Kartta nedeni gösteriliyor | Kodda (bu hesapta öneri yok) |
| A13 | Küçükler | Alıntıda "s. 0" görünebiliyordu; rafa ekleme toast'ı belirsizdi | Sayfa 0 ise gösterilmiyor; toast "… okuyacaklarına eklendi" | Kodda |

## UX taraması (Akış, Keşfet ve çevresi)

Düzeltilmeyen, karar gerektiren eksikler. Öncelik sırasıyla:

1. **Kendi gönderini düzenleme yok.** Yazım hatası için silip yeniden yazmak gerekiyor; yorumlar ve beğeniler gidiyor.
2. **Gönderi sahibi başkasının yorumunu silemiyor.** Yalnız şikayet edebiliyor. Kendi gönderinin altını temizleyememek kötü yorumda can sıkar (RLS'te de izin yok).
3. **Arkadaş profilinde gönderiler yok.** Raf, okuduğu ve listeler var; ama akışta gördüğün birinin paylaşımlarını profilinde toplu göremiyorsun.
4. **Takibi bırakmada onay yok.** Tek dokunuşla bırakılıyor; raf "arkadaşlara açık" ise hemen kilitleniyor (kısa bir kilit yanıp sönmesi de var).
5. **"Yeni katılanlar" zaten takip ettiklerini de listeliyor.** Bul sekmesi keşif için; takip edilenler elenebilir ya da sona atılabilir.
6. **Keşfet sonuçlarında rafındaki kitap işaretlenmiyor.** Aynı kitaba tekrar girip "zaten rafta" görmek gerekiyor.
7. **"Tüm kitaplarda ara" dış kaynaktan alakasız sonuç da getiriyor** ("calikusu" → 14 sonuç, çoğu ilgisiz akademik kitap). Kitap ara'nın sıralaması/filtresi ayrı bir iş.
8. **Kart başlığına dokununca detay açılmıyor.** Yalnız kartın gövdesi ve yorum ikonu açıyor; avatar/isim profile gidiyor. Beklenen davranış belirsiz.
9. **"Arkadaşların şu an okuyor" rayında avatar yerine baş harf** ve "Fahri eren aksu ve 1 arkadaşın" yüklemsiz kalıyor ("… okuyor" eksik).
10. **İncelemede Paylaş hemen açık.** Kitabın puanı hazır geldiği için yazı yazmadan tek dokunuşla inceleme paylaşılabiliyor. İnceleme yazısı isteğe bağlı olduğu için bilinçli olabilir.
11. **"Daha eski" bittiğinde bayrak sıfırlanmıyor** (`older.done`): yenileyince yeni gönderi gelse de "Daha eski gönderi yok" kalabilir.
12. "themartinipolice'nin" gibi kullanıcı adlarında ek yazıma göre doğru; sorun değil.

## Canlıda kalan test verisi

Testler canlı Supabase'e yazdı. Geri alınanlar ve kalanlar:

- QA alıntı gönderisi: oluşturuldu, sonra silindi (S3.7). **Kalan yok.**
- Önceki oturumdan "Test incelemesi (silinecek)" gönderisi ve bir test yorumu: silindi. **Kalan yok.**
- Fahri eren aksu'nun gönderisine beğeni: verildi, geri alındı. Beğeni bildirimi gitmiş olabilir.
- Irmak Test (@irmaktest): birkaç kez takipten çıkılıp yeniden takip edildi; **sonunda takipte**. @irmaktest'e birden fazla "seni takip etti" bildirimi gitmiş olabilir (kendi test hesabın).
- Yeni gönderi ekranı birkaç kez açılıp paylaşmadan kapatıldı: yazı yok.
