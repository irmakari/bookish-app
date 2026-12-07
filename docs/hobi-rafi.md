# Hobi rafı — plan taslağı

Durum: taslak, 2026-12-08. Açık sorular karara bağlandı (sondaki Kararlar). Onay gelmeden kod yazılmayacak. Onaylanınca [yol-haritasi.md](yol-haritasi.md)'ye taşınacak.

## Amaç

Sudoku, Murdle, Murdoku, çengel bulmaca gibi **basılı bulmaca kitapları** için ayrı bir raf. Kullanıcı her gün kaç bulmaca çözdüğünü ve kitapta nereye geldiğini tek dokunuşla kaydeder. "Brain breakfast" alışkanlığı olanları yakalamak ve uygulamaya her gün dönmeleri için küçük bir sebep vermek istiyoruz.

**Temel karar:** Bulmacalar okuma istatistiklerinden tamamen ayrı tutulur. Yıllık hedef, Wrapped, sayfa sayıları, seri, takvim, akıştaki "bitirdi" kartları ve meydan okumalar bunları saymaz.

## İlk sürümde neler var

1. **Hobi rafına ekleme**
   - Ekle sekmesinde ayrı bir "Bulmaca kitabı ekle" satırı (normal elle eklemede anahtar yok). Aramadan eklerken durum penceresinde "Bulmaca kitabı" seçeneği.
   - Açılınca iki alan çıkar: **tür** ve **kaç bulmaca var**.
   - Adında bulmaca kelimeleri geçen kitaplarda anahtar açık ve tür tahmin edilmiş gelir (bkz. Kararlar, 4).
   - Rafta duran bir kitap da kitap sayfasından hobi rafına taşınabilir, geri de alınabilir.
2. **Türler:** Sudoku · Çengel bulmaca · Kelime avı · Mantık / dedektif (Murdle, Murdoku…) · Kakuro · Diğer.
   - Türler marka adı değil, genel adlar. "Murdle" ve "Murdoku" yalnızca ipucu metninde örnek olarak geçer.
3. **Hobi rafı görünümü**
   - Raflar sekmesinde ana kitaplığın altında ayrı, sade bir raf.
   - Kitaplar kapağı öne bakacak şekilde durur (dergi standı gibi). Rafta sadece kapaklar var: altlarında sayı ya da ilerleme çizgisi yok. Bitmiş kitapta küçük bir damga olur.
   - Kapak: normal kitaplardaki gibi. Elle eklerken fotoğraf çekilip kırpılır (`add/manual`, `coverCrop`), aramadan gelenin kapağı hazır gelir, sonradan da kendi kopyanın fotoğrafı konabilir.
   - Yalnızca en az bir bulmaca kitabı varsa görünür. Sadece roman okuyanın ekranı değişmez.
4. **Bulmaca kartı**: kapağa dokununca aşağıdan açılır (kitap gibi açılıp kapanan defter yok)
   - Kapak, ad, tür etiketi.
   - **47 / 120** ve altında ilerleme çubuğu. İlerleme yalnızca burada görünür.
   - Büyük **+1** düğmesi. Basılı tutunca sayı seçilir (aynı anda 3 bulmaca girmek için).
   - "Bugün: 3" ve son 7 günün noktaları.
   - Geri al: yanlış dokunuşta −1.
5. **Küçük istatistik** (hobi rafının başlığında)
   - Bulmaca serisi (🔥 5 gün), bu hafta ve bu ay çözülen bulmaca sayısı.
   - Okuma serisinden ayrı tutulur ve ayrı görünür.
6. **Bitirme:** Son bulmaca çözülünce kitap "bitti" olur ve rafta küçük bir damga alır. Okuma istatistiklerine yine girmez.

## İlk sürümde neler yok (sonra)

- Bugünkü bulmaca sayısını gösteren widget. Native build gerektirdiği için okuma odası build'inden sonraya kalır.
- Akışta "bu hafta 20 sudoku" kartı ve arkadaşların bulmaca rafını görmesi.
- Wrapped'e ayrı bir "yılın bulmacaları" sayfası.
- Bulmaca başına süre ve zorluk kaydı.
- Wordle gibi dijital bulmacalar. Şimdilik sadece basılı kitaplar.

## Veri modeli

`books` herkesin ortak kataloğu ve bir kitabı yalnızca onu ekleyen düzenleyebiliyor. Bu yüzden "bu bir bulmaca kitabı" bilgisini kitaba değil, **okurun kendi kaydına** (`user_books`) koyuyoruz. Aynı kitap bir okurda hobi rafında, başka birinde normal rafta durabilir. Bulmaca sayısı da baskıya göre değiştiği için okurun kaydında durur.

```sql
-- user_books'a eklenecekler (geri uyumlu: varsayılanlarla eski satırlar değişmez)
alter table public.user_books
  add column hobby boolean not null default false,
  add column puzzle_kind text check (puzzle_kind in ('sudoku', 'crossword', 'wordsearch', 'logic', 'kakuro', 'other')),
  add column puzzles int check (puzzles between 1 and 5000);
-- page: çözülen bulmaca sayısı (sayfa değil). status: reading / tbr / read aynen kalır.

-- Günlük kayıt: kitap başına günde bir satır, +1'ler bunun üstüne eklenir.
create table public.puzzle_days (
  user_id uuid not null references auth.users on delete cascade,
  book_id text not null references public.books on delete cascade,
  day date not null default current_date,
  solved int not null default 0 check (solved between 0 and 500),
  primary key (user_id, book_id, day)
);
-- RLS: ilk sürümde yalnızca sahibi okur ve yazar. Paylaşım gelince M2 kurallarına göre açılır.
```

