# Yasal sayfalar ve destek

bookishapp.online için hazırlanan metinler. Her sayfanın Türkçesi ve İngilizcesi var.

| Sayfa | Türkçe | İngilizce | Önerilen adres |
|---|---|---|---|
| Gizlilik Politikası | `gizlilik-politikasi.tr.md` | `privacy-policy.en.md` | `/gizlilik-politikasi`, `/en/privacy-policy` |
| Kullanım Koşulları | `kullanim-kosullari.tr.md` | `terms-of-use.en.md` | `/kullanim-kosullari`, `/en/terms-of-use` |
| Destek | `destek.tr.md` | `support.en.md` | `/destek`, `/en/support` |

Metinlerdeki iç bağlantılar (`gizlilik-politikasi`, `privacy-policy` vb.) bu adreslere göre yazıldı. Site başka adresler kullanırsa bağlantıları da güncelle.

## Doldurulanlar (2026-12-07)

- Veri sorumlusu: Irmak Arı.
- Adres: yalnızca "İstanbul, Türkiye". KVKK tam adres istiyor. Avukata sorulacak, gerekirse bir iş adresi ya da sanal ofis adresiyle değiştirilecek.
- Supabase bölgesi: eu-central-1 (Frankfurt). Resend ise eu-west-1 (İrlanda).
- Tarih: 11 Aralık 2026 (gizlilik politikası; kullanım ölçümü, askıya alma ve silme ayrıntıları eklendi). Yayından önce metin değişirse tarih de güncellenmeli. **Web sitesindeki sayfalar da bu metinle güncellenmeli.**

## Karar ve kontrol gerektirenler

- **Yaş sınırı 13** olarak yazıldı. App Store'daki yaş derecelendirmesiyle uyumlu olmalı.
- **Şikâyetlere 24 saat içinde bakma sözü** Kullanım Koşulları'nın 3. maddesinde. Apple, kullanıcı içeriği olan uygulamalarda bunu bekliyor. Sözü tutabilecek bir düzen kur: admin ekranındaki şikâyetler ve bildirimler.
- **Yurt dışına aktarım (KVKK m. 9):** Supabase, Resend, Expo ve Apple'ın sunucuları Türkiye dışında. 2024 değişikliğinden sonra yurt dışına aktarım için ya standart sözleşme (imzalanıp 5 iş günü içinde Kurul'a bildirilmesi gerekir) ya da başka bir uygun güvence gerekiyor. Metin yalnızca "m. 9'a uygun yapılır" diyor. Bunun gerçekten yerine getirilmesi, gerekirse VERBİS kaydı ve metinlerin genel kontrolü için bir avukata danışılması iyi olur.
- **destek@bookishapp.online** adresinin çalışması gerekiyor: Cloudflare Email Routing ile kişisel e-postana yönlendirilecek.

## Metinlerin dayandığı gerçekler (kod değişirse güncelle)

- Yeni hesapların rafı `private` başlar. Notlar `shared = false` başlar. Listeler `private` başlar.
- Profil (ad, kullanıcı adı, tanıtım, şehir, fotoğraf, avatar, ex libris) ve gönderiler giriş yapmış herkese açık.
- Hesap silme (`delete-account` fonksiyonu) dosyaları ve tüm satırları siler. Ortak katalogdaki kitaplar kalır (`created_by` boşalır). Başkasının da kullandığı kapaklar kalır.
- Şikâyetler içeriğin bir kopyasını (`excerpt`) tutar. Şikâyet edilen kişi silinince `reported` boşalır ama kopya kalır.
- Bildirim kutusu 90 günden eski kayıtları siler.
- Kitap araması sunucudan (Google Books, Open Library) yapılır. Open Library kapakları telefondan doğrudan yüklenir.
- Üçüncü taraf analiz, reklam ya da takip aracı yok. Birinci taraf kullanım ölçümü var (`user_days`: açılan günler; `events`: shelf_full, shelf_swap, postit_limit, decor_limit, club_limit; `20261211030000_olcum.sql`, `src/lib/track.ts`). Kullanıcıya bağlı, takip için değil; App Store gizlilik etiketinde "Usage Data → Product Interaction → Analytics, Linked to You, Not used for tracking" olarak beyan edilir. Yeni bir olay adı ya da veri türü eklenirse politika ve etiket de güncellenmeli.
- Hesap silme `avatars`, `journal`, `planners` ve `covers` (başkası kullanmıyorsa) kovalarını temizler; çıkış ve silmede telefondaki `bookish.*` kopyaları silinir.
- Yönetici bir hesabı askıya alabilir (`public.suspensions` tablosu: kullanıcı, neden, tarih; hesap silinince kendiliğinden gider). Askıdaki hesabın içeriği başkalarına gösterilmez ve hesap yeni içerik paylaşamaz; bunu veritabanı uygular (`supabase/migrations/20261212010000_moderasyon.sql`).
