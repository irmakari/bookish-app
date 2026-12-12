# MVP ve Bookish Plus: mevcut kodla karşılaştırma ve plan

Durum: analiz, 2026-12-11. Kod değişikliği yapılmadı. Onay gelmeden kod veya migration yazılmayacak.
Kaynak: "Bookish — MVP ve Monetizasyon Ürün Kararları" dokümanı. Her madde kodda kontrol edildi; dosya yolları aşağıda.

---

## 0. Özet: en önemli 5 bulgu

1. **"3 yatay raf" kararı mevcut raf modeliyle doğrudan çelişiyordu; karar verildi (2026-12-11).** Bugün raf diye bir kayıt yok. Kitaplık tek bir sıralı liste (`shelf_layouts.entries`) ve raflar bu listenin ekran genişliğine göre satırlara akmasıyla oluşuyor; satır sayısı kitap sayısıyla büyüyor. **Karar:** "raf" = çizilen ahşap tahta. MVP'de kitaplık en fazla **3 tahta**. Sığmayan kitaplar silinmez, rafın altındaki **koliye** gider. Adlandırılmış raf bölümleri Plus'a kalır. Ayrıntı: 1.1 ve 1.1.1.
2. **Kulüplerde kişi başı limit ve arşiv yok.** _(Limit eklendi, arşivsiz: en fazla 2 kurma, 5 katılma; `docs/taslak/kulup_limiti.sql`, 2026-12-11.)_ Kulübün kendi kapasitesi (5/10/20/30) ve açık/davetli türü var. Ama bir kişinin kaç kulüp kurup kaçına katılabileceği hiç kontrol edilmiyor ve kulübün "aktif/arşiv" durumu yok.
3. **Post-it limiti dokümandan gevşek ve atlatılabilir.** _(Atlatma ve düzenlemede kayıp düzeltildi: `docs/taslak/postit_kotasi.sql`, 2026-12-11. Limit günde 10, aynı arkadaşa 3: `docs/taslak/postit_limiti.sql`.)_ Bugün günde 30. Sayım silinmemiş satırlar üzerinden yapıldığı için alıcı notu silince kota geri açılıyor. Not düzenleme "önce sil, sonra ekle" diye çalıştığı için limite takılan bir düzenlemede eski not kayboluyor.
4. **Monetizasyon için hiçbir altyapı yok, ölçüm altyapısı da yok.** Plan, yetki, satın alma tablosu yok, analitik SDK'sı yok. Kullanıcı aktivitesinde yalnızca "son görülme" var. Bu yüzden D1/D7/D30 retention geriye dönük hesaplanamıyor. Retention verisi toplanmaya ne kadar erken başlarsa o kadar iyi.
5. **Dekorasyonlarda kategori ve sahiplik kavramı yok.** *(Güncelleme: kategoriler eklendi. Tür limitleri duruyor, üstüne kategori limiti geldi: kediler 2, bitkiler 3, ışık 2, kahve-çay 3, vintage ve kırtasiye 3, duvar 2, mevsimlik 1. Toplam 10'dan 6'ya, mum 3'ten 2'ye indi. Tepsi kategorilere göre gruplu. Bilinmeyen dekor türü artık çizilmeden atlanıyor; [decorKinds.ts](../src/features/shelf/decorKinds.ts).)* 17 tür var ve hepsi herkese açık. Limitler tür bazında (bugün commit `396f9cf` ile yayında: türüne göre 1–3, en fazla 2 kedi, toplam 10). Dokümandaki 10 kategorinin 3'ü için hiç obje yok. "Mobilya" bir raf satırına fiziksel olarak sığmıyor.

---

## 1. Soruların cevapları

### 1.1. Mevcut raf sistemi bu kararları destekliyor mu? Raf sayısı dinamik mi?

**Hayır, desteklemiyor. Raf sayısı ne sabit ne de ayarlanabilir: raflar türetiliyor.**

- Veri: `shelf_layouts (user_id, entries jsonb)`, kullanıcı başına tek satır ([init.sql:129](../supabase/migrations/20261130000000_init.sql)).
- `entries` sıralı bir liste. Her öğe bir kitap id'si, `{decor}`, `{stack}`, `{painting}` veya `{break: true}` olabiliyor ([layout.ts](../src/features/shelf/layout.ts)).
- `place()` öğeleri soldan sağa diziyor. Satır dolunca yeni satıra geçiyor; `break` görünce de yeni satıra geçiyor. Satır sayısı `placed.count`, yani içerikten hesaplanıyor.
- Boşalan satır kendiliğinden kapanıyor (`shelfItems`, "a shelf only counts once something stands on it").
- Rafın adı, kimliği, sırası veya sahip olduğu kitaplar diye bir şey yok.

Bu yüzden dokümandaki şu maddelerin hiçbirinin bugün karşılığı yok: "rafı silince kitapları taşıma seçeneği", "3 raf limiti", "Plus'ta 8 raf".

