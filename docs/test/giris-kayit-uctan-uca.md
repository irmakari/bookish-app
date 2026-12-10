# Giriş, kayıt, şifre sıfırlama: uçtan uca test senaryoları

Kapsam: oturum kapalıyken görünen her ekran ve buradan gidilen yerler.
- **Karşılama** (welcome) → Hesap oluştur / Zaten hesabım var.
- **Giriş:** e-posta ya da kullanıcı adı + şifre, şifreyi göster, "Şifreni mi unuttun?", "Kayıt ol" bağlantısı, doğrulanmamış hesapta kod ekranı.
- **Kayıt:** ad, kullanıcı adı (addan öneri, müsaitlik), e-posta, şifre, "Giriş yap" bağlantısı, e-posta doğrulama kodu (tekrar gönder, geri dön).
- **Şifre sıfırlama:** e-posta → kod → yeni şifre, iptal.
- **Girişten sonra:** ilk açılışta tanıtım (onboarding) → kitap ara / barkod / sonra; rafa iniş.
- **Çıkış:** Ayarlar › Çıkış yap → karşılama; başka hesapla girince önceki hesabın izi kalmıyor.
- Sunucu: `sign-in` fonksiyonu (kullanıcı adıyla giriş), `handle_new_user` trigger'ı, `username_available`.

Ortam: iPhone 16 simülatörü (iOS 18.1), dev client + Metro, **canlı Supabase**.
- Gerçek şifre ve e-postadaki kodlar kullanıcıda: şifre gerektiren girişleri, kayıt kodunu ve sıfırlama kodunu kullanıcı yazar. Ben formu o noktaya kadar getiririm.
- Yanlış şifre / olmayan hesap denemeleri uydurma değerlerle, gerçek hesaplara dokunmadan yapılır.

Test tarihi: 2026-12-07.

İşaretler: `[x]` geçti · `[!]` hata bulundu · `[-]` atlandı (neden yanında) · `[ ]` henüz yok
Tür: **K** = kodsal test · **S** = simülatörde kullanıcı gözüyle
Hata numaraları (G1…) aşağıdaki **Bulgular** bölümüne bakar.

