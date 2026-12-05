# Kitap kafe — görsel tarifleri

Kulüp okuma odası için yapay zekâ görsel tarifleri. Tarz: **sıcak ışıklı, yumuşak 3D izometrik**.

Tarifler İngilizce, çünkü görsel araçları İngilizce tarifle daha tutarlı sonuç veriyor. Açıklamalar Türkçe.

## Şu anki durum (2026-12-06)

Bu dosyanın geri kalanı denemelerin sırasıyla kaydı. Bugün uygulamada kullanılan yöntem şu:

- **Kafe tek görsel.** Gemini'de üretildi, ortadaki masalar bilerek **sandalyesiz**: `kafe/kafe-masali-v2.jpg`. Eşyaları tek tek üretip kodla dizmek (bölüm 4) denendi ve bırakıldı: ışık ve ölçek tutmuyor.
- **Okurlar ayrı görseller**, gri kıyafetle üretilip scriptle 5 renge boyanıyor. Her poz kendi oturağıyla geliyor (sandalye, koltuk).
- **Yeni poz üretmenin tutan yolu:** Yeni bir sohbet aç, var olan karakter görselini ekle ve "Edit this image…" diye düzenlet. Sıfırdan çizdirince ya da uzun sohbette Gemini karakteri kaybediyor.
- Arka plan Mac'in "arka planı kaldır" özelliğiyle siliniyor, o yüzden hep **düz beyaz arka plan** isteniyor.

### Üretilmiş pozlar

| Poz | Kaynak görsel |
| --- | --- |
| Kız, sandalyede yandan | `kafe/karakter-deneme-v3.webp` |
| Erkek, sandalyede yandan | `kafe/karakter-erkek-v1.png` |
| Kız, sandalyede bize dönük | `kafe/karakter-karsidan-v1.jpg` |
| Kız, yeşil koltukta | `kafe/karakter-koltuk-v1.jpg` |

### Sıradaki pozlar

Her biri için yeni bir Gemini sohbeti aç, belirtilen görseli ekle, tarifi yapıştır.

**Kız, taburede** (ek: `kafe/karakter-deneme-v3.webp`):

```text
Edit this image. Keep the exact same girl, face, hair, earrings, clothes, soft 3D style and the same high camera angle. Only replace her chair with a round wooden bar stool with four legs and a footrest ring: she sits on the stool facing the lower right like now, her feet resting on the ring, reading her open book. Plain pure white background, no floor, no shadow, no text.
```

**Erkek, sandalyede bize dönük** (ek: `kafe/karakter-erkek-v1.png`):

```text
Edit this image. Keep the exact same young man, face, hair, clothes, chair and soft 3D style, and the same camera height. Only rotate him together with his chair about 45 degrees to the left, so that he now faces straight toward the bottom of the image, toward the viewer: the chair's backrest directly behind him, his knees pointing down toward us, the open book held up in front of his chest. Plain pure white background, no floor, no shadow, no text.
```

**Erkek, yeşil koltukta** (ekler: önce `kafe/karakter-erkek-v1.png`, sonra `kafe/karakter-koltuk-v1.jpg`):

```text
Edit the first image. Keep the exact same young man, face, hair, clothes and soft 3D style, and the same high camera angle. Replace his chair with the green velvet armchair from the second image, and seat him in it the way the girl sits there: deep and cosy, legs crossed on the seat, reading his open book, facing the lower right. Only him and the armchair, plain pure white background, no floor, no shadow, no text.
```

## Nerede üretilir

1. **Araç seçimi:** Kafe arka planı tarifini ChatGPT ve Midjourney'de dene, tarzı hangisi daha iyi tutturuyorsa onunla devam et.
   - **ChatGPT (görsel üretimi):** Başlaması en kolay olan. Görsel yükleyip "aynısını akşam yap" gibi düzenlemelerde iyi, şeffaf arka planlı PNG de verebiliyor.
   - **Midjourney:** Tutarlı seri üretmek için en güçlü seçenek. Kafe görselini `--sref` ile stil referansı yaparsın, bütün karakterler ve eşyalar ona benzer.
2. **Seçtikten sonra hep o araç.** Aşağıdaki 2. kural bu yüzden var.
3. **Sonra, gerekirse:** 15–30 onaylı görsel biriktiğinde Scenario veya Leonardo'da kendi stil modelini eğitebilirsin. Yeni karakter ve eşya eklemek o zaman çok tutarlı olur.
4. **Lisans:** Ücretli planlarda ticari kullanım genelde serbest, ama seçtiğin aracın şartlarını kontrol et.