Değerlendirilen seçenekler: adlandırılmış bölümler (Plus'a kaldı), yatay kayan 3 satır (elendi: sürükleme yeniden yazılırdı), raf dolunca eklemeyi durdurmak (elendi: "sınırsız kitap" ile çelişir).

#### 1.1.1. Karar: 3 tahta + koli (2026-12-11)

**Ürün davranışı**
- Kitaplık en fazla 3 tahta. Tahtaya kitap, yatırılmış kitap yığını, dekor ve ay tabloları konur; hepsi aynı yeri paylaşır.
- Kitaplık her zaman 3 tahta olarak çizilir; boş tahtalar da görünür (bugün boşalan tahta kapanıyor). Tahta eklemek veya silmek diye bir şey yok, bu yüzden dokümandaki "raf silinince kitaplar" kuralı MVP'de karşılık bulmaz.
- Kitaplıktaki her kitap ya rafta ya kolidedir. Koli, rafın altında duran bir kutu ("📦 Kolide 27 kitap"). Dokununca tüm kitaplar liste halinde açılır. Bu liste sıralanabilir ve durum filtresi (Okuyorum, Okuyacağım…) uygulanabilir.
- Koliden bir kitap rafa çıkarılabilir. Rafta yer yoksa kullanıcıdan raftaki bir kitabı koliye indirmesi istenir (ya da "şununla yer değiştir" seçeneği sunulur). Düzenleme modunda raftaki bir kitap koliye sürüklenebilir.
- Yeni eklenen kitap rafta yer varsa rafa, yoksa koliye gider ve kısa bir bilgi gösterilir ("Rafın dolu, kitabın koliye kondu"). Goodreads içe aktarma da aynı kurala uyar.
- Raftaki dekor ve tablo, kitaba yer bırakmaz. Bu yüzden dekor limitlerinin 3 tahtaya göre yeniden ayarlanması gerekir (bkz. 1.4).
- Kolideki kitaplar istatistiklerde, hedeflerde, Wrapped'de ve kulüplerde tamamen sayılır. Koli yalnızca "sergilenmiyor" demek.
- Arkadaşın kitaplığına bakan kişi koliyi de açabilir ve oradaki kitaba da post-it bırakabilir. Bunu öneriyorum, çünkü sunucu zaten buna izin veriyor: `private.on_shelf` `user_books`'a bakıyor, dizilime değil.

**Teknik olarak iyi haber: veri modeli koliyi zaten taşıyor.** Kitaplık (`user_books`) ile dizilim (`shelf_layouts.entries`) ayrı. "Kitaplıkta olup dizilimde olmayan kitap" = koli. Bu yüzden yeni bir tablo veya sütun gerekmez. Bugün bu durum yalnızca hiç oluşmadığı için görünmüyor: `setStatus` ve `unsetHobby` kitabı her seferinde rafa koyuyor ([libraryStore.ts:450](../src/features/library/libraryStore.ts), [:560](../src/features/library/libraryStore.ts)), `addBooksToShelf` de içe aktarmada hepsini ekliyor ([:842](../src/features/library/libraryStore.ts)).

**Dikkat edilmesi gerekenler**
- **Tahta sayısı telefon genişliğine bağlı.** Tablet kapalı (`supportsTablet: false`), ama telefonlar arasında bile fark var: 375 pt genişliğinde bir iPhone'da 3 tahtaya sığan dizilim, daha dar bir ekranda 4 tahtaya taşabilir. Arkadaşın rafına bakarken de aynı sorun çıkar. Öneri: raf, her telefonda **sabit bir mantıksal genişlikte** dizilsin ve ekrana göre ölçeklensin. Böylece herkes aynı 3 tahtayı aynı şekilde görür ve "sığıyor mu" sorusunun tek bir cevabı olur. Bugün `inner` ölçülen genişlikten hesaplanıyor ([Bookcase.tsx:290](../src/features/shelf/Bookcase.tsx)); değişiklik buraya ve `roomFor`'a gider.
- **Sürükle-bırak:** Bugün sürükleme sırasında altta boş bir yedek tahta açılıyor (`spare`). 3 tahta dolunca bu yedek tahta açılmamalı. Sona bırakılan şey ya sığmalı ya da koliye düşmeli.
- **`resetShelf`:** "Rafı baştan diz" bugün tüm kitapları rafa koyuyor. Bundan sonra yalnızca sığanları koymalı, kalanları koliye bırakmalı.
- **Eski uygulama sürümleri:** Eski sürüm, durumu değişen kitabı (ve "baştan diz"de tüm kitapları) yine rafa koyar ve 3 tahtayı aşabilir. Veri kaybı olmaz, yalnızca raf uzar. Yeni sürüm açıldığında taşanlar koliye iner. OTA ile hızlıca kapanacak bir durum.

**3 tahtadan fazlası olan mevcut kullanıcılar: karar (a), taşanlar koliye iner (2026-12-11).**
Kitapları asla silinmez. Değerlendirilen iki yol:
- **(a) Taşanlar koliye iner** (seçildi): İlk açılışta ilk 3 tahtanın içeriği aynen kalır; sonrakiler sırasıyla koliye iner. Bir kerelik bir bilgi gösterilir: "Rafına 3 tahta sığıyor, kalan 27 kitabın kolide." Kural herkes için aynı olur.
- (b) Dokunulmaz (elendi): Bugünkü uzun raf kalır, yalnızca yeni tahta açılamaz. Kural yeni kullanıcılara uygulanır ama tutarsız kalır: Plus gelince "8 tahta" bu kullanıcılar için anlamsızlaşır.

Ölçüm: Bu oranı görmek için önce kaç kullanıcının 3'ten fazla tahtası olduğuna bakılmalı. Bu, `shelf_layouts`'tan salt okunur bir sorguyla yaklaşık hesaplanabilir; sorguyu sen production'da çalıştırırsın.

**Plus'ta:** 8 tahta. Adlandırılmış bölümler de bir Plus kişiselleştirmesi olarak eklenebilir; bu, bölümleri ayrı bir `shelf_layouts.shelves` sütununda tutarak eski sürümleri bozmadan yapılır (bkz. 7).

### 1.2. Raf ekleme, silme, sıralama, kitap taşıma nasıl çalışıyor?

- **Ekleme:** Raf eklenmez; kitap veya dekor eklenince gerekirse yeni satır açılır. Dekor ve tablo `roomFor()` ile "en alttaki boş yeri olan satıra" konuyor ([shelfStore.ts](../src/features/shelf/shelfStore.ts)). Kitap listenin sonuna ekleniyor.
- **Silme:** Raf silinmez. Son öğe taşınınca satır kapanır.
- **Sıralama ve taşıma:** Düzenleme modunda herhangi bir öğe basılı tutulup herhangi bir satıra sürükleniyor (`Bookcase.tsx`). Sonuç `rearranged()` ile `break` işaretleri yerleştirilerek kaydediliyor. Ücretsiz ve sınırsız.
- **Kayıt:** Önce telefona (`localStorage`), 600 ms sonra `shelf_layouts`'a upsert ediliyor. Sunucuda bir kontrol yok: istemci JSON'u olduğu gibi yazıyor.
- **Kitap rafta mı:** `user_books` (kitaplık) ile `shelf_layouts` (dizilim) ayrı. Bir öğeyi raftan kaldırmak kitabı kitaplıktan silmiyor. Bu, "raf silinince kitap silinmesin" kuralı için iyi bir temel.

### 1.3. Hobi rafı ana raf sisteminden bağımsız mı?

**Evet, bağımsız ve ücretsiz.** Kitap `user_books.hobby = true` ile işaretleniyor ve `shelfItems` bu kitapları ana kitaplıktan çıkarıyor ([layout.ts](../src/features/shelf/layout.ts), [hobi_rafi migration](../supabase/migrations/20261208020000_hobi_rafi.sql)). Hobi rafı ayrı bir bileşen ([HobbyShelf.tsx](../src/features/hobby/HobbyShelf.tsx)). Bir raf limiti gelirse ona hiç dokunmaz.

**Fark:** Bugünkü hobi rafı yalnızca **bulmaca kitapları** için (tür, çözülen bulmaca sayısı, günlük sayaç). Dokümandaki "kitap dışındaki ilgi alanları ve koleksiyonlar" bugün yok; bu yeni bir özellik olur. MVP için gerekli değil. Bugünkü haliyle MVP kararlarına uyuyor.

### 1.4. Dekorasyon kategorileri ve limitleri mimariye nasıl uygulanır?

Bugün ([decor.tsx](../src/features/shelf/decor.tsx), [decorLimits.ts](../src/features/shelf/decorLimits.ts)):
- Türler kodda bir `DecorKind` union'ı olarak tanımlı (17 tür). Kategori alanı yok.
- Limitler tür başına (`decorLimit`), kediler için toplam 2 (`MAX_CATS`), tüm dekorlar için toplam 10 (`MAX_DECOR`).
- Limit yalnızca **eklemeyi** durduruyor; zaten rafta olan kalıyor. Bu geriye dönük uyum için doğru davranış ve korunmalı.
- Limit yalnızca istemcide kontrol ediliyor. Sunucu `shelf_layouts` JSON'una bakmıyor.
- **Sahiplik yok:** Her tür herkese açık ([inventory.tsx](../src/app/inventory.tsx): "nothing here is bought or unlocked"). Dokümandaki "sahip olunan ve kullanılan adet bağımsız olmalı" kuralı bugün kendiliğinden sağlanıyor, çünkü sahip olunan diye bir şey yok.

Bugünkü türlerin dokümandaki kategorilere dağılımı:

| Kategori | Bugün var olan | Not |
|---|---|---|
| Kediler ve hayvanlar | cat, tabby, ginger, blackcat, tuxedo | 5 kedi, başka hayvan yok |
| Bitkiler | plant, ivy | |
| Aydınlatma | candle | Peri ışıkları ayrı bir ayar, dekor değil |
| Mobilyalar | — | Hiç yok; aşağıya bakın |
| Duvar süsleri | frame, nazar | nazar raftan asılıyor (`hangs`) |
| Kahve ve çay | coffee, mug | |
| Vintage | globe, hourglass, glasses | |
| Kırtasiye | inkwell | Vintage ile örtüşüyor |
| Fantastik | — | Hiç yok |
| Mevsimlik | snowglobe | |

Dokümandaki limit tablosuyla çelişkiler:
- **Doküman kategori bazında, kod tür bazında sayıyor.** Örneğin "Bitki 3": bugün plant 2 + ivy 2 = 4 bitki konabiliyor.
- **"Lamba / ışık 2"**: bugün mum 3. Okuma mumu özel bir anlam taşıyor (`ShelfCandle`, okunan kitapla bağlantılı). 2'ye düşürmek bir tasarım kararı.
- **Toplam limit:** Dokümanda yok, kodda 10. Raf kitaplar için olduğu ve her kedi kendi animasyonunu çalıştırdığı için (performans) toplam limitin kalmasını öneriyorum. **3 tahta kararıyla bu sayı yeniden düşünülmeli:** dekorlar 30–74 pt genişliğinde, ortalama bir kitap ~25 pt. 10 dekor yaklaşık bir buçuk tahta eder ve 3 tahtalı rafta kitaplara çok az yer bırakır. Öneri: toplam 6 civarı, ya da "tahta başına en fazla 2–3 dekor".
- **"Mobilya 1"**: Bir raf satırı ~100 pt yüksekliğinde. Koltuk veya sehpa gibi bir mobilya rafa sığmaz. Bu, kitaplığın etrafında bir "oda" sahnesi gerektirir (zemin, duvar). Bu yeni bir çizim katmanı ve MVP dışı tutulmalı.
- **"Küçük objeler 3"**: Hangi türlerin "küçük obje" olduğu tanımlanmalı.

Uygulama yolu (küçük, mevcut yapıyı bozmayan):
1. `decor.tsx`'e `decorCategory: Record<DecorKind, DecorCategory>` eklenir.
2. `decorLimits.ts`'e `categoryLimit` ve `decorRefusal` içine `'category'` gerekçesi eklenir. Testler `decorLimits.test.ts`'te var.
3. Tepsi kategoriye göre gruplanır. Yeni objeler (fantastik, kırtasiye, aydınlatma) birer SVG çizimi olarak eklenir. Bu, çoğunlukla tasarım işi.

### 1.5. Kulüp oluşturma ve katılma limitleri nasıl kontrol ediliyor?

Bugün ([book_clubs](../supabase/migrations/20261201000000_book_clubs.sql), [kulup_uye_siniri](../supabase/migrations/20261207050000_kulup_uye_siniri.sql), [acik_kulupler](../supabase/migrations/20261211000000_acik_kulupler.sql)):

| Doküman | Kod | Durum |
|---|---|---|
| Kapasite 5/10/20/30 | `SEAT_OPTIONS = [5, 10, 20, 30]`, `clubs.max_members` 2–30, `join_club` satır kilidiyle kontrol ediyor | ✅ Var |
| Açık / davetli | `clubs.open`, `open_clubs()`, `join_open_club()` | ✅ Var |
| Sohbet | `club_messages` | ✅ Var |
| Sayfaya bağlı notlar | `club_notes.page` | ✅ Var |
| Ortak okuma odası | `room_sessions`, `CafeRoom.tsx` | ✅ Var |
| Sonraki kitabı başlatma | `start_club_book`, `startNextBook()` | ✅ Var |
| En fazla 2 aktif kulüp kurma | Kontrol yok | ❌ Eksik |
| En fazla 5 aktif kulübe katılma | Kontrol yok | ❌ Eksik |
| Arşivleme | Kulüpte durum alanı yok; yalnızca kitabında `current/done` var | ❌ Eksik |

Tüm giriş noktaları `security definer` RPC'ler (`create_club`, `join_club`, `join_open_club`), yani limitler tek yerde ve sunucuda güvenle uygulanabilir.

**Tanım gerekiyor:** "Aktif kulüp" ne? Öneri: `clubs.archived_at is null`. Kulüp sahibi, kitap bittiğinde (veya istediği zaman) kulübü arşivler. Arşivdeki kulüp okunur ama yeni mesaj, not veya üye almaz ve iki limite de sayılmaz. "Kurduğum aktif kulüpler", katıldıklarımın içinde de sayılır mı? Öneri: kurma limiti sahip olunanları, katılma limiti sahibi olunmayanları sayar (yani en fazla 2 + 5 = 7 aktif kulüp).

### 1.6. Post-it günlük limitleri nerede ve nasıl kontrol ediliyor?

Bugün:

| Doküman | Kod | Durum |
|---|---|---|
| 120 karakter | `postits.body` check 1–120, `postit.tsx` `MAX = 120` | ✅ |
| 4 renk | `postitColors` 4 renk ([feedStore.ts:599](../src/features/feed/feedStore.ts)) | ✅ İstemcide; DB'de renk için bir kontrol yok |
| Gelen notlar sınırsız | Alıcı tarafında limit yok | ✅ |
| Günde 10 | Trigger `private.postit_rate_limit`: günde **30** ([privacy_groundwork:176](../supabase/migrations/20261204000000_privacy_groundwork.sql)) | ⚠️ Farklı |
| Aynı arkadaşa günde 3 | Yok. Ama zaten `(from_user, to_user, book_id)` başına tek not (unique index) | ❌ Eksik |
| — | Yalnızca karşılıklı arkadaşa ve onun rafındaki kitaba (RLS) | Dokümanda yok, kodda var |

Sorunlar:
- **Limit atlatılabiliyor:** Trigger "son 24 saatte oluşturulmuş ve hâlâ duran" satırları sayıyor. Alıcı notu silerse (veya engelleme ya da şikayetle silinirse) kota geri açılıyor.
- **Düzenlemede veri kaybı riski:** `leavePostIt` eski notu önce siliyor, sonra yenisini ekliyor. Ekleme limite takılırsa eski not silinmiş oluyor. İstemci uyarı gösteriyor (`saveFailed`) ve yeniden yüklüyor, ama not gitmiş oluyor. Limiti 30'dan 10'a indirmek bu durumu sıklaştırır.
- "Düzenleme" yeni not sayılmalı mı? Öneri: hayır. Var olan notu güncellemek (`update`) kotadan yemesin. Bunun için düzenlemenin `delete+insert` yerine `update` olması gerekiyor (bugün `postits`'e update izni yok).

### 1.7. Plus için hangi veri modeli ve yetkilendirme altyapısı gerekli?

Bugün hiçbiri yok: plan, abonelik, satın alma veya yetki tablosu yok; RevenueCat veya StoreKit kütüphanesi yok. Bölüm 4'te önerilen mimari var.

### 1.8. Mevcut veriler ve kullanıcı deneyimi nasıl etkilenir?

Bölüm 7'de ayrıntılı. Kısaca: limitler yalnızca **yeni eklemeyi** durdurmalı; limitin üstündeki mevcut kullanıcı hiçbir şey kaybetmemeli. En büyük teknik risk, eski uygulama sürümlerinin `shelf_layouts`'u eski biçimde yazıp yeni yapıyı ezmesi.

### 1.9. MVP'de uygulanması gereken eksikler

Bölüm 2 ve 5.

---

## 2. Ürün kararları ile mevcut sistem: karşılaştırma

| Alan | Doküman | Kod bugün | Durum |
|---|---|---|---|
| Ana kitaplık | 1 | 1 (`shelf_layouts` kullanıcı başına tek satır) | ✅ |
| Yatay raf | En fazla 3, dinamik limit | Raf kaydı yok; satırlar içerikten türüyor, sınırsız | ❌ Karar: 3 tahta + koli (1.1.1) |
| Kitap ekleme | Sınırsız | Sınırsız | ✅ |
| Raflar arası taşıma | Ücretsiz | Sürükle-bırak, ücretsiz | ✅ |
| Raf silince kitaplar korunur | Taşıma seçeneği | Raf yok; kitaplık ile dizilim zaten ayrı | ⚠️ Raf gelince yazılacak |
| Hobi rafı | Ücretsiz, limite dahil değil | Bağımsız, ücretsiz, yalnızca bulmaca kitapları | ✅ (kapsam dar) |
| Dekor kategorileri | 10 | Kategori yok; 17 tür, 7 kategoriye dağılıyor | ⚠️ |
| Dekor limitleri | Kategori bazında | Tür bazında + 2 kedi + toplam 10 | ⚠️ (1.4) |
| Mevcut dekorlar ücretsiz | Evet | Hepsi ücretsiz, sahiplik yok | ✅ |
| Kulüp kapasitesi, türü, sohbet, not, oda, sonraki kitap | Var | Var | ✅ |
| Kulüp kurma/katılma limiti | 2 / 5 aktif | Yok | ❌ |
| Kulüp arşivi | Var | Yok | ❌ |
| Post-it | 10/gün, 3/arkadaş/gün | 30/gün, kitap başına 1 | ⚠️ (1.6) |
| Okuma günlüğü, takvim, ajanda | Ücretsiz | `journal`, `calendar.tsx`, `planner` | ✅ |
| Aylık ve yıllık hedef | Ücretsiz | `profiles.goal`, `profiles.monthly_goal` | ✅ |
| Keşfet, takip, feed | Ücretsiz | `discover`, `follows`, `feed` | ✅ |
| Rozetler | Ücretsiz | Bitirilen kitap damgaları (`stamps.tsx`) ve ay tabloları. Klasik "rozet sistemi" değil | ⚠️ İsim farkı |
| Temel istatistik ve Wrapped | Ücretsiz | `stats.tsx`, `wrapped.tsx` | ✅ |
| Kitaplık paylaşma | Metrik olarak geçiyor | `share/card.tsx`, `share/painting.tsx` | ✅ |
| Ödeme ve Plus | MVP'de yok | Yok | ✅ |
| Ürün metrikleri | Takip edilmeli | Analitik yok; yalnızca `user_activity.last_seen_at` | ❌ |

---

## 3. Gerekli veritabanı değişiklikleri (MVP)

Hepsi idempotent ve eski uygulama sürümlerini bozmayacak şekilde yazılmalı (projedeki mevcut migration'larla aynı tarz). Taslaklar önce `docs/taslak/`'a.

1. **Limit tablosu (Plus'a hazırlık, MVP'de yalnızca `free`)**
   ```sql
   create table private.plan_limits (
     plan text not null,          -- 'free', ileride 'plus'
     key text not null,           -- 'shelves', 'clubs_owned', 'clubs_joined', 'postits_day', 'postits_friend_day'
     value int not null,
     primary key (plan, key)
   );
   create function private.limit_for(who uuid, key text) returns int ...  -- bugün her zaman 'free'
   create function public.my_limits() returns table (key text, value int) ...  -- istemci için
   ```
2. **Kulüpler:** `clubs.archived_at timestamptz`. `create_club`, `join_club` ve `join_open_club` içine `limit_for` kontrolü (kendine özgü hata kodlarıyla). `archive_club(club)` RPC'si. Arşivdeki kulübe mesaj, not ve üye eklemeyi kapatan kontroller (RLS veya trigger).
3. **Post-it:** `postit_rate_limit` trigger'ı silinmeyen bir kayda dayanacak şekilde değiştirilir: ya `postit_sends (from_user, to_user, sent_at)` adında küçük bir log tablosu ya da `postits.first_sent_at` + `update` ile düzenleme. Günlük toplam ve arkadaş başına limit `limit_for`'dan gelir. `postits.color` için de 4 renklik bir check eklenebilir (var olan değerler önce kontrol edilmeli).
4. **3 tahta + koli: veritabanı değişikliği gerekmez.** Koli = `user_books`'ta olup `shelf_layouts.entries`'te olmayan kitaplar. Yalnızca `plan_limits`'e `free / shelves = 3` satırı eklenir. (Plus'taki adlandırılmış bölümler için ileride `shelf_layouts.shelves jsonb` adında ayrı bir sütun; `entries` aynen kalır. Gerekçe 7. bölümde.)
5. **Ölçüm:** `user_days (user_id, day)`. `mark_seen()` bunu da yazar; D1, D7 ve D30 buradan hesaplanır. Ayrıca `events (user_id, name, at, props jsonb)` adında küçük bir tablo, yalnızca sunucunun zaten bilmediği olaylar için (6. bölüm).

---

## 4. Free / Plus yetki kontrolü için önerilen mimari

İlke: **limitler kodda sabit değil, veride; doğruluğun kaynağı sunucu; istemci yalnızca gösterir.**

```
plan_limits (plan, key, value)      ← limitler burada (free: shelves=3, … / plus: shelves=8, …)
entitlements (user_id, plan, source, expires_at)   ← ileride; yalnızca sunucu yazar
        │
private.limit_for(user, key)        ← entitlements'e bakar, yoksa 'free'
        │
├─ RPC'ler ve trigger'lar           ← create_club, join_club, postit trigger, shelf_layouts trigger
└─ public.my_limits()               ← istemci açılışta çeker, önbelleğe alır
        │
src/lib/limits.ts → useLimit('shelves')   ← arayüz "3/3 raf" gösterir, düğmeyi kapatır
```

- **MVP'de:** `plan_limits`'te yalnızca `free` satırları olur ve `limit_for` her zaman `free` döner. `entitlements` tablosu **oluşturulmaz**. Böylece ödeme kodu yok, ama ileride tek bir tablo ve tek bir fonksiyon değişikliği yeterli.
- **İleride (Plus):** `entitlements` tablosu yalnızca `service_role` ile yazılır. Bunu bir Edge Function yapar: App Store Server Notifications veya RevenueCat webhook'u. İstemci hiçbir zaman kendi planını yazamaz.
- **Dekor paketleri (ileride):** `user_items (user_id, item_id, source, acquired_at)`. Ayrıca istemcide `decor.tsx`'te tür başına `pack?: string` alanı tutulur. Paketi olmayan kullanıcı o türü tepside kilitli görür ama başkasının rafında görebilir (çizim herkesin uygulamasında var).
- **Raf limiti nerede uygulanır:** Tahta sayısı genişliklerden hesaplanıyor, yani sunucu bunu SQL'de güvenle hesaplayamaz (kitap kalınlıkları, dekor genişlikleri istemci kodunda). Kozmetik bir limit olduğu için istemci kontrolü yeterli, MVP'de de Plus'ta da. Gerekirse sunucu kaba bir üst sınır koyabilir (ör. dizilimde en fazla N öğe).
- **Plus bitince:** Hiçbir şey silinmez. 3 tahtaya sığmayan kitaplar, 1.1.1'deki gibi koliye iner (silinmez; kullanıcıya söylenir). Premium dekorlar rafta kalır, tepside kilitlenir. Bu kural şimdiden yazılı olmalı, çünkü App Store incelemesi ve kullanıcı güveni açısından önemli.

---

## 5. Backend ve frontend değişiklikleri, MVP öncelik sırasıyla

| # | İş | Backend | Frontend | Büyüklük |
|---|---|---|---|---|
| 1 | **Ölçüm temeli** (en önce; veri geriye dönük toplanamaz) | `user_days`, `events`, `mark_seen` güncellemesi, admin'e retention ve huni sorguları | Birkaç `track('onboarding_done')` çağrısı; gizlilik metni güncellemesi (`docs/yasal`) | Küçük |
| 2 | **Limit altyapısı** | `plan_limits`, `limit_for`, `my_limits` | `src/lib/limits.ts`, `useLimit` | Küçük |
| 3 | **Post-it limitleri ve düzenleme hatası** | Trigger'ın yeniden yazılması, update izni | `leavePostIt` → `update`; limit mesajı; "bugün 7/10" bilgisi | Küçük |
| 4 | **Kulüp limitleri ve arşiv** | `archived_at`, RPC kontrolleri, `archive_club` | Kulüp sayfasında "arşivle", listede arşiv bölümü, limit mesajları, Keşfet'te dolu kullanıcıya uyarı | Orta |
| 5 | **Dekor kategorileri** | — | `decorCategory`, kategori limitleri, tepside gruplama | Küçük (yeni çizimler ayrı tasarım işi) |
| 6 | **3 tahta + koli** | Yok (yalnızca limit satırı) | Sabit mantıksal genişlik + ölçekleme, koli kutusu ve listesi, rafa çıkar/koliye indir, yeni kitap ve içe aktarmada koliye düşme, sürüklemede yedek tahtanın kapanması, `resetShelf`, mevcut uzun rafların bir kerelik koliye inmesi, arkadaş sayfasında koli | Orta–büyük |
| 7 | Yeni dekor objeleri (fantastik, kırtasiye, aydınlatma) | — | SVG çizimler | Tasarım |

3 tahta + koli en büyük iş ve en çok `Bookcase.tsx`'e dokunan iş. Veritabanı değişikliği gerekmediği için limit altyapısını (2) beklemesi şart değil; 1–6 birbirinden bağımsız ilerleyebilir.

**MVP dışı bırakılmasını önerdiklerim:** mobilya (oda sahnesi gerektirir), hobi rafının genel koleksiyonlara açılması, gelişmiş istatistikler.

---

## 6. Monetizasyon öncesi tamamlanması gereken teknik işler

1. **Ölçüm** (en kritik). Dokümanın 6. bölümündeki metriklerin durumu:
   - DB'den zaten hesaplanabilenler (zaman damgaları var): ilk kitap (`user_books.added_at`, yalnızca gün), ilk takip (`follows.created_at`), ilk kulüp kurma ve katılma (`club_members.joined_at`), ilk post-it (`postits.created_at`, ama silinen kayıt kaybolur).
   - **Hesaplanamayanlar:** retention (yalnızca son görülme tutuluyor), onboarding tamamlama, ilk kitaplık düzenleme, ilk dekor yerleştirme (`shelf_layouts` her seferinde üzerine yazılıyor), kitaplık paylaşma, raf limitine ulaşma, dekor kategorisi kullanımı (anlık görüntü alınabilir ama geçmiş yok), Plus ilgisi.
   - Öneri: üçüncü taraf SDK yerine kendi `events` tablomuz. Böylece ATT izni gerekmez, veri Supabase'de kalır ve App Store gizlilik etiketi basit kalır. Gizlilik politikası güncellenmeli.
2. **Limit altyapısı ve "limite takıldı" olayı.** "Kaç kişi 3 rafa ulaşıyor" sorusu ancak raf limiti ve `events` bir arada çalışınca cevaplanır.
3. **Gelişmiş istatistikler için veri kontrolü:**
   - Var: `reading_sessions (day, pages, minutes)`. Yıllar arası karşılaştırma, tarih aralığı ve alışkanlık analizi (gün, saat yok) için yeterli.
   - Kısmi: `books.publisher` varsayılanı boş string; aramadan gelen kitaplarda dolu olabilir ama elle eklenenlerde büyük ihtimalle boş. Yayınevi analizi için önce dolu oranı ölçülmeli.
   - Yok: **tür (genre)**. Katalogda tür yok (goals migration'ındaki notta da yazıyor). Saat bilgisi yok (`reading_sessions.day` bir tarih; `created_at` var ama kayıt anı, okuma anı değil). `minutes` alanının gerçekten dolup dolmadığı kontrol edilmeli.
4. **Sahiplik modeli** (`user_items`) ve dekor tepsisinde kilitli durumunun çizimi.
5. **Ödeme:** StoreKit veya RevenueCat bir native modül olduğu için yeni bir EAS build gerektirir ("okuma odası build'i bekleniyor, arada native build yok" kuralı geçerli). Ayrıca `entitlements` için webhook Edge Function'ı ve App Store Connect'te ürün tanımları.
6. **Uygulama sürümü kapısı:** Plus'a bağlı yeni veri biçimleri eski sürümleri bozacaksa en düşük sürüm kontrolü (bkz. 7).

---

## 7. Veri kaybı ve geriye dönük uyumluluk riskleri

| Risk | Nerede | Önlem |
|---|---|---|
| **Eski sürüm, yeni raf yapısını ezer** *(Çökme kısmı giderildi: `shelfItems` tanımadığı öğeyi atlıyor ve dizilimde bırakıyor. Ayrı `shelves` sütunu önerisi Plus için geçerli.)* | `shelf_layouts.entries`'e yeni bir öğe türü (ör. `{shelf: …}`) eklenirse eski sürümdeki `shelfItems` onu `stack` sanıp `entry.stack.map` çağırır ve **çöker** ([layout.ts](../src/features/shelf/layout.ts), son `else` dalı). Eski sürüm kaydederken de yeni bilgiyi silebilir. | Bölüm bilgisini `entries`'e değil, ayrı `shelves` sütununa koy. Eski sürüm `entries`'i bugünkü gibi okur ve yazar, `shelves` sütununa dokunmaz. Yeni sürüm, bölüm sınırı `entries` uzunluğunu aşarsa düzeltir. |
| Telefon önbelleği | `localStorage` `bookish.shelf.<id>` | Önbellek biçimi de geriye uyumlu kalmalı; yeni alan opsiyonel olmalı. |
| Mevcut kullanıcı limitin üstünde | 3'ten fazla bölüm (yeni olduğu için yok), 2/5'ten fazla kulüp, dekorlar | Limit yalnızca eklemeyi durdurur, var olan hiçbir şey kaldırılmaz. Dekorlar bugün zaten böyle. Kulüplerde mevcut üyelikler korunur. |
| 3 tahtaya geçişte dizilim kaybı | 3'ten fazla tahtası olan kullanıcılar | İlk 3 tahta aynen kalır; sonrakiler sırasıyla koliye iner. `user_books`'a hiç dokunulmaz, kitap, not, günlük ve istatistik kaybolmaz. Değişiklik kullanıcıya bir kerelik söylenir. |
| Koliye inen dekor ve tablo | 3. tahtadan sonraki dekorlar | Dekor ve tablo koliye konmaz; dizilimden çıkar. Tablolar zaten kazanılmış olarak kalır (tepsiden geri konabilir). Dekorlar tepside hep var. Kayıp yok, ama kullanıcıya söylenmeli. |
| Adlandırılmış bölümler (Plus) | `entries`'e yeni öğe türü | Ayrı `shelves` sütunu; yukarıdaki ilk satır. |
| Post-it düzenlerken not kaybı | `leavePostIt` sil-ekle sırası | Düzenleme `update` olmalı; bu limit değişikliğinden **önce** düzeltilmeli. |
| Eski sürümün RPC çağrıları | `create_club`, `join_club` | Yeni parametreler default değerli olmalı (projede zaten böyle yapılıyor). Limit hatası eski sürümde genel bir hata olarak görünür, kabul edilebilir. |
| Dekor türü kaldırma | `DecorKind` | Bir tür asla silinmemeli. Eski kayıtlarda bilinmeyen tür bugün `decorWidth[undefined]` ile sorun çıkarır; yeni türler eklenirken eski sürümlerin bilinmeyen türü atlaması sağlanmalı. *(Giderildi: bilinmeyen tür çizilmeden atlanıyor, kayıttan silinmiyor; `decorKinds.ts`.)* |
| Ölçüm ve gizlilik | `events` | Gizlilik politikası ve App Store gizlilik etiketi güncellenmeden toplanmamalı. |

---

## 8. Karar bekleyen sorular

1. ~~"Raf" ne demek?~~ Karar verildi: 3 tahta + koli; 3'ten fazla tahtası olanlarda taşanlar koliye iner (1.1.1).
2. ~~**Dekor limitleri:**~~ Karar verildi: tür limitleri + kategori limitleri, toplam 6, mum 2 (bulgu 5).
3. ~~**Aktif kulüp tanımı:**~~ Karar verildi: arşiv yok. En fazla 2 kulüp kurulur ve kendi kurmadığın en fazla 5 kulübe katılınır; kurulanlar katılım limitine sayılmaz (bulgu 2).
4. ~~**Post-it:**~~ Karar verildi: düzenleme kotadan yemiyor; silmek de kotayı geri vermiyor. Günde 10, aynı arkadaşa 3 (bulgu 3).
5. ~~**Ölçüm:**~~ Karar verildi: kendi `user_days` ve `events` tablolarımız; üçüncü taraf SDK yok. Gizlilik politikasına "Kullanım ölçümü" bölümü eklendi (`docs/yasal`).
