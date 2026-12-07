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
- Tarih: 7 Aralık 2026. Yayından önce metin değişirse tarih de güncellenmeli.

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
- Analiz, reklam ya da takip aracı yok. Uygulama yeni bir veri türü toplamaya başlarsa gizlilik politikası ve App Store'daki gizlilik etiketi de güncellenmeli.
