# Ekle: uçtan uca test senaryoları

Kapsam: alt menünün ortasındaki **Ekle (+)** sekmesi ve oradan gidilen her sayfa: Kitap ara, Barkod tara (ISBN'i elle yaz dahil), Kapağın fotoğrafını çek, Galeriden kapak seç ve kırpma, Elle ekle, Alıntı ekle (kitap seçimi → günlük), Gönderi paylaş (→ yeni gönderi), ve hepsinin bittiği yer olan kitap sayfası.
Ortam: iPhone 16 simülatörü (iOS 18.1), dev client + Metro, **canlı Supabase** (yazan senaryolar gerçek hesaba yazar; geri alınmayanlar en altta).
Test tarihi: 2026-12-07.

İşaretler: `[x]` geçti · `[!]` hata bulundu · `[-]` atlandı (neden yanında) · `[ ]` henüz yok
Tür: **K** = kodsal test · **S** = simülatörde kullanıcı gözüyle
Hata numaraları (E1…) aşağıdaki **Bulgular** bölümüne bakar.

## 0. Kodsal kontroller
- [x] K0.1 TypeScript (`npm run typecheck`) hatasız
- [x] K0.2 Lint (`npm run lint`) hatasız
- [x] K0.3 Ekle'deki her `router.push` / `replace` hedefinin route dosyası var (`/add/search`, `/add/scan`, `/add/manual`, `/add/crop`, `/add/quote`, `/compose`, `/book/[id]`, `/journal/[id]`)
- [x] K0.4 ISBN doğrulaması (`validIsbn`): geçerli 978 / 979, son hane yanlış, 12 / 14 hane, harf, 977 ile başlayan → `src/lib/bookMatch.test.ts`, `npm test`
- [x] K0.5 Arama sıralaması (`rankByQuery`): tam başlık önce, Türkçe harfsiz yazım ("kurk mantolu"), yazarla arama, hiçbir kelime tutmazsa sıra korunuyor → `npm test`
- [x] K0.6 Aynı kitap eşleştirmesi (`sameBook`): farklı baskı / büyük-küçük harf / Türkçe harf / "Yazar, Çevirmen" biçimi aynı kitap sayılıyor; farklı yazar sayılmıyor → `npm test`
- [x] K0.7 Elle ekle doğrulaması: ad / yazar / sayfa zorunlu; sayfa 1–5000; yıl 1000–gelecek yıl; yıl boşsa sorun yok → `bookProblems` (`src/lib/bookForm.ts`), `npm test`
- [x] K0.8 TR ve EN çevirilerinde anahtarlar eşit (`en: Strings` tipi zorluyor) → tsc geçti

## 1. Ekle sekmesi (S)
- [x] S1.1 Alt menüdeki yuvarlak + Ekle sekmesini açıyor; düğme seçili görünüyor
- [x] S1.2 Başlık "Rafına ekle / Yeni kitap"; 5 kitap yolu (Ara, Barkod tara, Kapağın fotoğrafını çek, Galeriden kapak seç, Elle ekle) ve "Ya da" altında Alıntı ekle, Gönderi paylaş
- [x] S1.3 Her satırın alt yazısı ne yaptığını anlatıyor; metinler kesilmiyor
- [x] S1.4 Bir yoldan geri gelince Ekle sekmesine dönülüyor (başka sekmeye değil)
- [-] S1.5 Ekle'den açılan bir sayfadayken başka sekmeye geçip + ile dönünce mantıklı yerde açılıyor (alt sayfalarda sekme çubuğu gizli, bu durum oluşmuyor)

## 2. Kitap ara (S)
- [x] S2.1 Açılınca klavye açık, imleç arama kutusunda; "Popüler" başlığı ve raftaki kitaplar hariç öneriler
- [x] S2.2 Kitap adıyla arama: önce yerel katalog, sonra çevrimiçi sonuçlar; başlıkta "N sonuç"; aranırken gösterge
- [x] S2.3 Yazar adıyla arama (E7 düzeltildi: "matt haig" aramasında Türkçe baskılar en üstte)
- [x] S2.4 Türkçe harfsiz arama ("kurk mantolu") Kürk Mantolu Madonna'yı buluyor
- [x] S2.5 Aynı kitabın katalog ve çevrimiçi kopyası iki kez listelenmiyor
- [!] S2.6 Raftaki kitap "✓ Rafında" ile görünüyor, + yok (E1, E2 → düzeltildi, yeniden denendi: geçti)
- [x] S2.7 Satıra dokununca kitap sayfası açılıyor; geri gelince arama ve sonuçlar duruyor
- [x] S2.8 + → durum seçimi (Okuyorum / Okuyacağım / Okudum / Yarım bıraktım); seçince toast, kitap sayfası açılıyor; geri gelince Ekle'ye dönülüyor (ara sayfaya değil)
- [x] S2.9 + → Okudum → "Ne zaman bitirdin?" soruluyor
- [x] S2.10 + → durum sheet'ini kapatınca hiçbir şey eklenmiyor
- [x] S2.11 Hiç sonuç yoksa "Sonuç yok" ve "Aradığını bulamadın mı? → Elle ekle"; Elle ekle formu yazılan adla açılıyor
- [x] S2.12 Kutuyu temizleyince Popüler geri geliyor
- [x] S2.13 Tek harfte istek atılmıyor, saçma "bulunamadı" kutusu çıkmıyor (tek harf sadece yerel katalogda arıyor; "bulunamadı" kutusu artık 2 harften sonra)
- [x] S2.14 İnternet yokken uyarı çıkıyor ve elle ekleme öneriliyor (kod okuma) (kod okuma: hata mesajı + Elle ekle kutusu)
- [x] S2.15 Kaydırınca klavye kapanıyor / sonuçlara ulaşılabiliyor (kod okuma: `keyboardDismissMode` interactive)

## 3. Barkod tara (S)
- [x] S3.1 Açılınca kamera izni isteniyor; tam ekran karanlık sayfa, çerçeve, tarama çizgisi, kapat (X)
- [-] S3.2 İzin yoksa "Kamera izni ver" düğmesi ve açıklama; izin bir daha sorulamıyorsa Ayarlar'a yönlendiren toast (simülatörde izin akışı denenemedi; kod okundu)
- [x] S3.3 X ile çıkınca Ekle'ye dönülüyor
- [x] S3.4 "ISBN'i elle yaz" sheet'i: sayı klavyesi, 0/13 sayacı, harf girilmiyor, 13'te kesiliyor
- [!] S3.5 Son hanesi yanlış 13 hane → kırmızı uyarı "Son hane tutmuyor" (E9: Bul düğmesi yine de açıktı → düzeltildi, yeniden denendi: geçti)
- [x] S3.6 Geçerli ISBN → "Kitap aranıyor…" → "Bulundu" sheet'i: kapak, ad, yazar, sayfa, yayınevi, ISBN
- [!] S3.7 Bulundu → Rafa ekle: toast, kitap sayfası "Okuyacağım" ile açılıyor; geri → Ekle (E10: sheet bir kitap, raf başka kitap → düzeltildi, yeniden denendi: geçti)
- [!] S3.8 Raftaki kitabın ISBN'i → "Zaten rafında · Kitabı aç" (E2 → düzeltildi: farklı baskı da "Zaten rafında")
- [x] S3.9 "Başka bir kitap tara" kamerayı geri açıyor
- [!] S3.10 Bulunamayan (geçerli ama kayıtsız) ISBN → toast ve Elle ekle formu (ISBN forma taşınmıyordu → düzeltildi; kodla doğrulandı, gerçek kayıtsız ISBN bulunamadı)
- [!] S3.11 Eski kitaplardaki 10 haneli ISBN (son hane X olabilir) yazılabiliyor (desteklenmiyordu → eklendi; 0306406152 → 9780306406157 bulundu)
- [x] S3.12 Simülatörde kamera yok: sayfa çökmeden çalışıyor

## 4. Kapağın fotoğrafını çek / Galeriden kapak seç ve kırpma (S)
- [x] S4.1 Kapağın fotoğrafını çek (simülatörde kamera yok) → anlaşılır toast, çökme yok (simülatörün sahte kamerasında deklanşör çalışmıyor; Vazgeç → Ekle)
- [x] S4.2 Galeriden kapak seç → sistem fotoğraf seçicisi; vazgeçince Ekle'de kalınıyor
- [x] S4.3 Fotoğraf seçince kırpma sayfası: başlık, fotoğraf, kitabın üstüne oturan çerçeve, sırt rengi örneği
- [x] S4.4 Çerçeve sürüklenip köşelerden büyütülüp küçültülebiliyor; fotoğraf dışına taşmıyor; sırt rengi güncelleniyor
- [x] S4.5 Vazgeç → Ekle'ye dönülüyor, form açılmıyor
- [x] S4.6 Kullan → Elle ekle formu kapak ve kapaktan alınmış sırt rengiyle açılıyor
- [x] S4.7 Formda kapağa dokununca yeniden seçilebiliyor
- [!] S4.8 Kapaklı formda katalogdaki bir kitabın adı yazılınca "Bu kitap katalogda var"; "Katalogdakini ekle" çekilen kapağı da koruyor (E6: çekilen kapak kayboluyordu → düzeltildi, kodla doğrulandı; uyarı kutusu ad alanını aşağı itiyordu → altına taşındı)

## 5. Elle ekle (S)
- [x] S5.1 Açılış: önizleme (kapak + sırt), alanlar, Boy, Sırt rengi, Rafta nereye, Rafa ekle
- [x] S5.2 Boş formda Rafa ekle → alan altı hatalar ve "Eksik bilgileri tamamla"; hiçbir şey eklenmiyor
- [x] S5.3 Sayfa alanına harf girilmiyor; 0 ve 5001 hata veriyor
- [x] S5.4 Yıl alanı: 999 / gelecek yıl+2 hata; boş bırakılabiliyor
- [x] S5.5 Yazdıkça önizleme güncelleniyor (ad, yazar, boy, sırt rengi, sayfa → kalınlık)
- [!] S5.6 Katalogdaki bir kitabın adı yazılınca uyarı; Türkçe harfsiz yazınca da yakalıyor (E3 → düzeltildi, "kurk mantolu madonna" yakalanıyor)
- [!] S5.7 Rafta olan bir kitabın adı yazılınca "Rafında · Kitabı aç"; aynı kitap iki kez eklenmiyor (E4 → düzeltildi, "Bu kitap zaten rafında" kutusu)
- [x] S5.8 Rafta nereye: Okudum seçilince "Bitirdiğin gün" satırı; gün seçiliyor / "Hatırlamıyorum"
- [x] S5.9 Geçerli formla Rafa ekle: toast, kitap sayfası doğru bilgilerle açılıyor; geri → Ekle
- [x] S5.10 Yazı varken geri / kenar kaydırma → "Kitap eklenmedi" onayı; Vazgeç formda bırakıyor; Çık çıkarıyor (onay başlığı soru oldu: "Kitabı eklemeden çıkılsın mı?")
- [x] S5.11 Boş formdan geri → soru sormadan çıkıyor
- [x] S5.12 Klavye alttaki alanları ve Rafa ekle düğmesini kapatmıyor
- [x] S5.13 Eklenen kitap Rafım'da ve seçilen durumda görünüyor; uygulama yeniden açılınca duruyor

## 6. Alıntı ekle (S)
- [x] S6.1 "Hangi kitaptan?" listesi: önce okunanlar, sonra yarım bırakılan, okunan, okunacak (satırlara durum eklendi: "Yazar · Okuyorum")
- [x] S6.2 Kitaba dokununca o kitabın günlüğü alıntı formu açık geliyor
- [x] S6.3 Alıntı yazıp kaydedince günlükte görünüyor; geri → Ekle
- [x] S6.4 Alıntı formundan vazgeçince günlükte kalınıyor, alıntı eklenmiyor
- [x] S6.5 Raf boşsa "Rafında henüz kitap yok" ve kitap ekleme düğmesi (kod okuma) (kod okuma)
- [!] S6.6 Çok kitaplı rafta aradığın kitabı bulmak kolay (arama yoktu → 8 kitaptan fazlaysa arama kutusu eklendi)

## 7. Gönderi paylaş (S)
- [x] S7.1 Yeni gönderi ekranı açılıyor (detayı Akış testinde: S4.1–S4.10)
- [x] S7.2 Geri → Ekle

## 8. Genel (S)
- [x] S8.1 Ekranda kırmızı hata yok; Metro logunda JS hatası yok (Metro logundaki compose.tsx / openedSeals hataları bu testten önceye ait)
- [-] S8.2 Koyu modda Ekle, arama, barkod, elle ekle okunaklı (koyu tema uygulama içi hesap ayarı; hesabı değiştirmemek için atlandı)
- [x] S8.3 Büyük yazı boyutunda satırlar taşmıyor (erişilebilirlik büyük yazıda denendi, sonra eski boyuta alındı)

---

## Bulgular

| # | Nerede | Sorun | Düzeltme | Durum |
|---|---|---|---|---|
| E1 | Kitap ara | Okurun kendi rafındaki kitaplar (elle eklenenler dahil) aramada çıkmıyordu | Raf önce aranıyor (`matchesQuery`), sonra katalog, sonra çevrimiçi | Düzeltildi, simülatörde geçti |
| E2 | Kitap ara, Barkod | "Rafında" kontrolü yalnız id ile yapılıyordu; aynı kitabın başka baskısı + ile ikinci kez eklenebiliyordu | `sameBook` (ad + ilk yazar, Türkçe harfsiz) ile raftaki ikiz bulunuyor; satır raftakini açıyor | Düzeltildi, simülatörde geçti |
| E3 | Elle ekle | Katalog ikizi Türkçe harfsiz yazınca yakalanmıyordu | `findTwin` fold ile karşılaştırıyor | Düzeltildi, simülatörde geçti |
| E4 | Elle ekle | Raftaki bir kitap tekrar elle eklenebiliyordu | İkiz önce rafta aranıyor; "Bu kitap zaten rafında · Kitabı aç" | Düzeltildi, simülatörde geçti |
| E5 | Barkod tara | Koyu sayfada durum çubuğu (saat, pil) koyu kalıyordu | `StatusBar style="light"` | Düzeltildi, simülatörde geçti |
| E6 | Elle ekle | Kapak çekip "Katalogdakini ekle" denince çekilen kapak kayboluyordu | Eklenince `setOwnCover` ile kapak ve sırt rengi kitaba taşınıyor | Düzeltildi, kodla doğrulandı (simülatörde kamera yok) |
| E7 | Kitap ara (sunucu) | Sonuçlar dile göre süzülmüyor; Matt Haig aramasında Almanca baskılar öne çıkıyor | Uygulama dilini gönderiyor (`lang`); sunucu o dildeki baskıları öne, sonra İngilizceleri alıyor, hiçbirini atmıyor; Google'dan 20 yerine 40 sonuç | Düzeltildi; deploy edildi (2026-12-07), simülatörde "matt haig" ile doğrulandı |
| E8 | Durum sheet'i | Sheet açılırken hızlı ikinci dokunuş alttaki satıra geçebiliyor | — | **Açık**, düşük öncelik (insan hızında görülmedi) |
| E9 | ISBN yaz | Son hane yanlışken Bul açıktı; basınca aynı uyarı toast olarak tekrar geliyordu | Bul yalnız geçerli ISBN'de açık | Düzeltildi, simülatörde geçti |
| E10 | Barkod tara | Sunucu aynı `isbn-…` id ile iki farklı kitap döndürebiliyor; sheet "Diabetes mellitus…" gösterip rafa "Klasik edebiyat bilgisi"ni koyuyordu | Sonuçlar id'ye göre tekilleştiriliyor (`uniqueById`), ISBN'i birebir tutan kitap seçiliyor | Düzeltildi, simülatörde geçti |

## UX taraması (Ekle ve çevresi)

Düzeltilenler:
- Elle ekle'den çıkış onayı bir sonuç gibi okunuyordu ("Kitap eklenmedi"); artık soru: "Kitabı eklemeden çıkılsın mı?"
- Eski kitaplardaki 10 haneli ISBN (son hane X dahil) yazılabiliyor; X için ayrı düğme var, ipucu "Eski 10 haneli ISBN, bu da olur"
- Bulunamayan ISBN Elle ekle formuna taşınıyor ve başlığın altında görünüyor
- Alıntı ekle listesinde her kitabın durumu yazıyor; 8'den fazla kitapta arama kutusu var
- Katalog/raf uyarı kutusu ad alanının altına taşındı (önceden alanı aşağı itiyordu)
- Arama: bir hata sonrası başarılı arama hata durumunu temizliyor; "Aradığını bulamadın mı?" kutusu 2 harften önce çıkmıyor
- Popüler listesinde raftaki kitabın başka baskısı da gösterilmiyor
- Kamera ve galeri chip ikonları dolu leke gibi çiziliyordu (günlük alıntı editörü); ince çizgiye döndü

Açık kalanlar (öneri, bu turda yapılmadı):
- "Bitirdiğin gün" seçiminde dün "6 Aralık" diye görünüyor, "Dün" değil (kitap sayfasındaki okuma geçmişi "Dün" diyor)
- Durumların sırası formda ve durum sheet'inde farklı
- "Okuyorum" seçilince kaçıncı sayfada olduğu sorulmuyor
- Başarısız kaydetmede ilk hatalı alana kaydırılmıyor
- Fotoğraf seçici simülatörde ~3 sn göstergesiz açılıyor
- "Kapağın fotoğrafını çek" ve "Galeriden kapak seç" tek satırda birleşebilir
- ISBN sheet'i yeniden açılınca önceki değeri tutuyor
- Hiçbir kelimesi tutmayan çevrimiçi sonuçlar da listeleniyor ("qa deneme" → 15 alakasız akademik kitap)
- Kapaksız bir kitapta siyah kapak görüldü; "Hayvan Çiftliği" kaynaktan "Ciftligi" geliyor (veri)

## Canlıda kalan test verisi

Test sırasında rafa eklenip testten sonra rafından kaldırılanlar (toast "Raftan kaldırıldı" ile doğrulandı):
- Klasik edebiyat bilgisi / Diabetes mellitus… (`isbn-9786050000009`, Okuyacağım)
- The Radleys (Okuyacağım)
- QA Deneme Kitabı (elle eklenen, Okudum)

Kalan:
- QA Deneme Kitabı'nın `books` tablosundaki satırı (elle eklenen kitaplar raftan kalkınca tabloda duruyor; silmek SQL ister)
- 1984'e eklenip silinen QA alıntısı: silindi, kalan yok
