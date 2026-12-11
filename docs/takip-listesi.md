# Takip listesi

Şu anki adımın kapsamı dışında kalan, ama unutulmaması gereken işler. Her madde nerede bulunduğunu ve neden önemli olduğunu söyler. İş yapılınca madde silinir.

## Performans

- **Düzenleme tepsisi 17 süsü canlı çiziyor.** Kediler tepside de nefes alıp kuyruk sallıyor; ekran görünmezken artık duruyorlar, ama tepsi açıkken hepsi birden çalışıyor.

## Gizlilik ve güvenlik

Ayrıntılar ve öneriler: [rls-onerisi.md](rls-onerisi.md).

- **Katalogda ilk yazma (W3), ikinci adım bekliyor.** Uygulama aramadan gelen kitapları artık `book-search` fonksiyonuyla kataloğa ekliyor; fonksiyon başlığı, yazarı ve sayfa sayısını kaynaktan kendisi okuyor. İstemcinin `isbn-`, `gb-` ve `ol-` id'li kitap eklemesini kapatan kural artık [taslak/kulup_ve_katalog_guvenligi.sql](taslak/kulup_ve_katalog_guvenligi.sql)'de (eski `katalog_ilk_yazma.sql`'in yerini aldı; ikisi aynı kuralı kurar, ikisini birden uygulamak zarar vermez). Fonksiyonu kullanan sürüm okurlara ulaşınca uygulanır.
- **Kapaktan sırt rengi.** Aramayla eklenen kitapların sırt rengi hâlâ id'den seçiliyor. Kitap kataloğa girince istemci rengini değiştiremediği için renk, eklemeden önce kapaktan hesaplanmalı.