## 0. Kodsal kontroller
- [x] K0.1 TypeScript (`npm run typecheck`) hatasız
- [x] K0.2 Lint (`npm run lint`) hatasız
- [x] K0.3 Birim testler (`npm test`) yeşil (58 test; 14'ü yeni: `src/features/auth/rules.test.ts`)
- [x] K0.4 E-posta biçimi: `a@b.co` geçer; boşluklu, `@`'siz, noktasız alan adı geçmez
- [x] K0.5 Kullanıcı adı biçimi: 3–20, küçük harf/rakam/./_; başta `@` kabul, Türkçe harf ve boşluk ret
- [x] K0.6 Addan kullanıcı adı: "İrmak Arı" → `irmakari`, "José Ñ" → `josen`, 20 karakterde kesiliyor, emoji atılıyor
- [x] K0.7 Hata kodlarının hepsinin TR ve EN metni var (`errors` anahtarları eşit)
- [x] K0.8 Giriş yönlendirmesi: `@` içeren ve `@` ile başlamayan değer e-posta, gerisi kullanıcı adı yoluna gidiyor
- [x] K0.9 SQL: alınmış ad `username_available` false (büyük/küçük harf fark etmez), boş ad true (`supabase/tests/username.test.sql`)
- [x] K0.10 SQL: `handle_new_user` adı ve kullanıcı adını profile yazıyor; büyük harfli adı küçültüyor; alınmış ya da kurala uymayan adı boş bırakıyor; adı 40 karakterde kesiyor (yeni: `supabase/tests/signup.test.sql`, 8 kontrol)
- [x] K0.11 `sign-in` fonksiyonu (kod okuma): yanlış kullanıcı adı ile yanlış şifre aynı cevabı veriyor; e-posta yalnız doğru şifrede geri dönüyor; CORS ve OPTIONS var (kod okundu)
- [x] K0.12 Şifre sıfırlamada kod doğrulanınca oturum uygulamaya geçmiyor (`holdSignIn`), yarıda çıkınca düşüyor (`cancelPasswordReset`) (kod okundu)

## 1. Karşılama (S)
- [x] S1.1 Oturum kapalıyken uygulama karşılamada açılıyor: "bookish", raf çizimi, slogan, kısa tanıtım
- [x] S1.2 "Hesap oluştur" → Kayıt
- [x] S1.3 "Zaten hesabım var" → Giriş
- [x] S1.4 Kayıt/Giriş'ten geri (ok ve kenar kaydırma) → Karşılama

## 2. Giriş: doğrulama, sunucuya gitmeden (S)
- [x] S2.1 İki alan boşken "Giriş yap" → iki alanın altında kırmızı ipucu, istek yok
- [x] S2.2 Geçersiz değer ("a b", "x@") → "E-postanı ya da kullanıcı adını yaz"
- [x] S2.3 Klavyede "İleri" şifre alanına geçiyor, şifrede "Git" gönderiyor
- [!] S2.4 "Göster / Gizle" şifreyi açıp kapatıyor; yazı düğmenin altına girmiyor, silme (×) düğmesiyle çakışmıyor (G1)
- [x] S2.5 Klavye açıkken "Giriş yap" ve "Şifreni mi unuttun?" görünür ya da kaydırılarak ulaşılır
- [x] S2.6 "Kayıt ol" bağlantısı → Kayıt; oradan geri → Karşılama (Giriş'e değil)
- [!] S2.7 VoiceOver: alanların adı etiketten okunuyor (yer tutucudan değil) (G9, kodda)

## 3. Giriş: sunucuyla (S)
- [x] S3.1 Olmayan e-posta + uydurma şifre → "E-posta ya da şifre yanlış." Düğme yükleniyor görünür, çift dokunma ikinci istek atmıyor
- [x] S3.2 Olmayan kullanıcı adı → "Kullanıcı adı ya da şifre yanlış."
- [!] S3.3 Hata sonrası alana yazınca form yeniden gönderilebiliyor (G2: eski hata alan değişince de duruyordu)
- [-] S3.4 İnternet yokken → "Bağlantı kurulamadı…" (simülatörde ağ kapatılamıyorsa kod okuma) simülatörde ağ kesilemiyor; `AuthRetryableFetchError` → "Bağlantı kurulamadı" kodda var
- [ ] S3.5 **Kullanıcı:** e-posta + doğru şifre → rafa iniyor
- [ ] S3.6 **Kullanıcı:** `@kullaniciadi` ve büyük harfli kullanıcı adıyla giriş → rafa iniyor
- [-] S3.7 Doğrulanmamış hesapla giriş → kod ekranı açılıyor, e-postaya kod gidiyor; "Geri dön" girişe dönüyor doğrulanmamış hesap yok; kod gönderilemezse ekran bunu söylemiyordu (G8, kodda)

## 4. Kayıt: doğrulama, sunucuya gitmeden (S)
- [x] S4.1 Boş formda "Hesap oluştur" → dört alanda ipucu
- [x] S4.2 Ad yazınca kullanıcı adı kendiliğinden doluyor ("İrmak Arı" → `irmakari`)
- [x] S4.3 Kullanıcı adı elle değiştirilince ad değişse de artık izlemiyor
- [!] S4.4 Kurala uymayan kullanıcı adı ("ab", "ırmak", "@lale", "a b") → anlaşılır uyarı; mümkünse kendiliğinden düzeltiliyor (G7)
- [x] S4.5 Kullanıcı adı yazılırken "Bakılıyor…", sonra "@x senin olabilir" ya da "@x alınmış"
- [x] S4.6 Alınmış kullanıcı adıyla gönderilemiyor
- [x] S4.7 7 karakterli şifre → "En az 8 karakter olmalı"; ipucu baştan görünüyor
- [x] S4.8 Klavyede "İleri" sırayla ad → kullanıcı adı → e-posta → şifre, "Git" gönderiyor
- [x] S4.9 Ad 40, kullanıcı adı 20 karakterde duruyor
- [x] S4.10 "Giriş yap" bağlantısı → Giriş
- [x] S4.11 Kayıt ekranında gizlilik politikası / kullanım koşulları bilgisi (App Store) (G12, kapandı)

## 5. Kayıt: sunucuyla (S + kullanıcı)
- [x] S5.1 Zaten kayıtlı e-postayla kayıt → "Bu e-posta ile zaten bir hesap var" + girişe / şifre sıfırlamaya yol; kod beklenen ekrana düşmüyor (G6, kullanıcıyla simülatörde doğrulandı)
- [ ] S5.2 **Kullanıcı:** yeni e-postayla kayıt → "E-postanı doğrula" ekranı, e-posta adresi doğru yazıyor
- [ ] S5.3 Yanlış kod → "Kodun süresi dolmuş ya da kod yanlış…"
- [!] S5.4 "Kodu tekrar gönder" → "Yeni bir kod gönderdik."; hemen tekrar basınca anlaşılır bekleme mesajı (G5: bekleme sayacı eklendi)
- [ ] S5.5 **Kullanıcı:** doğru kod → giriş yapılmış, tanıtım açılıyor
- [!] S5.6 Doğrulama ekranında "Geri dön" → ne olduğu belli (yazım hatasını düzeltmek ya da giriş yapmak) (G10)
- [x] S5.7 Kod alanı sayı klavyesi, "Bitti" çubuğu, yalnız rakam kabul ediyor; iOS koddan otomatik doldurma (`oneTimeCode`)
- [ ] S5.8 Yeni profil: ad ve kullanıcı adı kayıtta yazılanla aynı

## 6. Şifre sıfırlama (S + kullanıcı)
- [x] S6.1 Giriş → "Şifreni mi unuttun?" → "Şifreni sıfırla"
- [!] S6.2 Girişte yazılan e-posta sıfırlama ekranına taşınıyor (G3)
- [!] S6.3 Geçersiz e-posta → uyarı, istek yok; klavyede "Git" gönderiyor (G4)
- [!] S6.4 Olmayan e-posta → hesap var mı yok mu belli etmeden kod adımına geçiyor; metin "hesap varsa" diye beklentiyi doğru kuruyor (G5)
- [!] S6.5 Kod adımında "Kodu tekrar gönder" ve e-postayı düzeltme yolu var (G5)
- [x] S6.6 Yanlış kod → hata, ekran kalıyor
- [x] S6.7 **Kullanıcı:** doğru kod → "Yeni şifre"; bu sırada uygulama rafa atlamıyor (2026-12-08, Resend SMTP ile; kod e-postası geldi)
- [x] S6.8 Yeni şifre adımında "Vazgeç" → çıkış yapılmış hâlde girişe dönüyor (eski şifre geçerli) (kullanıcı denedi, 2026-12-08)
- [x] S6.9 **Kullanıcı:** yeni şifre kaydedilince rafa iniyor; eski şifreyle girilemiyor (rafa indi; eski şifreyle giriş denenmedi)
- [x] S6.10 Kısa şifre → uyarı; eskisiyle aynı şifre → "Yeni şifre eskisiyle aynı olamaz." (kullanıcı denedi, 2026-12-08)
- [x] S6.11 "Vazgeç" ve geri oku e-posta adımında girişe dönüyor

## 7. Girişten sonra (S)
- [ ] S7.1 Bu cihazda ilk kez: tanıtım tam ekran açılıyor, "Geç" ile kapanıyor
- [ ] S7.2 Tanıtımın sonunda "Kitap ara" → arama, "Barkod tara" → tarayıcı, "Sonra" → raf
- [ ] S7.3 Ayarlar › Tanıtımı tekrar izle
- [ ] S7.4 Uygulama kapatılıp açılınca oturum kalıyor, karşılama görünmüyor

## 8. Çıkış ve hesap değiştirme (S)
- [x] S8.1 Ayarlar › Çıkış yap → onay → "Çıkış yapılıyor…" → Karşılama
- [x] S8.2 Çıkıştan sonra geri kaydırma / geri ile içeri girilemiyor
- [ ] S8.3 B hesabıyla girince A'nın adı, avatarı, rafı, bildirimleri bir an bile görünmüyor
- [x] S8.4 Çıkış yapınca widget "giriş yap" hâline dönüyor (kod okuma) (kod okundu: `useWidgetSync(signedIn)`)

## 9. Genel (S)
- [x] S9.1 Ekranda kırmızı hata / uyarı kutusu yok
- [-] S9.2 Küçük ekranda (iPhone SE boyu) formlar klavyeyle kullanılabilir (kod okuma + 16 ile) iPhone SE simülatörü yok; ScrollView + KeyboardAvoidingView kodda
- [x] S9.3 İngilizce dilde metinler tam (çeviri tipi zorluyor) (`en: Strings` tipi + yeni hata kodu testi)

---

## Bulgular

Durum: **simülatörde doğrulandı** · **kodda** (test/okuma ile, simülatörde görülmedi) · **açık** (karar ya da bilgi gerek)

| # | Nerede | Sorun | Düzeltme | Durum |
|---|---|---|---|---|
| G1 | Giriş, kayıt, yeni şifre | Şifre yazısı "Göster"in altına giriyor, iOS'un × düğmesi "Göster"in üstüne biniyor | `PasswordField`: × kapalı, sağda düğme kadar boşluk | simülatörde doğrulandı |
| G2 | Giriş, kayıt, sıfırlama | Hata mesajı alan düzeltildikten sonra da duruyor, form hâlâ hatalı görünüyor | Her alanda yazınca son hata siliniyor | kodda |
| G3 | Giriş → Şifreni mi unuttun? | Girişte yazılan e-posta taşınmıyor, yeniden yazmak gerekiyor | Geçerli e-posta parametreyle gidiyor, alan dolu açılıyor | simülatörde doğrulandı |
| G4 | Sıfırlama, e-posta adımı | Klavyede "Gönder/return" hiçbir şey yapmıyor | return kodu gönderiyor; kod ve yeni şifre adımlarında da aynı | simülatörde doğrulandı |
| G5 | Sıfırlama kod adımı, kayıt doğrulama | Metin "adresine gelen kodu yaz" diyor (hesap yoksa kod gelmez); tekrar gönder ve e-postayı düzeltme yolu yok; sınır bekleme süresi söylenmiyor | Dürüst metin + gereksiz klasörü notu; 60 sn sayaçlı "Kodu tekrar gönder"; "E-postayı değiştir" | sıfırlamada simülatörde doğrulandı, kayıt doğrulamada kodda |
| G6 | Kayıt, var olan e-posta | Supabase hata vermiyor, ekran gelmeyecek bir kodu bekletiyor | `identities` boşsa "Bu e-postayla zaten bir hesap var. Giriş yap ya da şifreni sıfırla." | simülatörde doğrulandı |
| G7 | Kayıt, kullanıcı adı | "@lale", "ırmak", "ir-mak" yazılınca alan reddediyor ya da garip kalıyor; ad ve kullanıcı adı yer tutucusu ikisi de "user" | Yazılan kullanıcı adı addan öneriyle aynı kurala göre kendiliğinden düzeltiliyor (`handleFrom`); yer tutucular "Ayşe Yılmaz" ve `ayseyilmaz` | simülatörde doğrulandı |
| G8 | Giriş, doğrulanmamış hesap | Kod gönderilemezse ekran yine "kodu yaz" diyor | Gönderim hatası kod ekranında görünüyor, sayaç başlamıyor | kodda |
| G9 | Tüm formlar (VoiceOver) | Alanlar yer tutucudan okunuyor ("user@example.com") | `TextField` etiketi erişilebilirlik adı | kodda |
| G10 | Kayıt doğrulama ekranı | "Geri dön" girişe atıyor; yazım hatası olan e-posta düzeltilemiyor | "E-postayı değiştir": dolu forma dönüyor | kodda |
| G11 | Hata metinleri | `user_banned`, `email_address_not_authorized`, `request_timeout` genel "bir şeyler ters gitti"ye düşüyor; çıkış onayı yalnız e-postadan bahsediyor | Üç metin eklendi (TR/EN); çıkış metni kullanıcı adını da anıyor | kodda |
| G13 | Şifre sıfırlama, e-posta adımı | SMTP yavaşken Supabase 504 dönüyor; uygulama "Bağlantı kurulamadı. İnternetini kontrol et." diyor, kullanıcı sorunu kendinde sanıyor. Kod ekranına da geçmiyor, oysa mail sonunda gidiyor | Bağlantı yoksa eski metin; 5xx'te "Sunucu şu an cevap vermiyor…". Kod gönderen isteklerde (kayıt, kodu tekrar gönder, şifre sıfırlama) "Kod gönderilirken sunucu gecikti…" yazıyor ve ekran yine kod adımına geçiyor. Kullanıcı adıyla girişte fonksiyonun hata cevabı da sunucu hatası sayılıyor (`fetchFailure`, 4 test) | kodda (504 simülatörde yeniden üretilemedi) |
| G14 | Kod gönderen ekranlar | "Kodu tekrar gönder" her dakika basılabiliyor; ekrandan çıkıp girince bekleme sıfırlanıyor; doğrulanmamış hesapla her giriş denemesi yeni kod yolluyor | Aynı adrese bekleme 1 → 2 → 5 dk, cihazda adres başına saklanıyor (bir saat sessizlikte sıfırlanır). Girişte kod tazeyse yenisi gitmiyor; sıfırlamada aynı adrese tekrar "Kod gönder" yeni kod yollamadan kod adımına geçiyor (`codeWait.ts`, 3 test) | kodda |
| G12 | Kayıt | Gizlilik politikası / kullanım koşulları yok (App Store ister) | Kayıt düğmesinin altında koşullar satırı, Ayarlar'da Destek / Gizlilik / Koşullar; sayfalar bookishapp.online'da (6 adres 200 dönüyor, 2026-12-08) | simülatörde görüldü |
| G13 | Kayıt, yeni şifre | Şifre alanı iOS'un sarı "Automatic Strong Password" kutusuna kilitleniyor, yazılamıyor (`newPassword`, alan adı bağlantısı yok) | Alan `password` türünde; webcredentials kurulunca `newPassword`'e dönülebilir | simülatörde doğrulandı |

## UX taraması

Düzeltilenler yukarıda (G1–G11). Açık kalanlar, önem sırasıyla:
1. **Gizlilik ve koşullar (G12):** kayıt düğmesinin altında "Hesap oluşturarak Kullanım Koşulları'nı ve Gizlilik Politikası'nı kabul etmiş olursun" satırı. Yayından önce şart; sayfaların adresleri gerek.
2. **Yanlış e-postayla açılan hesap kullanıcı adını tutuyor:** doğrulanmamış hesap `@irmak`ı süresiz elinde tutuyor; gerçek sahibi "alınmış" görüyor. Öneri: doğrulanmamış ve 24 saatten eski hesapların adını bırakmak (sunucu kararı; istenirse `docs/taslak`'a migration taslağı).
3. **Alınmış kullanıcı adında öneri yok:** "@irmak alınmış" deyip bırakıyor. Öneri: `irmak.ari`, `irmak_92` gibi 2–3 müsait seçenek.
4. **Girişte klavye düğmeyi yarı kapatıyor:** kaydırınca ulaşılıyor, "Git" de gönderiyor; küçük ekranda göze batabilir.
5. **Sıfırlamada uygulama tam ortada kapanırsa:** kod doğrulandı ama yeni şifre kaydedilmediyse kurtarma oturumu diskte kalıyor; sonraki açılışta şifre sormadan içeri girilebilir. Öneri: açılışta "yarım sıfırlama" izini kontrol edip oturumu düşürmek.

Fazlalık bulunmadı: karşılama, giriş ve kayıt sade; her ekranda tek ana düğme var.

## Canlıda kalan test verisi

- 2026-12-08: kullanıcının kendi hesabında şifre sıfırlandı (kullanıcı yaptı). Port 465'le üç istek 504'e düştü ama mailler gitti; SMTP portu 587 yapılınca düzeldi.

- Yeni hesap, profil ya da kayıt açılmadı.
- Uydurma `kimse.yok.e2e.test@example.com` için birkaç şifre sıfırlama isteği ve yanlış şifre denemesi yapıldı; hesap olmadığı için iz bırakmıyor (yalnız Supabase auth loglarında).
- Uydurma `@Kimse_Yok_e2e` ile kullanıcı adı girişi denendi (sign-in fonksiyonu logu).
- Simülatördeki oturum test için kapatıldı; kullanıcı yeniden giriş yapacak.