**Ücretsiz başlamak için:** Deneme aşamasında Google Gemini ve ChatGPT'nin ücretsiz sürümleri yeter (günlük üretim sınırı var). Sınırsız ve ücretsiz istersen Mac'te Draw Things uygulamasıyla görseller bilgisayarında üretilir, ama kurulumu ve ayarı daha uğraştırıcı. Bazı ücretsiz planlar görselleri herkese açık yapıyor ya da ticari kullanımı yasaklıyor. Uygulamaya girecek son görsellerden önce şartları kontrol et.

## Altın kurallar

1. **Stil tarifini hiç değiştirme.** Her görselde aşağıdaki stil tarifini harfi harfine kullan. Tutarlılığın %80'i buradan geliyor.
2. **Hep aynı araç.** İki farklı araçta üretilen görseller asla tam uyuşmaz.
3. **Önce kafe, sonra her şey.** Kafeyi ürettikten sonra aracın "stil referansı" özelliğine kafe görselini ver. Karakterleri ve eşyaları ona bakarak üret.
4. **Başkasının çizimini referans verme.** Örnek olarak bulduğumuz izometrik ofis görseli başkasının işi. Ticari bir uygulamada onu stil referansı olarak yüklemek riskli. Tarzı kelimelerle anlatıyoruz, referans olarak sadece kendi ürettiğimiz görselleri kullanıyoruz.
5. **Her tariften 4 deneme üret, en iyisini seç**, sonra 2–4 kat büyüt (upscale).

---

## 1. Stil tarifi (her tarifin sonuna ekle)

```text
Soft 3D isometric illustration, clay-like matte materials, rounded simple shapes with gentle bevels, true isometric camera from the upper left, warm cozy lighting, soft ambient occlusion, soft diffuse shadows, muted warm palette of deep forest green, walnut brown, cream, terracotta and mustard accents, clean and minimal, cute and calm, high detail, no text, no logos, no watermark
```

Olumsuz tarif (aracın destekliyorsa):

```text
photorealistic, harsh shadows, neon colors, fisheye, perspective distortion, text, letters, logo, watermark, cluttered, dark gloomy, people (for background only)
```

---

## 2. Kafe arka planı (boş, insansız)

Bu görsel her şeyin referansı olacak. En çok burada uğraş.

```text
A cozy book café interior seen from above, wide floor plan with clearly separated zones: a corner with deep green velvet armchairs and a round wooden coffee table, one long wooden communal table with simple wooden chairs, a window bar with stools along large glass windows, a sunlit lounge area with soft sofas and cushions, and a wooden coffee counter with a pastry display. Tall walnut bookshelves full of colorful books along the walls, patterned cement tile floor with a few rugs, hanging warm lamps, potted plants. All seats are empty, no people. Late afternoon sunlight coming through the windows.
```

- **En-boy oranı:** Aracın izin verdiği en geniş oran (21:9 ya da 16:9). Sonra 4 kat büyüt.
- **Akşam versiyonu:** Aynı görseli aracın "düzenle" veya "varyasyon" özelliğiyle şu cümleyle tekrar üret:
  `Same scene at night, lamps glowing warm, dark blue sky outside the windows.`
  Sıfırdan üretme, yoksa mobilyalar yer değiştirir.

### 2b. Telefona göre büyük kafe (dikey, uzaktan)

İlk kafe yatay ve yakından çekilmiş. Dikey telefonda ekranı doldurunca çok yakın duruyor, karakterler ekranda kocaman görünüyor. Kafe ekranı tam doldursun ve karakterler küçük görünsün diye kafenin **daha uzaktan, daha geniş bir alanı** gösteren dikey bir versiyonu lazım.

Gemini'de: [kafe/kafe-gunduz-v1.webp](kafe/kafe-gunduz-v1.webp) görselini ekle, en-boy oranı seçeneği varsa 9:16 seç, şunu yapıştır:

