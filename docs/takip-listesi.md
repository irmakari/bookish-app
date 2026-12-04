# Takip listesi

Şu anki adımın kapsamı dışında kalan, ama unutulmaması gereken işler. Her madde nerede bulunduğunu ve neden önemli olduğunu söyler. İş yapılınca madde silinir.

## Veri ve senkron

- **Akış en son 100 gönderiyle sınırlı, sayfalama yok.**
  - Yer: `feedStore.ts`, `posts` sorgusu, `.limit(100)`.
  - Etki: kullanıcı sayısı arttıkça "Takip" filtresi, takip edilenlerin eski gönderilerini hiç göstermiyor.

## Performans

- **Bookcase `memo` kullanmıyor.** Raf sekmesi her kitaplık ya da akış değişikliğinde tüm rafı, kitap sırtlarını ve süsleri yeniden çiziyor ([Bookcase.tsx](../src/features/shelf/Bookcase.tsx)). Mum artık aynı nesneyi döndürüyor (`readingCandle()`), bu yüzden `memo` eklenince fayda sağlar.
- **Sonsuz animasyonlar.** Kedi ve mum animasyonları ekran görünmezken de çalışıyor. Düzenleme tepsisi 17 süsü canlı çiziyor.

## Gizlilik ve güvenlik

Ayrıntılar ve öneriler: [rls-onerisi.md](rls-onerisi.md).

- **Katalogda ilk yazma (W3).** Aramadan gelen bir kitabın katalog satırını ilk ekleyen kişi, başlığı ya da yazarı yanlış girebilir. RLS düzeltmesi sonradan değiştirmeyi engelliyor, ama bu ilk yazmayı engellemiyor. Kesin çözüm: arama sonuçlarının katalog satırını `book-search` edge function'ı servis rolüyle, kaynaktan yeniden çekerek yazar; istemcinin `isbn-`, `gb-` ve `ol-` id'leri eklemesi kapatılır.
- **Engelleme ve şikayet yok** (App Store 1.2). Gönderi, yorum, post-it ve kulüp sohbetinde gerekli.