- Bulmacalar için `reading_sessions` **kullanılmıyor**. Böylece seri, takvim ve dakika istatistikleri hiç etkilenmiyor.
- Hesap silinince `on delete cascade` her şeyi siliyor. `delete-account` fonksiyonuna ayrıca bakılacak.
- Migration taslağı önce `docs/taslak/hobi_rafi.sql`'e yazılır ve `supabase/tests/run.sh` ile yerel veritabanında denenir. `db push`'u kullanıcı yapar.

## Okumadan ayırma: dokunulacak yerler

`libraryStore`'a `isHobby(entry)` yardımcısı ve okuma kitaplarını veren tek bir seçici eklenir. Aşağıdakiler bu seçiciyi kullanır:

| Yer | Neden |
|---|---|
| `src/data/readingLog.ts` | bitirmeler, Wrapped yılı (`yearInBooks`), takvim |
| `src/data/stats.ts`, `src/app/stats.tsx` | sayfa ve kitap sayıları |
| `src/app/goal.tsx` | yıllık hedef |
| `src/features/challenges/challengeStore.ts` | meydan okuma ilerlemesi |
| `src/app/(tabs)/profile.tsx` | profildeki sayılar |
| `src/app/(tabs)/feed.tsx`, `features/feed/*` | "bitirdi" ve ilerleme kartları |
| `src/features/widget/widgetSync.ts` | widget'ta "şu an okunan" bulmaca olmasın |
| `src/features/club/BookPicker.tsx` | kulüp kitabı seçerken çıkmasın |
| `src/features/shelf/Bookcase.tsx` | ana kitaplıkta durmasın, hobi rafında dursun |
| `src/app/share/card.tsx`, `wrapped.tsx` | paylaşım kartları |

Testler: `isHobby` filtresi için birim testi (`rated.test.ts` gibi) ve `puzzle_days` RLS'i için `supabase/tests` altında bir test.

## Eski sürümler

- Migration sadece ekleme yapıyor, eski uygulama yeni sütunları görmezden gelir.
- Eski sürümü kullanan biri hobi kitabını normal kitap gibi görür ve sayar. OTA'yı açınca düzelir.
- İlk sürüm native değişiklik istemiyor, OTA ile çıkabilir. Widget hariç.

## Sıra

1. ✅ Migration taslağı ve yerel testler (`docs/taslak/hobi_rafi.sql`, `supabase/tests/hobby.test.sql`).
2. ✅ `isHobby` ve `readingBooks()`; okuma günlüğü (hedef, Wrapped, seri, takvim, profil bunu kullanıyor), puanlar, meydan okumada kitap seçimi, widget, kulüp kitabı, çark, öneriler. Ana kitaplık ve sergi 4. adımda ayrıldı.
3. ✅ Ekleme akışı: Ekle sekmesinde ayrı "Bulmaca kitabı ekle" satırı (elle ekleme formu bulmaca modunda: sayfa yok, yazar isteğe bağlı, tür ve bulmaca sayısı var; normal elle eklemede anahtar yok); aramada ve kitap sayfasında durum penceresinden (`StatusSheet`) hobi rafına ekleme, düzenleme ve okuma rafına geri alma. Tür tahmini `guessPuzzleKind`.
4. ✅ Hobi rafı (`features/hobby/HobbyShelf.tsx`, ana kitaplığın altında, kapaklar önden) ve bulmaca kartı: sayı ve çubuk, +1, basılı tutunca +2/+3/+5/+10, geri al, bugün ve son 7 gün, Düzenle. Günler `features/hobby/puzzleStore.ts`'te (`puzzle_days`). Bulmaca kitabının kendi sayfası (`PuzzleBookPage`, `book/[id]` yerine): ajanda ekranı gibi renkli kartta kapak, tür, bulmaca sayısı, kalan ve durum (Çözüyorum / Çözeceğim / Çözdüm), altında aynı sayaç (`PuzzleCounter`). Bulmaca kitapları ana kitaplıktan, sergiden ve raf sıfırlamadan çıkar; okuma rafına geri alınınca kitaplığın sonuna eklenir.
5. ✅ Seri ve hafta/ay sayısı: hobi rafı başlığında sağda "5 günlük seri", altında "Bu hafta 23 · bu ay 61 bulmaca" (`puzzleTotals`, `solvedByDay`). Hafta pazartesiden başlar; bugün henüz çözülmediyse dünkü seri gün bitene kadar sayılır.
6. Çeviriler (`locales`, `src/i18n`).
7. Simülatörde deneme, sonra OTA.

## Kararlar (2026-12-08)

1. **İlerleme tek sayı:** Sadece çözülen bulmaca sayısı tutulur (47 / 120). "Kaçıncı bulmacadasın" ayrıca tutulmaz.
2. **Raf yeri:** Hobi rafı ana kitaplığın hemen altında durur. Ayrı sekme ya da geçiş düğmesi yok.
3. **Görünüm:** Yatık defter fikri bırakıldı (önden bakınca kapak görünmüyordu). Bulmaca kitapları kapağı öne bakacak şekilde durur ve rafta yalnızca kapak görünür. İlerleme çubuğu ve sayı, kapağa dokununca açılan kartta çıkar.
4. **Eklerken tahmin:** Adında "sudoku", "bulmaca", "çengel", "Murdle", "Murdoku", "kakuro", "crossword", "puzzle" gibi kelimeler geçen kitaplarda "Bulmaca kitabı" anahtarı açık gelir ve tür tahmin edilir. Kullanıcı istemezse kapatır.

Açık soru kalmadı. Sıradaki adım: 1. maddeden (migration taslağı) başlamak.