```text
Use the attached image as the reference: it is my book café. Create a new image of the same café, zoomed out, as a tall portrait image (9:16) for a phone screen. Keep the same soft 3D isometric style, the same camera angle, the same warm late afternoon light and the same palette.

Show the café from further away, so every piece of furniture appears about half its current size, and extend the café above and below the current view with more rooms of the same café: a cozy reading nook with a fireplace and two armchairs, a second long wooden table with simple wooden chairs with green seat cushions, more round café tables with two chairs each, a window seat with cushions, and the entrance with a glass door, a coat rack and a small welcome mat. Keep the existing areas (green velvet armchairs, long table, window bar, sofa lounge, coffee counter with pastries) recognizable.

Many empty chairs spread around the whole café, all seats empty, no people. No text, no logos, no watermark.
```

Kontrol: Yuvarlak masaların sandalyeleri hâlâ [kafe/aci-referansi.png](kafe/aci-referansi.png)'deki açıda mı? Karakterleri bu sandalyelere oturtacağız.

### 2c. Tek oda, ekranın tepesinden dibine (seçilen yön)

2b'deki üç katlı kafe fazla karışık durdu. İstenen: **tek bir oda**, ekranın en üstünden en altına uzanıyor. En üstte kütüphane duvarı, altında açık, ferah bir zemin. Gemini'de iki görsel ekle: [kafe/kafe-gunduz-v1.webp](kafe/kafe-gunduz-v1.webp) (tarz) ve [kafe/aci-referansi.png](kafe/aci-referansi.png) (sandalye ve açı). En-boy oranı 9:16.

```text
Use the attached images only as a reference for the art style, the warm lighting, the colors, the camera angle and the wooden chairs with green seat cushions.

Create ONE single cozy book café room as a tall portrait image (9:16) for a phone screen. The room fills the whole image from edge to edge, with no empty dark areas around it.

Layout from the top of the image to the bottom:
- At the very top: the back wall is a tall library wall, floor-to-ceiling walnut bookshelves full of colorful books, a rolling ladder and two warm wall lamps.
- Below it, the floor of the same room runs all the way down to the bottom of the image: one open, calm space with a patterned tile floor and a few rugs.
- A big window on one side lets warm afternoon light fall across the floor. A small wooden coffee counter stands on the other side.
- Spread across the floor, with plenty of space between them: four or five small round wooden tables, each with two wooden chairs with green seat cushions, one long wooden reading table, a corner with two green velvet armchairs, and a few plants.

Keep it simple, clean and uncluttered: one room only, no other rooms, no inner walls, no second floor, no cut-away walls. All seats empty, no people. No text, no logos, no watermark.
```

Kontrol: Tek oda mı? Ekranın kenarlarına kadar dolu mu? Sandalyeler aci-referansi.png'deki açıda mı?

---

## 3. Deneme karakteri

Önce **tek bir karakterle** deneyelim: katmanlara temiz ayrılıyor mu, renkler güzel oturuyor mu?

Saç, kazak ve pantolon bilerek **gri ve nötr** istendi. Script bunları sonra istediğimiz renge boyayacak, gri kaynaktan boyamak çok daha temiz sonuç veriyor.

```text
One cute character sitting on a simple wooden café chair, reading an open book held in both hands, slightly chibi proportions with a slightly larger head, face clearly visible and turned three-quarters toward the camera, simple friendly face with clearly visible round eyes with light gray irises and softly visible pale lips. Shoulder-length hair in plain light gray, plain light gray knit sweater, plain mid gray trousers, brown shoes. Each clothing piece is a single flat color with no patterns, so the hair, sweater and trousers are clearly separated from each other. Isolated on a plain pure white background, full body, centered.
```

- **Stil referansı:** Kafe arka planını ver.
- **Kontrol et:** Karakterin açısı kafedeki sandalyelerle aynı mı? Kafenin içine koyunca büyüklüğü doğru görünüyor mu?
- **Şeffaf arka plan:** Araç destekliyorsa iste. Desteklemiyorsa beyaz arka planı sonra sildiririz.

### Açı düzeltme (kafeye oturmuyorsa)

Sayıyla verilen açıyı ("35 derece") araçlar pek dinlemiyor. Bu yüzden kafeden kesilmiş bir sandalyeyi gösteriyoruz: [kafe/aci-referansi.png](kafe/aci-referansi.png). Bu görseli ve karakter görselini birlikte yükle:

```text
I'm attaching two images. The first is a crop from my café scene: look at the chair on the LEFT with the green cushion. The second is my character.

Draw my character sitting on that exact left chair (same wooden chair with the green seat cushion), seen from exactly the same high camera angle as that chair. We look down on her from above: the green seat cushion should be clearly visible from the top, we see the top of her head and her shoulders from above, her lap and the open book are seen from above, and her legs and feet look a bit shorter because of the high angle. She faces the right side of the image, toward where the table would be.

Keep her exact face, hairstyle, earrings, pose and soft 3D style. Medium gray hair, very light gray sweater, dark charcoal gray trousers, light gray irises, brown loafers.

Plain pure white background, only her and the chair, no table, no floor, no shadow on the ground, no text.
```

Kontrol: Sonuçta minderin üstü, aci-referansi.png'deki sol sandalye kadar görünüyor mu?

### Farklı karakterler (deneme tutarsa)

Aynı tarifi kullan, sadece şu kısmı değiştir. Ten rengi, yüz ve saç modeli karakterden karaktere değişsin. Kıyafet tarifi hep aynı kalsın.

```text
... simple friendly face, [warm brown skin / light skin with freckles / deep dark skin / olive skin], [curly short hair / long straight hair / hair in a bun / buzz cut / wavy bob] in plain light gray, ...
```

Hedef: ilk sürüm için 12 karakter. Farklı ten renkleri, yaşlar, saç modelleri; gözlüklü olanlar da olsun.

---

## 4. Parça parça kafe (seçilen yön, 2026-12-05)

Tek görselle yapılan kafeler ya çok yakın ya da çok karışık durdu. Yeni yol: oda **eşya eşya** üretilir, kodla bir zemine dizilir. Böylece oda bugünkünün 3 katı büyüklükte olur, her şey 3 kat küçük görünür. Zemin ve duvarları kod çizer, görsel sadece eşyalar için gerekiyor.

**Her eşyada geçerli kurallar:**
- Gemini'de her seferinde iki görsel ekle: [kafe/kafe-gunduz-v1.webp](kafe/kafe-gunduz-v1.webp) (tarz ve ışık) ve [kafe/karakter-deneme-v3.webp](kafe/karakter-deneme-v3.webp) (açı ve sandalye).
- Her tariften sonra çıkanı bana getir. Önce **4a** ve **4b**'yi yapalım: onlar tutarsa geri kalanı aynı yoldan gider.
- Arka plan düz beyaz kalsın, arka planı Mac'in özelliğiyle sileceğiz. Gölgeleri kod ekleyecek.

Her tarifin sonuna şunu ekle:

```text
Match the attached images exactly: same soft 3D isometric style, same camera angle (high, looking down from the upper left, exactly like the chair the character sits on), same warm light from the upper left, same palette of walnut wood, deep green, cream, terracotta and mustard. One single object only, centered, isolated on a plain pure white background, no floor, no shadow on the ground, no people, no text.
```

**Sırtı dönük okur yok:** Sandalyeleri kod yerleştirecek ve sadece oturanın yüzü kameraya dönük olacak yerlere koyacak. Yuvarlak masada iki yan (biri sağa, biri aynalanıp sola bakar). Uzun masada sadece arka taraf (oturanlar kameraya doğru bakar), ön tarafa sandalye konmaz. Bu yüzden masaları sandalyesiz istiyoruz.

### 4a. Boş sandalye (en önemlisi)

Karakterin oturduğu sandalyenin aynısı, boş hali. Biri oturunca kod bu sandalyeyi karakterli olanla değiştirecek.

```text
The exact same wooden chair with a green seat cushion that the character in the second image sits on, but empty: same shape, same wood, same cushion, same direction (the backrest on the left, the seat facing right), same camera angle.
```

### 4b. Yuvarlak kafe masası

```text
A small round wooden café table on a single pedestal leg, the same wood as the chair, with a tiny vase of white flowers and a small stack of two books on top.
```

### 4c. Uzun okuma masası

```text
A long rectangular wooden reading table for eight people, its long side running diagonally from the upper left to the lower right like the floor lines of an isometric room, with two small brass reading lamps and a vase of flowers on top. No chairs.
```

### 4d. Kitaplık

```text
A tall walnut bookshelf full of colorful books, standing against a wall that runs diagonally from the lower left to the upper right, so its front faces the lower right, with a few small plants and ornaments between the books.
```

### 4e. Kahve tezgâhı

```text
A wooden coffee counter with an espresso machine, a row of cups, glass jars and a small glass display of croissants and pastries, its long front facing the lower right.
```

### 4f. Küçük eşyalar (her biri ayrı)

```text
A single [OBJECT].
```

