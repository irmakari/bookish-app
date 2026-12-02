# Bookish — Uçtan uca test ve analiz raporu

**Tarih:** 2 Aralık 2026
**Kapsam:** `painting-picker-and-cover-crop` dalı, commit edilmemiş değişikliklerle birlikte. 45 ekran ve 3 edge function incelendi. Kulüp, giriş, kitaplık ve sosyal tarafın RLS politikaları da kapsamda.

**Yöntem:**
- Beş alanın kodu satır satır, kullanıcı akışı izlenerek okundu.
- Web önizlemede (375×812, "Irmak Arı" hesabı) raf, akış, kulüp, sohbet, profil, ayarlar, istatistik, puanlar, pul, takvim, kişiler, Wrapped ve kitap sayfası gezildi.
- Supabase production olduğu için **hiçbir veri yazılmadı**: kitap eklenmedi, mesaj atılmadı, durum değiştirilmedi. Yazma gerektiren akışlar koddan izlendi.

**İşaretler:**
- **P0:** yayın engeli. Mağaza reddi, veri kaybı ya da gizlilik riski.
- **P1:** kullanıcının mutlaka fark edeceği hata.
- **P2:** önemli ama beklemeye dayanır.
- **P3:** cila.
- **Tür:** Mantık · UX · Veri · Güvenlik · Uyum · Metin · Erişilebilirlik (A11y) · Performans.
- **(web'de görüldü):** önizlemede gözle doğrulandı.
- **(doğrulanmadı):** çalışma zamanı davranışına bağlı, kodla kesinleşmedi.

---

## 1. Yönetici özeti — önce bunlar

| # | Öncelik | Konu | Neden önemli |
|---|---|---|---|
| 1 | P0 · Uyum | Şikayet / engelleme / kullanım koşulları yok | Kullanıcı içeriği (gönderi, yorum, post-it, sohbet) olan uygulamada App Store 1.2 gereği zorunlu. Red sebebi. |
| 2 | P0 · Güvenlik | Herkes herkesin okuma günlerini, notlarını, alıntılarını, günlük fotoğraf açıklamalarını okuyabiliyor | RLS `using (true)`. Gizli hesap seçeneği yok. Uygulama metni de "arkadaşların görür" diyor. |
| 3 | P0 · Uyum | Uygulama içinde gizlilik politikası / destek bağlantısı yok | Hesap açılan uygulamalarda Apple istiyor. Ayarlar'da hiçbiri yok (web'de görüldü). |
| 4 | P0 · Mantık | Web'de "Hesabı sil" her zaman başarısız | `delete-account` fonksiyonunda CORS ve OPTIONS yok (kodda doğrulandı). |
| 5 | P0 · Veri | Hesap değiştirince önceki kullanıcının adı, fotoğrafı ve ayarları görünüyor, yazılanlar kayboluyor | Profil önbelleği kullanıcıya göre ayrılmamış, çıkışta temizlenmiyor. |
| 6 | P0 · Veri | Bitiş tarihi girilemiyor, "Okudum" denen her kitap **bugün** bitmiş sayılıyor | Yeni kullanıcı geçmiş okumalarını girince 2026 Wrapped, hedef ve istatistik bozuluyor. Wrapped sezonundayız. |
| 7 | P0 · Veri | Çevrimdışı ya da başarısız yazmalar sessizce geri alınıyor; tek bir hata eklenen kitapları raftan siliyor | Yazma kuyruğu yalnızca bellekte. `fetchLibrary` `books` hatasını kontrol etmiyor. |
| 8 | P1 · Veri | 1000 satır sınırı | Aktif okurun `reading_sessions` sayısı 1000'i geçince seri, takvim, Wrapped ve widget rastgele yanlış hesaplanır. |
| 9 | P1 · Metin | Türkçe büyük harf hatası: "BIR", "KITAPLIĞIN", "SABAHATTIN ALI" | Tüm başlık etiketlerinde görünüyor (web'de görüldü). |
| 10 | P1 · Veri | Gerçek kullanıcıya uydurma veri gösteriliyor | "İstanbul'da bu hafta 1.284 okur" ve okunmamış kitaba "Dönüşüm'ü sevenler…" önerisi sabit. |
| 11 | P1 · UX | Çalışmayan özellikler çalışıyor gibi görünüyor | İki bildirim anahtarı hiçbir şey yapmıyor (push yok). Goodreads içe aktarma sahte. Wrapped "Hikâyende paylaş" Wrapped'i kapatıyor. "Birlikte oku" bir şey göndermiyor. |
| 12 | P1 · Mantık | Tarih uygulama açılınca donuyor | Gece yarısı ya da yılbaşından sonra mum, takvim ve Wrapped eski günde/yılda kalıyor. |

---

## 2. Web'de gözle görülenler

- **W1 · P1 · Metin:** Türkçe büyük harf hatası.
  - Görülenler: "BIR GÜN OKUMAK ISTEDIKLERIN", "YILIN ÖZETI HAZIR", "KITAPLIĞIN", "BU KITAP", "BIRLIKTE OKUYUN", "BILDIRIMLER", "VERILER", "SABAHATTIN ALI".
  - Neden: [typography.ts:60](src/theme/typography.ts:60) `textTransform: 'uppercase'` yerel ayardan bağımsız çalışıyor. iOS'ta da aynı sonucu verir. Aynı stil [BookSpine.tsx:263](src/features/shelf/BookSpine.tsx:263), [BookCover.tsx:85](src/features/book/BookCover.tsx:85), [OpenBookSpread.tsx:147](src/features/book/OpenBookSpread.tsx:147) ve [wrapped.tsx:445](src/app/wrapped.tsx:445)'te de var.
  - Öneri: `Text` bileşeninde `eyebrow` için metni `toLocaleUpperCase('tr-TR')` ile çevir, textTransform'u kaldır.
- **W2 · P2 · A11y/Web:** Raf ekranındaki "Şu an okuyorsun" satırında iç içe buton var: satır bir buton, içindeki "Devam" da buton.
  - Web'de React hata kutusu çıkıyor ("button cannot contain a nested button"). Ekran okuyucu iç butona ulaşamaz.
  - Öneri: satırı `View` yap, ya da "Devam"ı satırın dışına al.
- **W3 · P2 · UX:** Kitap sayfasında ana buton, %14'te okunan kitap için bile **"Okumaya başla"** diyor. "Okumaya devam et" olmalı.
- **W4 · P2 · Veri:** Aramadan gelen künyeler bozuk geliyor ve düzeltilemiyor.
  - Görülenler: "Hayvan Ciftligi" (Türkçe karakterler eksik), yayınevi "Ithaki Publishing" (İthaki Yayınları değil).
  - Kitap menüsünde yalnızca "İnceleme paylaş / Durumu değiştir / Raftan kaldır" var; **künyeyi düzenle** yok (bkz. L6).
- **W5 · P3 · UX:** Raf filtre sekmeleri ekrana sığmıyor; "Yarım bıraktım" kesik ve kaydırılabileceğine dair ipucu yok.
- **W6 · P3 · Metin:** Kulüp sayfasında "Bitişe yetişmek için bugün s. 10" yazıyor; oysa iki üye de s. 60'ta, yani öndeler. Cümlede fiil de yok.
  - Öneri: yalnızca geride olan üyeye göster: "Bugün s. 10'da olman yeterli".
- **W7 · P3 · Veri:** Production'da bozuk kodlanmış test verisi duruyor: akıştaki alıntı "Test alƒ±ntƒ±sƒ±, Supabase'den." Ayrıca sohbetteki deneme mesajları ve "Test Kulubu". Mağaza öncesi temizlenmeli.
- **W8 · P2 · Metin:** Zamanlayıcı kullanmayan okur her yerde "0 saat" görüyor. Örnekler: profil Wrapped kartında "1 kitap, 0 saat, bir yıl", istatistikte "0 saat".
  - Öneri: süre 0 iken bu alanı gizle.
- **W9 · P2 · Veri:** Puanlar ekranı "Okuduklarına verdiğin · 2 kitap" diyor ama listede hâlâ okunan *1984* var. İstatistik aynı ay için 1 puan gösteriyor (bkz. Y34).
- **W10 · P2 · Veri:** Profilde "50 sayfa" ile "Pul koleksiyonun · 186 sayfa" yan yana duruyor. "Sayfa" ekrana göre iki farklı anlama geliyor (bkz. Y18).
- **W11 · P3 · UX:** Ayarlar'da e-posta ya da şifre değiştirme yok. "Sürüm 0.1 · prototip" yazıyor; app.json'da sürüm 1.0.0.

---

## 3. Giriş, onboarding, ayarlar, hesap, admin

### P0 / P1
- **A1 · P0 · Mantık · Web'de hesap silinemiyor.**
  - Neden: [delete-account/index.ts](supabase/functions/delete-account/index.ts) CORS başlığı göndermiyor, OPTIONS'a da cevap vermiyor. `sign-in` fonksiyonu bunu doğru yapıyor.
  - Sonuç: web'de her denemede "Hesap silinemedi. Tekrar dene." görünüyor.
  - Öneri: `sign-in`'deki `cors` nesnesini ve OPTIONS dalını kopyala.
- **A2 · P0 · Veri/Gizlilik · Önceki hesabın profili sonraki hesaba taşınıyor.**
  - Neden: `bookish.profile.v1` tüm hesaplar için tek anahtar ve çıkışta silinmiyor (`resetProfile` hiç çağrılmıyor) ([profileStore.ts:20,40,145](src/features/profile/profileStore.ts:20)).
  - Sonuç:
    - B hesabı, kendi profili gelene kadar A'nın adını, fotoğrafını, hedefini ve bildirim ayarlarını görür.
    - Bu sürede B'nin yaptığı değişiklikler `.eq('id', A)` ile yazılır, RLS 0 satır döner ve değişiklik sessizce kaybolur.
    - B'nin sunucudaki adı boşsa A'nın adı kalıcı olur (`data.name || profile.name`).
  - Öneri: önbelleği kullanıcı kimliğine göre ayır ya da çıkışta sıfırla.
- **A3 · P1 · Veri · Profil kaydı başarısız olsa da "Profilin güncellendi" yazıyor** ([profileStore.ts:116-120](src/features/profile/profileStore.ts:116), [settings/profile.tsx:47-59](src/app/settings/profile.tsx:47)).
  - Kayıt sunucu cevabı beklenmeden tamamlanmış sayılıyor.
  - Kullanıcı adı çakışması ya da ağ hatası olursa ad, bio ve şehir de birlikte kaybolur.
  - Uygulama yeniden açılınca eski değerler geri gelir.

### P2
- **A4 · Mantık:** "Çıkış yap" `signOut()` varsayılanı yüzünden **tüm cihazlardan** çıkarıyor, oysa diyalog "Bu cihazdan" diyor. Çevrimdışıyken de hiç çıkılamıyor ([authApi.ts:145](src/features/auth/authApi.ts:145)). Öneri: `scope: 'local'`.
- **A5 · Mantık:** Şifre sıfırlama yarıda kalırsa kullanıcı yeni şifre koymadan girişli kalabiliyor:
  - "Yeni şifre" adımında uygulama kapatılırsa ya da web sayfası yenilenirse ([authApi.ts:118-126](src/features/auth/authApi.ts:118)).
  - Kod doğrulanırken geri tuşuna ya da kenar kaydırmaya basılırsa ([forgot-password.tsx:35-40](src/app/(auth)/forgot-password.tsx:35)).
- **A6 · Mantık (doğrulanmadı):** Supabase'in varsayılan "Reset password" ve "Confirm signup" e-postalarında kod değil link var. Uygulama ise kod bekliyor ve link açan bir deep-link işleyicisi yok. Panelde şablonlarda `{{ .Token }}` olduğu kontrol edilmeli; şablonlar repoda da tutulmalı.
- **A7 · UX:** Kayıtlı bir e-postayla tekrar kayıt olunca hata çıkmıyor; kullanıcı hiç gelmeyecek bir kodu bekliyor. Öneri: `identities.length === 0` ise "Bu e-postayla hesap var" göster.
- **A8 · Veri:** Kullanıcı adları onaylanmamış kayıtlarla rezerve ediliyor:
  - Yanlış yazılan e-posta kullanıcı adını sonsuza kadar tutuyor.
  - "Geri dön" kayıt formuna değil girişe götürüyor.
  - Yarış durumunda ya da çevrimdışı kontrolde handle sessizce `null` kalıyor.
- **A9 · Mantık:** Kullanıcı adı alanında büyük "I" `tr-TR` küçültmesiyle "ı" oluyor ve geçersiz sayılıyor. ş/ç/ğ de çevrilmiyor ([sign-up.tsx:132](src/app/(auth)/sign-up.tsx:132), [settings/profile.tsx:83](src/app/settings/profile.tsx:83)).
- **A10 · Veri/Metin:** Hesap silinince kurulan kulüpler **tüm üyeler için** silinir (owner `on delete cascade`). Onay metni bundan bahsetmiyor.
- **A11 · Gizlilik:** Değiştirilen ya da kaldırılan profil fotoğrafı dosyası silinmiyor; eski URL'den hâlâ herkese açık ([profileStore.ts:85,113](src/features/profile/profileStore.ts:85)).
- **A12 · UX:** "Sayfa notları" ve "Arkadaş etkinliği" bildirim anahtarları hiçbir şey yapmıyor. Kodda push token kaydı ya da gönderici yok. Push gelene kadar gizlenmeli.
- **A13 · UX:** Goodreads içe aktarma sahte. "CSV dosyası seç" yalnızca "İçe aktarma hesap sistemiyle birlikte gelecek" toast'ı gösteriyor ([settings/index.tsx:182-194](src/app/settings/index.tsx:182)). Hesap sistemi zaten var. "Yakında" diye işaretlenmeli ya da kaldırılmalı.
- **A14 · Metin:** Profil düzenlemedeki şehir ipucu "Keşfet'teki şehir listesi buna göre gelir" diyor; Keşfet her zaman sabit "İstanbul" verisini gösteriyor.
- **A15 · UX:** Okuma hatırlatıcısının açık/kapalı durumu hesapta tutuluyor, izin ve saat ise cihazda. İkinci telefonda anahtar AÇIK görünür ama hiçbir şey planlanmaz.
- **A16 · A11y:** Onboarding hikâyesi VoiceOver açıkken de 5,5 sn'de bir kendiliğinden ilerliyor. "Basılı tut" ve "sol üçte bire dokun" hareketleri ekran okuyucuyla yapılamıyor.
- **A17 · Güvenlik (doğrulanmadı):** Kullanıcı adıyla girişte `sign-in` fonksiyonunun kendi hız sınırı yok. Ya tüm kullanıcılar aynı IP bütçesini paylaşıyor ya da `X-Forwarded-For` taklit edilebiliyor.

### P3
- Tekrar kod gönderme hatası yutuluyor; ekran "kod gönderdik" demeye devam ediyor ([sign-in.tsx:33-36](src/app/(auth)/sign-in.tsx:33)).
- `sign-in` fonksiyonundan dönen her hata "İnternetini kontrol et" diye gösteriliyor ([authApi.ts:59](src/features/auth/authApi.ts:59)).
- Profil "Kaydet" butonuna iki kez basılınca iki güncelleme gidiyor ve iki kez geri gidiliyor.
- Profil formu, sunucu profili gelmeden açılırsa eski değerlerle doluyor.
- Hesap silmek için tek dokunuş yetiyor; şifre ya da kod istenmiyor.
- Eski `delete_account()` RPC hâlâ `authenticated` rolüne açık ve depolamayı temizlemiyor. Bir migration'la kaldırılmalı.
- Çıkış ya da hesap silme sonrası `bookish.*` önbellekleri cihazda kalıyor.
- Tablo seçimi ve "toz" durumu cihaz geneli; hesaba göre ayrılmamış.
- `is_admin_account(uuid)` herkese açık, bu yüzden admin kimlikleri sorgulanabiliyor.
- İlk `is_admin` çağrısı çevrimdışı başarısız olursa admin ekranı sonsuza kadar dönüyor ve yeni kullanıcı onboarding'i hiç görmüyor.
- `/styleguide` production'da herkese açık.
- Onboarding geri tuşuyla kapatılırsa bir sonraki açılışta tekrar oynuyor. "Görüldü" işareti cihaz başına; ikinci hesap hikâyeyi hiç görmüyor.
- Kayıt formunda İngilizce placeholder ("user").
- Profilde gösterilen `bookish.app/@handle` adresinin karşılığı yok.
- Hedef ve hatırlatma stepper'larının etiketleri bağlamsız ("Azalt", "Artır").
- Klavyedeki "git" tuşu istek sürerken tekrar gönderim yapıyor.
- Tema değişince `Fragment key={theme}` navigasyon yığınını sıfırlıyor olabilir (doğrulanmadı).

---

## 4. Kitaplık: raf, kitap ekleme, kitap sayfası, defter, alıntı, istek listesi

### P0 / P1
- **L1 · P0 · Veri · Çevrimdışı ya da başarısız yazmalar sonraki açılışta geri alınıyor.**
  - Neden: yazma kuyruğu yalnızca bellekte tutuluyor, açılışta da sunucu verisi önbelleğin tamamının üzerine yazılıyor ([libraryStore.ts:93-109, 629-655](src/features/library/libraryStore.ts:93)).
  - Nasıl görülür: uçak modunda sayfa gir, alıntı ekle, puan ver; uygulamayı kapat. Tekrar açınca üçü de yok.
- **L2 · P0 · Veri · İlk yükleme sırasında `books` sorgusu başarısız olursa elle ya da aramayla eklenen tüm kitaplar raftan, istatistikten ve widget'tan kayboluyor.**
  - Neden: sorgu hatası kontrol edilmiyor, boş sonuç önbelleğe yazılıyor ([libraryStore.ts:611-614](src/features/library/libraryStore.ts:611), kodda doğrulandı).
- **L3 · P1 · Veri · İki cihaz birbirinin ilerlemesini eziyor.**
  - Neden: her değişiklik `user_books` satırının tamamını gönderiyor. Yalnızca kitap sayfasını açmak (`touch`) bile eski sayfa numarasını geri yazıyor. Uygulama öne gelince veri yeniden çekilmiyor.
- **L4 · P1 · Veri/Performans · Sorgularda sınır, sıralama ya da sayfalama yok.**
  - Supabase en fazla 1000 satır döndürür. `reading_sessions` her yer imi hareketinde büyüdüğü için aktif okurda seri, takvim ve Wrapped bozulur.
- **L5 · P0 · Veri · Başlama ve bitiş tarihleri düzenlenemiyor.**
  - "Okudum" her zaman bugünün tarihini basıyor ([libraryStore.ts:264](src/features/library/libraryStore.ts:264), kodda doğrulandı).
  - Öneri: "Ne zaman bitirdin?" diye sor; "Hatırlamıyorum" seçilirse kitap yıllık istatistiğe girmesin.
- **L6 · P1 · UX/Veri · Künye (sayfa sayısı, başlık, kapak) düzenlenemiyor.**
  - Sayfa sayısı bilinmeyen kitaplar sessizce **240 sayfa** sayılıyor ([bookSearch.ts:46](src/lib/bookSearch.ts:46)) ve bu değer ortak kataloğa yazılıyor.
  - Okurun baskısı 320 sayfaysa 240'ın ötesine hiç geçemiyor.
- **L7 · P1 · Veri · Gerçek kullanıcıya uydurma sosyal kanıt gösteriliyor** ([discover.ts:31-46](src/data/discover.ts:31)):
  - "İstanbul'da bu hafta … 1.284 okur" herkese, şehirden bağımsız gösteriliyor.
  - Okumadığın kitap için "Dönüşüm kitabını sevenler bunu da çok sevdi" yazıyor.

### P2
- **L8:** Kitabı yeniden okumaya başlamak eski okumayı siliyor. read→reading `finishedAt`'i temizliyor: pul, Wrapped ve yıl sayısı gidiyor. read→dnf "Bıraktığın yer %100" gösteriyor. Öneri: ayrı bir "Yeniden oku" eylemi ve okuma geçmişi.
- **L9:** Yer imi düzeltilince sayfalar iki kez sayılıyor. Yalnızca ileri hareket kaydediliyor, geri hareket düşülmüyor.
  - Örnek: 150 yerine yanlışlıkla 250 yazıp 150'ye düzeltince 100 sayfa sonsuza dek istatistikte kalıyor.
- **L10:** Okunan kitapta "Okuyacağım" seçilince sayfa sormadan 0'a dönüyor.
- **L11:** Raf dizilimi ile kitaplık ayrı tutuluyor ve uzlaştırılmıyor:
  - Bir cihazda eklenen kitap öbür cihazın rafında hiç görünmeyebiliyor.
  - Silinen katalog kitabı rafta hayalet olarak kalabiliyor.
- **L12:** Notlar "arkadaşların görür" diyor ama herkes okuyabiliyor (bkz. S2).
- **L13:** Defter fotoğrafı, alıntı fotoğrafı ya da kitap silinince depolamadaki dosyalar silinmiyor. Kodda hiç `storage.remove` yok. Buna rağmen metin "kalıcı olarak silinir" diyor.
- **L14:** Elle eklemede kapak yüklemesi başarısız olursa kapak sessizce kayboluyor. Web'de `blob:` adresi sayfa yenilenince ölüyor.
- **L15:** Bulunamayan ISBN elle ekleme formuna aktarılmıyor; formda ISBN alanı da yok. ISBN-10 kabul edilmiyor.
- **L16:** Aramada zaman aşımı yok; yavaş ağda "Aranıyor…" sonsuza kadar kalıyor. `failed` sıfırlanmadığı için hata mesajı ve sonuçlar bir arada görünebiliyor.
- **L17:** Aynı kitap iki kez eklenebiliyor. Farklı baskılar ve aynı adlı iki elle ekleme ayrı kitap sayılıyor; istatistik ikiye katlanıyor.
- **L18 · Web:** Paylaşım bazı durumlarda sessizce hiçbir şey yapmıyor:
  - Alıntı kartı: `navigator.share` olmayan tarayıcılarda tepki yok.
  - Defter "Sayfayı paylaş": paylaşım desteklenmiyorsa tepki yok.
- **L19:** Uzun alıntı (600 karaktere kadar izinli) 9:16 kartta taşıp kesiliyor.
- **L20:** Çevrimdışı ya da soğuk açılışta online bulunmuş istek listesi kitapları çözülmüyor:
  - Liste "boş" görünüyor.
  - Çark "en az iki kitap lazım" diyor ve ekranda kaldığın sürece öyle kalıyor.
- **L21 · Güvenlik:** Bir kitabı rafına ilk ekleyen kişi o ortak katalog satırının `created_by`'ı oluyor ve API üzerinden herkes için düzenleyebiliyor.
- **L22 · Performans:** Her değişiklikte tüm kitaplık senkron olarak JSON'a çevrilip yazılıyor. Raf sanallaştırılmamış. 500 kitapta takılma beklenir (doğrulanmadı).

### P3
- Elle eklemede yıl üst sınırı 2026'ya sabit; 1 Ocak'ta 2027 kitapları reddedilecek ([manual.tsx:46](src/app/add/manual.tsx:46)).
- İstek listesi yorumda "en yeni üstte" diyor ama `.reverse()` yüzünden en eski üstte ([wishlist.tsx:39](src/app/wishlist.tsx:39)).
- Arama, tarama ve durum menüsünden eklenen kitap istek listesinden düşmüyor.
- Yerel arama aksanları katlamıyor: "kurk" Kürk'ü, "calikusu" Çalıkuşu'nu bulmuyor.
- Öneriler yüklenemediğinde de "Uygun kitapların hepsi zaten rafında" yazıyor.
- Raftan kaldırma onayı defter fotoğraflarından bahsetmiyor.
- Yükleme durumları eksik:
  - İlk kurulumda veri gelene kadar "0 kitap" görünüyor.
  - Deep link ile açılan kitap, veri gelene kadar "bulunamadı" diyor.
- Durum filtresi soluklaştırıyor ama sayı ya da boş mesaj göstermiyor; 500 kitap arasında 3 "okuyorum" kitabını bulmak zor.
- Sorgularda ORDER BY yok. `created_at.slice(0,10)` UTC tarihi veriyor; 03:00'ten önce eklenenler bir önceki güne düşüyor.
- A11y:
  - Kitap sırtlarının etiketinde durum yok.
  - Raf düzenleme ve defter düzenleme yalnızca hareketle yapılabiliyor; erişilebilirlik eylemi yok.
  - `StarRating` ayarlanabilir rolünde ama eylemi yok.
- Tarayıcı "Başka bir kitap tara" deyince aynı barkodu 0,8 sn içinde tekrar okuyor.

---

## 5. Kitap kulüpleri ve sohbet

### P1
- **K1 · Davet linki giriş yapmamış kişiye açılırsa kod kayboluyor.** Kullanıcı giriş ya da kayıttan sonra katılma ekranına değil sekmelere düşüyor.
- **K2 · Kurucu üye çıkaramıyor, davet kodu yenilenemiyor.**
  - RLS üye çıkarmaya izin veriyor ama bunu yapan bir arayüz yok.
  - Sızan kodla herkes katılabiliyor (30 kişiye kadar).
  - Kurucunun tek seçeneği kulübü kapatmak.
- **K3 · Çıkarılan üye aynı kodla hemen geri katılabiliyor.** `join_club` fonksiyonunda yasaklı listesi yok.

### P2
- **K4:** Sahiplik devredilemiyor. Kurucu kulüpten ayrılamıyor; hesabını silerse kulüp, sohbet ve notlar herkes için siliniyor.
- **K5 · Yarış:** Soğuk açılışta hızlıca "Kulübe katıl"a basılırsa:
  - Kitap rafa eklenmiyor, oysa ekran bunu vaat ediyor.
  - Yeni kurulan kulüp bir an "Bu kulübü göremiyorsun" diyor.
  - Neden: `refreshClubs` uçuştaki eski isteği döndürüyor.
- **K6:** Yükleme hatası boş durum gibi görünüyor:
  - Çevrimdışıyken "Henüz bir kulübün yok" yazıyor; kullanıcıyı ikinci bir kulüp kurmaya itiyor.
  - Kulüp sayfası "Kulüpten ayrılmış olabilirsin" diyor.
- **K7:** Her hata "İnternetini kontrol et" diye gösteriliyor: kulüp silinmiş olsa da, üyelikten çıkarılmış olsan da.
- **K8:** Katılma önizlemesi başarısız olunca "Tekrar dene" yok, hata durumu da sıfırlanmıyor.
- **K9:** Gönderilemeyen mesajın metni kayboluyor; "gönderiliyor" göstergesi de yok.
- **K10:** Sohbette içerik boyutu her değiştiğinde en alta atlıyor. Yukarıda eski mesaj okurken spoiler açınca ya da yeni mesaj gelince aşağı fırlatıyor.
- **K11:** Uygulama arka plandayken gelen mesajlar, sohbetten çıkıp tekrar girmeden görünmüyor.
- **K12:** Sohbet 300 mesajla sınırlı ve "eskileri yükle" yok. Yüklenmemiş bir mesaja verilen yanıt "Bu mesaj silindi" diye görünüyor.
- **K13 · Moderasyon:** Kurucu başkasının mesajını ya da notunu silemiyor.
- **K14:** Ayrılan üyenin eski mesajları "Bir okur" olarak, avatarsız görünüyor.
- **K15:** Geçmiş kitapların notlarına ulaşılamıyor; oysa metin "notları orada kalır" diyor.
- **K16:** Davet linki native'de `bookish://` ile başlıyor. WhatsApp ve iMessage'da tıklanmayabilir, uygulaması olmayan kişi için de hiçbir şey yapmaz. Universal link ve web yedek sayfası gerekli.

### P3
- Mesaj menüsü kapanırken içi boş bir sheet kayarak kapanıyor (commit edilmemiş Sheet değişikliğinden).
- Gönderimi sürerken silinen mesaj geri geliyor.
- Realtime DELETE aboneliği filtresiz; tüm kulüplerin silme olaylarının id'leri istemciye ulaşıyor (doğrulanmadı).
- `created_at` ve `page` istemciden ayarlanabiliyor. `page = 0` ile spoiler mührü atlanabiliyor. `reply_to` alanının aynı kulübe ait olduğu kontrol edilmiyor.
- 30 üye sınırı eşzamanlı katılımlarda aşılabiliyor.
- Deep link ile açılan sohbet, not ve sonraki kitap ekranları yüklenirken kesin bir hata mesajı gösteriyor.
- iOS'ta Return tuşu gönderiyor; mesaj ya da notta satır atlanamıyor.
- Sayfa alanı boş bırakılan not s. 0'a düşüyor ve mühürsüz kalıyor.
- Kulüp sayfasındaki not önizlemesi en yeni değil, en ileri sayfadaki notları gösteriyor.
- `starts_on` UTC tarihiyle yazılıyor; 00:00–03:00 arası kurulan kulüpte hedef sayfa bir gün kayık hesaplanıyor.
- Ayrıldıktan sonra kulüp, listeye bir an geri gelebiliyor.
- Notlar ve üye ilerlemesi gerçek zamanlı güncellenmiyor; yeni mesaj için push bildirimi yok.
- A11y: mesaj balonlarının rolü ve etiketi yok; yanıtlama yalnızca hareketle yapılabiliyor.
- Metin önerileri:
  - "Kulüpten ayrılsın mı?" → "Kulüpten ayrılmak istiyor musun?"
  - "Tümü ve yaz" → "Tümünü gör"
  - "{name} kulübün bunu okuyor" → "{name} kulübünde bunu okuyorsunuz"
- Kulüp rengi kaldırma değişikliği yarım kalmış: `BookPreview` hâlâ `club.color` kullanıyor.

---

## 6. Akış, gönderiler, takip, kişiler, profil

### P0 / P1
- **S1 · P0 · Uyum · Şikayet et / engelle yok, kullanım koşulları kabulü yok.**
  - Kapsam: gönderi, yorum, post-it, sohbet ve profil.
  - Admin paneli içerik kaldıramıyor.
  - App Store 1.2 gereği zorunlu.
- **S2 · P0 · Gizlilik · Herkes herkesin verisini okuyabiliyor.**
  - Tablolar: `user_books` (DNF ve puanlar dahil), `reading_sessions` (hangi gün kaç dakika okunduğu), `notes`, `quotes`, `journal_*` (fotoğraf açıklamaları dahil).
  - Neden: RLS `using (true)` ([init.sql:198-219, 308-322](supabase/migrations/20261130000000_init.sql:198)).
  - Gizli hesap seçeneği yok; takip etmeden başkasının rafı okunabiliyor.
- **S3 · P1 · Mantık · Akış, tüm uygulamadaki en yeni 100 gönderi çekilip telefonda süzülerek oluşturuluyor.**
  - Kullanıcı sayısı arttıkça takip edilenlerin ve kendi gönderilerin "Takip" ve "Benim" sekmelerinden düşüyor.
  - Bu pencerenin dışındaki gönderinin linki "Bu gönderi artık yok" diyor.
  - Sayfalama yok.
- **S4 · P1 · A11y (VoiceOver ile doğrulanmalı):** Gönderi gövdesi tek bir Pressable olduğu için beğen, yorum, menü ve "Rafıma ekle" butonlarına ekran okuyucuyla ulaşılamıyor olabilir.
- **S5 · P1 · Mantık/Metin · "Okuma notu" spoiler koruması vaat ediyor ama koruma yok.**
  - Vaat: "arkadaşların bu sayfaya gelince görür".
  - Gerçek: akıştaki gönderi herkese hemen tam metin görünüyor ([compose.tsx:171](src/app/compose.tsx:171)).

### P2
- **S6:** İstenmeyen post-it kaldırılamıyor. Tanımadığın biri de rafına post-it bırakabiliyor.
- **S7:** Gönderi sahibi kendi gönderisine yazılan yorumu silemiyor.
- **S8:** Akışta yükleme ve hata durumu yok:
  - İlk açılışta veri gelene kadar "Henüz kimse paylaşmadı" görünüyor.
  - Çevrimdışıyken yenileme sessizce bitiyor.
- **S9:** Hızlı beğen/vazgeç/beğen yapılınca hata toast'ı çıkıyor ve kalp sunucu durumuna zıplıyor.
- **S10:** "Birlikte oku" hiçbir şey göndermiyor ama "istek gönderildi" diyor. Üstelik okunmakta olan kitabı `tbr` yapıp sayfayı 0'a çekiyor.
- **S11:** Arkadaş profilinde takipçi sayısı soğuk deep link'te bir fazla görünebiliyor.
- **S12:** "Yeni katılanlar" listesi en yeni 30 hesabı herkese gösteriyor. Engelleme olmadığı için yeni kullanıcı hemen yabancılara açık oluyor.

### P3
- Kendi `/friend/<id>` sayfanı açınca "Takip et" görünüyor; basınca yanlış geri bildirim veriyor.
- Bitmemiş kitabın incelemesi başkalarına "bir kitabı bitirdi" diye görünüyor.
- Kişiler sekmesi yüklenirken "Henüz kimseyi takip etmiyorsun" diyor.
- "Arkadaşlarını davet et" metninde paylaş butonu yok; eski sonuçlar spinner'sız ekranda kalıyor.
- Aramada `"` ya da `\` filtreyi bozabiliyor. `ilike` muhtemelen "ı/I" eşleştirmiyor (doğrulanmadı).
- Kullanıcı adı olmayan profiller "@ · 2 sa" gibi çıplak "@" ile görünüyor.
- Keşfet araması yalnızca yerel katalogda arıyor; boş sonuç ekranında buton yok.
- Post-it rengi akışta yok sayılıyor.
- A11y:
  - Avatar butonlarının etiketi yok.
  - Beğeni ve yorum etiketlerinde sayı yok.
  - 4 renk seçeneğinin hepsinin etiketi "Not rengi".
- Profil metinleri:
  - "2026'da" eki sabit kodlu; 2027'de "2027'da" olur.
  - "Yılın özeti hazır" yazısı "İlk kitabını bitirince dolmaya başlar" ile yan yana çıkabiliyor.
  - Hedef aşılınca "0 kitap daha" yazıyor.
- Geçersiz `?kind=` parametresiyle açılan compose ekranı hiçbir şey yayınlamadan "Paylaşıldı" diyor.
- Başkalarının `notify_*`, `goal` ve `city` alanları okunabiliyor. Yalnızca herkese açık sütunları gösteren bir view gerekli.

---

## 7. Yıl tarafı: takvim, tablo, pano, pullar, istatistik, Wrapped, hatırlatıcı, widget

### P0 / P1
- **Y1 · P0:** Bitiş tarihi girilemiyor (L5 ile aynı). Bu bölümün en büyük iş etkisi bu.
- **Y2 · P1 · "Bugün" ve "yıl" uygulama açıldığı an donuyor** ([readingLog.ts:7-8](src/data/readingLog.ts:7), kodda doğrulandı).
  - 31 Aralık 23:50'de açılıp 1 Ocak'ta kullanılan uygulamada şunlar olur:
    - Mum "bugün okumadın" der.
    - Takvim Ocak'a geçemez.
    - Wrapped ve hedef eski yılda kalır.
  - iOS uygulamayı günlerce bellekte tuttuğu için aynı sorun her gece yarısı yaşanır.
- **Y3 · P1:** Takvim, pano ve profil aynı gün bitirilen kitaplardan yalnızca birini sayıyor (`find`). İstatistik hepsini saydığı için ekranlar birbirini tutmuyor.
- **Y4 · P1:** Önceki yılların bitişleri takvimde ve panoda görünmüyor. 1 Ocak'ta 2026'nın tamamı takvimden "kaybolur".
- **Y5 · P1 · Wrapped "Hikâyende paylaş" bir buton değil.**
  - Kodda düz bir `View` ([wrapped.tsx:354](src/app/wrapped.tsx:354), kodda doğrulandı).
  - Dokunma arkadaki katmana gidiyor; son kartta bu Wrapped'i kapatıyor.
  - Hiçbir platformda görsel üretilmiyor.
- **Y6 · P1:** Zamanlayıcı kullanmadan kitap bitiren kullanıcıya Wrapped sıfırlarla dolu bir hikâye anlatıyor:
  - "0 sayfa çevirdin"
  - "0 saat ≈ 0 film"
  - "En yoğun ay: Ocak — 0 sayfa"
  - "Pazartesi günleri senindi"
- **Y7 · P1:** Wrapped her zaman içinde bulunulan yılı gösteriyor.
  - İstatistik'te "2025 Wrapped" linki 2026'yı açıyor.
  - Ocak'ta, herkesin paylaşmak istediği 2026 Wrapped'ine ulaşılamıyor.

### P2
- **Y8:** Uygulama öne gelince kitaplık yeniden çekilmiyor. Webde okunan gün telefonda görünmüyor; hatırlatma yine de geliyor.
- **Y9:** Takvim ve pano kitaplık değişince yeniden çizilmiyor. Widget'tan soğuk açılışta takvim boş kalıyor.
- **Y10:** Yer imi düzeltmesi sayfaları ikiye katlıyor (L9 ile aynı). Oturum silinemiyor.
- **Y11:** Durum menüsünden "Okudum" denince kalan sayfalar hiç kaydedilmiyor; o gün boyanmıyor.
- **Y12:** Yeniden okuma ya da yanlışlıkla yapılan durum değişikliği eski bitişi siliyor (L8 ile aynı).
- **Y13:** Ayın tablosu seçimi cihaz başına tutuluyor, hesaba göre değil.
- **Y14:** Kitap silinince tablo, kitabın türüne göre farklı davranıyor. Elle eklenen kitap silinince boyanmış parçalar kayboluyor, tamamlanmış tablo geri gidebiliyor.
- **Y15:** Hatırlatıcı, dün bitmiş bir seri için "serin bugün sönmesin" diyor.
- **Y16:** Hatırlatıcının cihaz/hesap ayrımı (A15 ile aynı).
- **Y17:** Unutulan ya da geceyarısını aşan oturum doğru güne yazılamıyor. 23:30'da başlayıp 00:40'ta biten oturum yeni güne sayılıyor; dün sönmüş görünüyor.
- **Y18:** "Sayfa" iki anlamda kullanılıyor. Pul ve istatistik ekranlarında bitirilen kitapların toplam uzunluğu, profilde loglanan sayfalar (web'de görüldü: 50 ve 186).
- **Y19:** Takvimde kitap bitirilen gün "Bu gün okuma yok. Mum söndü" yazıyor. Bugünün hücresinde "söndü" demek de yanlış, gün bitmedi.
- **Y20–Y24 · A11y:**
  - Wrapped 6 sn'de bir otomatik ilerliyor ve durdurulamıyor.
  - Hafta mumlarının erişilebilir durumu yok.
  - iOS widget'larında etiket yok.
  - Ay grafiğinde yalnızca etiketli günler okunuyor.
  - Polaroid'lerde kitap adı yok.

### P3
- Tek kitap bitirilince Wrapped aynı kitabı hem en uzun hem en kısa gösteriyor: "Arada tam 0 sayfa var."
- Herkesin tek kitabı varsa "Yılın yazarı" rastgele seçiliyor.
- Sayfa sayısı bilinmeyen kitap 240 sayılıyor (L6 ile aynı).
- 00:00 hatırlatma saati yeniden başlatınca 21:00'e dönüyor.
- Hiç süre geçmeden kaydedilen oturum okuma günü sayılıyor.
- İstatistik'te "Bu dönem boş geçmiş" yazısı "3 saat · 4 gün okudun" kutucuklarının altında çıkabiliyor.
- Yeni kullanıcıya "Mum söndü" deniyor.
- Widget serisi yaklaşık 120 günle sınırlı. Uygulama bir aydan uzun açılmazsa widget eski ayın tuvalini gösteriyor.
- Performans:
  - Okuma günlüğü her render'da defalarca baştan hesaplanıyor.
  - `usePaintings` her render'da yeni fonksiyon döndürüyor.
- Takvim ve pano hesap açılmadan önceki aylara kadar sınırsız geriye gidebiliyor.
- Ortalama puan İstatistik ve Puanlar ekranında farklı tanımla hesaplanıyor (W9 ile aynı).

---

## 8. Ortak temalar

1. **Hata = "İnternetini kontrol et".** Hesap, kitaplık, akış ve kulüplerde her hata ağ hatası gibi gösteriliyor. Silinmiş içerik, yetki ve çakışma durumları için ayrı mesaj gerekli.
2. **Yükleme durumu boş durum gibi görünüyor.** Raf, akış, kulüp, kişiler, kitap ve gönderi deep link'lerinde veri gelmeden "yok / boş / silinmiş" yazıyor.
3. **Veri tek kaynaktan gelmiyor.** "Sayfa", "bitirilen kitap", "ortalama puan" ve "bugün" ekrana göre farklı hesaplanıyor. Bu hesaplar tek bir seçici katmanda toplanmalı.
4. **Senkronizasyon modeli zayıf.** Yazmalar bellekte kuyrukta bekliyor, okuma yalnızca girişte yapılıyor, öne gelince yenileme yok, tüm satır üzerine yazılıyor. İki cihazlı ve çevrimdışı kullanım veri kaybettiriyor.
5. **Vaat edilen ama çalışmayan özellikler.** Bildirim anahtarları, Goodreads, Wrapped paylaşımı, "Birlikte oku", şehir listesi, spoiler korumalı okuma notu.
6. **Hesaba değil cihaza bağlı durum.** Profil önbelleği, tablo seçimi, toz, onboarding, hatırlatıcı izni ve saati.
7. **Moderasyon ve gizlilik.** Şikayet ve engelleme yok, herkese açık okuma verisi, silinmeyen fotoğraflar, kurucunun silme yetkisi yok.

## 9. Sağlam bulunan kısımlar

- **Yetkilendirme:** Admin fonksiyonları sunucuda `is_admin()` ile korunuyor. Normal kullanıcı `/admin`'e gelince düzgün bir "yöneticiler için" ekranı görüyor.
- **Kulüp yetkileri:** Üye olmayan kişi id tahmin ederek veri okuyamıyor. Katılma yalnızca geçerli kodla oluyor; rol yükseltilemiyor.
- **Sohbet temelleri:** Mesajlar çift gelmiyor, sıralama doğru, web'de Enter iki kez göndermiyor, spoiler mühürleri tutarlı.
- **Tarih hesapları:** Yerel tarih doğru kullanılıyor; saat dilimi kayması yok. Hafta pazartesi başlıyor, artık yıl doğru. Ekranlarda sıfıra bölme ya da NaN yok.
- **Doğrulama sınırları:** Elle ekleme, uzunluk sınırları (DB ile aynı), sayfa ve puan aralıkları doğru.
- **Kırpma ve izinler:** Kırpma akışında vazgeçme temiz çalışıyor. Kamera izni reddedilince ya da kamera yoksa doğru davranılıyor.
- **Önbellekler:** Kitaplık, akış, kulüp ve istek listesi önbellekleri kullanıcıya göre ayrılmış ve çıkışta temizleniyor. Profil önbelleği hariç.
- **Onboarding:** "Geç" var, ayarlardan tekrar izlenebiliyor, sonunda gerçek bir ilk adıma götürüyor.
- **Onaylar:** `confirm()` uygulamanın kendi diyaloğu olduğu için web'de de çalışıyor.

## 10. Önerilen sıra

1. **Mağaza engelleri:** S1 şikayet/engelle/koşullar, gizlilik politikası linki, S2 RLS sıkılaştırma, A1 CORS, A2 profil sızıntısı.
2. **Veri doğruluğu (Wrapped sezonu öncesi):** L5/Y1 bitiş tarihi, Y2 donmuş tarih, Y3/Y4 bitiş sayımı, Y5–Y7 Wrapped, L2 boş raf hatası.
3. **Senkron ve çevrimdışı:** L1, L3, L4, Y8.
4. **Dürüstlük temizliği:** sahte veriyi ve çalışmayan anahtar/butonları gizle (L7, A12, A13, S10, S5).
5. **Türkçe büyük harf (W1):** küçük bir değişiklik, her ekranda görünüyor; hemen yapılabilir.
6. **Kulüp yönetimi:** K1–K4, sonra P2/P3 cilası.