`[OBJECT]` yerine sırayla:
- `green velvet armchair facing the lower right`
- `large potted plant with big leaves in a cream pot`
- `small potted plant`
- `brass floor lamp with a warm cream shade`
- `round woven jute rug, seen flat on the floor`
- `rectangular red and cream patterned rug, seen flat on the floor`

### 4g. Cozy kahve dükkânı eşya listesi (2026-12-05)

İlk parça parça oda fazla sade kaldı. Hedef: Gemini'nin yaptığı minyatür cozy kahve dükkânı ([kafe/hedef-cozy-kafe.webp](kafe/hedef-cozy-kafe.webp)): kahve barı, şömine köşesi, cam kenarı tabureler, büyük ortak masa, kanepe ve koltuklar, halılar, bitkiler, sarkıt lambalar.

Kodun yapacakları (görsel gerekmez): elmas biçimli oda ve kesik ön duvarlar, krem sıva + yeşil duvar, desenli karo zemin, duvar boyunca ışık zinciri, camdan düşen ışık.

Gemini'de **sandalye, masa ve kitaplığın olduğu sohbette** devam et, her eşyayı tek tek iste. Her mesaj şu kalıpta:

```text
Great. Now draw [EŞYA], in exactly the same soft 3D style, camera angle and warm light as the chair, table and bookshelf. One single object, centered on a plain pure white background, no floor, no shadow, no people, no text.
```

`[EŞYA]` yerine sırayla (her biri ayrı mesaj):

1. `a coffee bar counter: a long wooden counter with an espresso machine, a coffee grinder, a row of cups, glass jars and a curved glass display of croissants and pastries, standing against a wall like the bookshelf, so its front faces the lower right`
2. `a big communal wooden table for eight people, its long sides running from the lower left to the upper right like the bookshelf, with three tiny potted plants down the middle, no chairs`
3. `a rectangular rug with a red, cream and green Persian pattern, lying flat on the floor, its long sides running from the lower left to the upper right like the bookshelf`
4. `a round woven jute rug lying flat on the floor`
5. `a cream three-seat sofa with green, terracotta and mustard cushions, its front facing the lower right`
6. `a green velvet armchair facing the lower right`
7. `a low round wooden coffee table with a cup of coffee and a small book on it`
8. `a large leafy plant in a cream ceramic pot`
9. `a small potted plant on a little wooden stool`
10. `a brick fireplace with a warm fire and a wooden mantel with candles and a small plant, standing against a wall like the bookshelf, so its front faces the lower right`
11. `a tall window with a wooden frame and warm sunlight, set in a wall like the bookshelf, so it faces the lower right, showing green trees outside`
12. `a wooden window bar: a narrow wooden ledge with three round wooden bar stools, its long side running from the lower left to the upper right like the bookshelf`
13. `a warm glowing pendant lamp hanging from a short cord, seen from slightly above`
14. `a floating wooden wall shelf with small plants, jars and a few books, on a wall like the bookshelf, facing the lower right`
15. `a wooden double door with glass panes and a small doormat in front of it, set in a wall that runs from the upper left to the lower right, so the door faces the lower left`

---

## 5. Masa eşyaları

Her eşya ayrı ayrı, tek başına. Hepsinde aynı kalıp:

```text
A single [OBJECT], isolated on a plain pure white background, same isometric angle as a café table seen from above, small and cute.
```

İlk set için `[OBJECT]` yerine:

- `ceramic mug of tea with a little steam`
- `cup of coffee with latte art on a saucer`
- `slice of cake on a small plate`
- `small lit candle in a glass`
- `tiny potted succulent`
- `orange cat curled up asleep`
- `folded knit blanket`
- `stack of three books`
- `small reading lamp, switched on`

**Stil referansı:** Kafe arka planını ver.

---

## Denemeden sonra

Deneme karakterini ve kafeyi ürettikten sonra bana getir. Şunlara birlikte bakarız:

1. Karakterin saç, kazak, pantolon, göz ve dudak bölgeleri temiz ayrılıyor mu?
2. Gri kaynaktan boyanınca renkler nasıl duruyor? (Boyama scriptini o zaman yazarız.)
3. Karakter kafenin içinde doğru ölçekte ve doğru açıda duruyor mu?

**Henüz karar verilmeyen bir konu:** Koltuk, tabure ve kanepede oturan karakterlerin pozları farklı olacak. İlk denemede tek bir sandalye pozuyla başlıyoruz. Diğer oturma türlerini deneme tutarsa konuşuruz.
