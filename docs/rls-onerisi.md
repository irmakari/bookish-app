# RLS ve erişim önerisi: nihai taslak

**Tarih:** 4 Aralık 2026 · **Sürüm:** 2 (kararlar işlendi)
**Durum:** Öneri. Hiçbir migration yazılmadı, uygulanmadı, `db push` çalıştırılmadı.

SQL'ler bilerek `supabase/migrations/` dışında, bu belgede tutuluyor. Böylece bir `db push` onları yanlışlıkla uygulayamaz.

**Alınan kararlar (4 Aralık):**
1. **Arkadaş = karşılıklı takip.** Raflar, notlar ve post-it'ler için aynı kural geçerli. Kulüp üyeliği ayrı bir erişim hakkı.
2. **Raf görünürlüğü:** mevcut kullanıcılar `friends`, yeni kullanıcılar `private`. Seçenekler: `public` / `friends` / `private`.
3. **Eski notlar:** bir kez gösterilen bir kart sorar: "paylaşmaya devam et" ya da "gizli tut". Seçim yapılmazsa eski notlar gizli kalır. Yeni notlar da varsayılan olarak gizli.

---

## 0. Uygulamadan önce senin çalıştıracağın kontroller (yalnızca okuma)

> **Güncel:** Bu kontrollerin hepsi (ve fazlası) tek bir salt okunur sorguda: [kontroller-salt-okunur.sql](kontroller-salt-okunur.sql). M1 (onaylandı, 2026-12-04): [20261204000000_privacy_groundwork.sql](../supabase/migrations/20261204000000_privacy_groundwork.sql). Aşağıdaki parçalar başvuru için duruyor.
>
> Bilgi: `books.cover_url` için `https://` şartı (`books_cover_url_check`, 20261130000200) zaten var; yeni kural onun üstüne kaynak sınırı ekliyor.

```sql
-- 0.1 SECURITY DEFINER fonksiyonlarının sahibi RLS'yi atlıyor mu? (aşağıdaki
--     recursion analizi ve mevcut is_club_member deseni buna dayanıyor)
select rolname, rolbypassrls from pg_roles where rolname in ('postgres', 'authenticated');

-- 0.2 public şemasındaki SECURITY DEFINER fonksiyonları, sahipleri, ayarları ve EXECUTE yetkileri
select p.proname, pg_get_userbyid(p.proowner) as owner, p.proconfig,
       (select string_agg(r.grantee || ':' || r.privilege_type, ', ')
          from information_schema.routine_privileges r
         where r.routine_schema = 'public' and r.routine_name = p.proname) as grants
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef order by 1;

-- 0.3 Post-it'te tekil indeksi engelleyecek kopyalar var mı?
select from_user, to_user, book_id, count(*) from public.postits
group by 1, 2, 3 having count(*) > 1;

-- 0.4 Bilinen kapak servisleri dışındaki cover_url'ler
select id, cover_url from public.books
where cover_url is not null
  and cover_url !~ '^https://(covers\.openlibrary\.org|books\.google\.com|books\.googleusercontent\.com)/';

-- 0.5 Bucket başına en büyük ve 99. yüzdelik dosya boyutu (MB)
select bucket_id, count(*),
       round(max((metadata->>'size')::bigint) / 1048576.0, 2) as max_mb,
       round((percentile_cont(0.99) within group (order by (metadata->>'size')::bigint)) / 1048576.0, 2) as p99_mb
from storage.objects group by bucket_id;

-- 0.6 Eski notların etkisi
select count(*) as notlar, count(distinct user_id) as yazanlar from public.notes;

-- 0.7 API'ye açık şemalar: Dashboard → Settings → API → "Exposed schemas"
--     listesinde `private` OLMAMALI (varsayılan: public, graphql_public).
```

---

## 1. Karşılıklı takip kontrolü: güvenli ve recursion'sız

### 1.1 Tasarım

Yardımcı fonksiyonlar yeni bir `private` şemasında durur:
- **API'ye açılmaz:** PostgREST yalnızca açık şemaları yayınlar. Bu fonksiyonlar `rpc/...` ile çağrılamaz; yalnızca politikaların içinden çalışır.
- **`SECURITY DEFINER` ve `STABLE`:**
  - `search_path = ''`, ve fonksiyon içindeki her ad şemasıyla birlikte yazılır.
  - Her fonksiyon yalnızca **oturum açan okurla ilgili** soruyu yanıtlar: kimlik `(select auth.uid())`'den gelir, parametreden kimlik alınmaz.
  - Hiçbiri veri değiştirmez.
- **Varsayılan yetkiler kaldırılır:** Postgres yeni fonksiyonlara `PUBLIC` EXECUTE verir. Bu, `private` şemasında açıkça geri alınır ve yalnızca `authenticated`'a verilir. Politikalar çağıranın yetkisiyle değerlendirildiği için bu gereklidir.

### 1.2 Neden recursion olmaz

Bir politika, kendi tablosunu dolaylı yoldan yeniden sorgularsa döngü oluşur. Her politikanın dokunduğu tablolar:

| Politika (tablo) | Çağırdığı fonksiyon | Fonksiyonun okuduğu tablolar | Kendi tablosuna dönüyor mu? |
|---|---|---|---|
| `notes` SELECT | `is_friend`, `reached_page` | `follows`, `user_books` | Hayır |
| `user_books` SELECT | `can_see_library` → `is_friend` | `profiles`, `follows` | Hayır |
| `user_books` SELECT (kulüp, geçici) | `shares_current_club_book` | `club_books`, `club_members` | Hayır |
| `shelf_layouts` SELECT | `can_see_library` | `profiles`, `follows` | Hayır |
| `postits` INSERT | `is_friend`, `on_shelf` | `follows`, `user_books` | Hayır |
| `books` UPDATE | `shelved_by_others` | `user_books`, `club_books` | Hayır |

- **Kendi tablosunu okuyan politika yok.** Bu yüzden fonksiyonun sahibi RLS'yi atlamasa bile döngü kurulamaz.
- **Sahibi RLS'yi atlıyorsa** (`postgres`; kontrol 0.1), fonksiyonların içindeki sorgular hiç politika değerlendirmez. Bu, mevcut `is_club_member` deseninin production'da zaten çalışan halidir.
- **Performans:**
  - Politikalar önce `user_id = (select auth.uid())`'yi dener; okurun kendi satırları fonksiyon çağrısı olmadan geçer.
  - Gereken indeksler var: `follows` PK `(follower, followee)` ve `follows_followee`; `user_books` PK `(user_id, book_id)` ve `user_books_book`; `club_members` PK.
  - `postits` için `(from_user, created_at)` indeksi eklenir.

---

## 2. Migration'lar

### M1: Hazırlık ve güvenli sıkılaştırma

Bu migration eski ve yeni uygulama sürümlerini bozmaz. Not, raf ve post-it görünürlüğü **değişmez**.

```sql
-- ── 1. Yeni sütunlar (fonksiyonlardan önce: SQL fonksiyonlarının gövdesi kurulurken denetlenir)
-- Var olan notlar eski not (legacy = true) olarak işaretlenir; yeniler değil.
-- Bütün notlar gizli başlar.
alter table public.notes add column shared boolean not null default false;
alter table public.notes add column legacy boolean not null default true;
alter table public.notes alter column legacy set default false;

-- Var olan hesaplar 'friends', yeni hesaplar 'private' alır.
alter table public.profiles add column library_visibility text not null default 'friends'
  check (library_visibility in ('public', 'friends', 'private'));
alter table public.profiles alter column library_visibility set default 'private';

-- ── 2. Yardımcılar (API dışında) ──────────────────────────────────────────
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- Oturum açan okur ile `other` birbirini takip ediyor mu?
create function private.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select other is not null
     and other <> (select auth.uid())
     and exists (select 1 from public.follows a where a.follower = (select auth.uid()) and a.followee = other)
     and exists (select 1 from public.follows b where b.follower = other and b.followee = (select auth.uid()));
$$;

-- `owner`ın rafını oturum açan okur görebilir mi?
create function private.can_see_library(owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select owner = (select auth.uid())
      or exists (select 1 from public.profiles p
                 where p.id = owner
                   and (p.library_visibility = 'public'
                        or (p.library_visibility = 'friends' and private.is_friend(owner))));
$$;

-- Oturum açan okur bu kitabın bu sayfasına geldi mi, ya da kitabı bitirdi mi?
create function private.reached_page(book text, at int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_books ub
                 where ub.user_id = (select auth.uid()) and ub.book_id = book
                   and (ub.status = 'read' or ub.page >= at));
$$;

-- Kitap `owner`ın rafında mı? (post-it yalnızca rafındaki kitaba bırakılır)
create function private.on_shelf(owner uuid, book text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_books ub where ub.user_id = owner and ub.book_id = book);
$$;

-- Oturum açan okurla `owner` aynı kulüpte mi, ve `book` o kulübün şu anki kitabı mı?
create function private.shares_current_club_book(owner uuid, book text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.club_books cb
                 join public.club_members me   on me.club_id = cb.club_id and me.user_id = (select auth.uid())
                 join public.club_members them on them.club_id = cb.club_id and them.user_id = owner
                 where cb.book_id = book and cb.status = 'current');
$$;

-- Kitap, ekleyen dışında birinin rafında ya da bir kulüpte mi?
create function private.shelved_by_others(book text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_books ub where ub.book_id = book and ub.user_id <> (select auth.uid()))
      or exists (select 1 from public.club_books cb where cb.book_id = book);
$$;

-- (private şemasındaki EXECUTE yetkileri, bütün fonksiyonlar kurulduktan
-- sonra en sonda, bölüm 9'da düzenlenir.)

-- ── 3. Kulüp ilerlemesi: yalnızca gereken bilgi ──────────────────────────
-- Üye olunan kulübün ŞU ANKİ kitabı için, üyelerin sayfası ve durumu.
-- Puan, tarih, kapak ya da raftaki başka kitaplar gelmez.
create function public.club_progress(club uuid)
returns table (user_id uuid, book_id text, page int, status text)
language sql stable security definer set search_path = '' as $$
  select ub.user_id, ub.book_id, ub.page, ub.status
  from public.club_books cb
  join public.club_members m on m.club_id = cb.club_id
  join public.user_books ub on ub.user_id = m.user_id and ub.book_id = cb.book_id
  where cb.club_id = club and cb.status = 'current'
    and public.is_club_member(club);
$$;

-- Henüz gelinmemiş sayfalardaki paylaşılan notların yalnızca yazarı ve
-- sayfası. Metni gelmez.
create function public.locked_note_markers(book text)
returns table (user_id uuid, page int)
language sql stable security definer set search_path = '' as $$
  select n.user_id, n.page from public.notes n
  where n.book_id = book and n.shared and n.user_id <> (select auth.uid())
    and private.is_friend(n.user_id) and not private.reached_page(n.book_id, n.page);
$$;

revoke execute on function public.club_progress(uuid), public.locked_note_markers(text) from public, anon;
grant execute on function public.club_progress(uuid), public.locked_note_markers(text) to authenticated;

-- ── 4. Günlük tabloları yalnızca sahibine açık ───────────────────────────
do $$
declare t text;
begin
  foreach t in array array['quotes','journal_stickers','journal_photos','journal_placements','reading_sessions'] loop
    execute format('drop policy "Visible to signed-in readers" on public.%I', t);
    execute format('create policy "Owner reads" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ── 5. Katalog: eklemek düzenleme hakkı vermez ───────────────────────────
-- created_by yalnızca kitabı kimin eklediğini söyler. Düzenleme yalnızca elle
-- eklenen (uuid id'li) kitapta, ve kitap başka kimsenin rafında ya da bir
-- kulüpte değilken yapılabilir. Aramadan gelen kitaplar (isbn-/gb-/ol-/
-- goodreads- ve ilk katalog) istemciden hiç düzenlenemez.
drop policy "Readers fix books they added" on public.books;
create policy "Readers fix a book they added by hand while it is theirs alone"
  on public.books for update to authenticated
  using (created_by = (select auth.uid())
         and id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
         and not private.shelved_by_others(id))
  with check (created_by = (select auth.uid()));

-- Kimlik, ekleyen ve kapak adresi istemciden değiştirilemez. Bu bir
-- tetikleyiciyle yapılır, sütun yetkisiyle değil: addCustomBook'un upsert'i
-- (ON CONFLICT DO UPDATE) bütün sütunları yazdığı için sütun yetkisi onu bozardı.
-- fill_book_cover (SECURITY DEFINER) ve servis rolü bu kuraldan muaf.
create function private.books_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    if new.id <> old.id or new.created_by is distinct from old.created_by then
      raise exception 'A book''s id and who added it cannot change' using errcode = '42501';
    end if;
    if new.cover_url is distinct from old.cover_url then
      raise exception 'A book''s cover address cannot be changed here' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger books_guard before update on public.books
  for each row execute function private.books_guard();

-- Kapak adresleri yalnızca bilinen servislerden olabilir. Kontrol 0.4 temiz
-- çıktı (2026-12-03: 10 books.google.com, 52 boş), kural eskileri de denetler.
alter table public.books add constraint books_cover_url_known_source
  check (cover_url is null
         or cover_url ~ '^https://(covers\.openlibrary\.org|books\.google\.com|books\.googleusercontent\.com)/');

-- ── 6. Post-it: kopya ve hız sınırı (görünürlük M2'de) ───────────────────
-- 0.3 kopya gösterirse, önce hangilerinin kalacağına birlikte karar veririz.
create unique index postits_one_per_book on public.postits (from_user, to_user, book_id);
create index postits_from_recent on public.postits (from_user, created_at);

create function private.postit_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.postits
      where from_user = new.from_user and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many post-its today' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger postits_rate_limit before insert on public.postits
  for each row execute function private.postit_rate_limit();

-- ── 7. Storage sınırları ──────────────────────────────────────────────────
-- Kapaklar uygulamada en çok 1200 px yüksekliğe küçültülüyor (~0,5 MB).
-- Günlük, alıntı ve avatar fotoğrafları bugün küçültülmeden, %70 kaliteyle
-- yükleniyor. 48 MP bir kare 6–10 MB tutabilir; sınır bu yüzden şimdilik geniş.
-- SVG kabul edilmiyor (içinde betik taşıyabilir).
update storage.buckets set file_size_limit = 3 * 1024 * 1024,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'covers';
update storage.buckets set file_size_limit = 15 * 1024 * 1024,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id in ('avatars', 'journal');

-- ── 8. Kullanılmayan delete_account() ─────────────────────────────────────
revoke execute on function public.delete_account() from authenticated;

-- ── 9. private şemasının yetkileri (bütün fonksiyonlar kurulduktan sonra) ─
revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
-- İleride bu şemaya eklenecek fonksiyonlar da herkese açık doğmasın:
alter default privileges in schema private revoke execute on functions from public;
```

### M2: Görünürlüğü uygula

M2, OTA güncellemesi yayıldıktan sonra çalışır.

```sql
-- Notlar: kendi notların; arkadaşın paylaştığı notlar, sayfasına geldiysen
drop policy "Visible to signed-in readers" on public.notes;
create policy "Own notes, and friends' shared notes up to the page reached"
  on public.notes for select to authenticated
  using (user_id = (select auth.uid())
         or (shared and private.is_friend(user_id) and private.reached_page(book_id, page)));

-- Raf: sahibinin seçtiği kadar
drop policy "Visible to signed-in readers" on public.user_books;
create policy "Shelf as its owner allows"
  on public.user_books for select to authenticated
  using (user_id = (select auth.uid()) or private.can_see_library(user_id));

-- GEÇİCİ: kulüp ilerlemesini hâlâ user_books'tan okuyan eski sürümler için.
-- Yalnızca kulübün ŞU ANKİ kitabının satırı. M3'te kaldırılır.
create policy "Club members see each other's current club book (transitional)"
  on public.user_books for select to authenticated
  using (private.shares_current_club_book(user_id, book_id));

drop policy "Visible to signed-in readers" on public.shelf_layouts;
create policy "Shelf layout as its owner allows"
  on public.shelf_layouts for select to authenticated
  using (user_id = (select auth.uid()) or private.can_see_library(user_id));

-- Post-it: yalnızca arkadaşa, onun rafındaki bir kitaba
drop policy "Readers leave post-its" on public.postits;
create policy "Readers leave post-its on friends' books"
  on public.postits for insert to authenticated
  with check (from_user = (select auth.uid())
              and private.is_friend(to_user)
              and private.on_shelf(to_user, book_id));
```

### M3: Temizlik

M3, eski sürümler kalmadığında çalışır.

```sql
drop policy "Club members see each other's current club book (transitional)" on public.user_books;
drop function public.delete_account();
-- Uygulama fotoğrafları 2048 px'e küçültmeye başladıktan sonra:
update storage.buckets set file_size_limit = 5 * 1024 * 1024 where id in ('avatars', 'journal');
```

---

## 3. İstenen kontroller

### 3.1 Kulüp istisnası: yalnızca kitap ve ilerleme

- **Kalıcı çözüm `club_progress(club)` RPC'si.**
  - Yalnızca üyesi olunan kulübün **şu anki** kitabı için `user_id, book_id, page, status` döner.
  - Puan, başlama ya da bitirme tarihi, kapak, ayraç ve raftaki başka kitaplar dönmez.
  - Uygulama da bugün yalnızca bu dört sütunu ve yalnızca şu anki kitabı okuyor ([clubStore.ts:223](../src/features/club/clubStore.ts)). Yani hiçbir şey kaybolmaz.
- **RLS satır düzeyinde çalışır, sütun seçemez.** Bu yüzden `user_books` üzerinden açılan bir kulüp istisnası satırın tamamını açardı. Yeni sürüm RPC'yi kullanır.
- **M2'deki geçici politika** yalnızca eski sürümlerin kulüp ilerlemesi kırılmasın diye var. Kapsamı tek satır: kulübün şu anki kitabı.
  - Bu sürede o tek satırın puanı ve tarihleri de görünür.
  - M3'te kaldırılır.
  - Hiç açılmasın istersen M2'den çıkarabiliriz. O durumda eski sürümlerde, arkadaşın olmayan ve rafı `friends` ya da `private` olan üyelerin ilerlemesi 0 görünür.

### 3.2 Katalog: sahiplik ile düzenleme ayrıldı

| | Bugün | Öneri |
|---|---|---|
| `created_by` | "İlk ekleyen" **ve** "düzenleyebilen" | Yalnızca kimin eklediği |
| Aramadan gelen kitaplar (`isbn-`, `gb-`, `ol-`, `goodreads-`) ve ilk katalog | İlk ekleyen herkes için düzenler | İstemciden düzenlenemez |
| Elle eklenen kitap (uuid) | Ekleyen her zaman düzenler | Ekleyen, kitap başka kimsenin rafında ya da kulübünde değilken düzenler |
| `id`, `created_by`, `cover_url` | Değiştirilebilir | Tetikleyici engeller. Kapak yalnızca `fill_book_cover` ve servis rolü ile değişir |
| Yeni `cover_url` | Herhangi bir adres | Open Library ve Google Books |

- **Uygulamaya etkisi:** Kontrol ettiğim her katalog yazması (`saveToCatalogue`, `importBooks`, compose) `ignoreDuplicates` kullanıyor. Bunlar yalnızca ekleme yapar ve etkilenmez.
- **`addCustomBook`** (elle eklenen ve kapaklı kitap) `ON CONFLICT DO UPDATE` kullanıyor. Yeni bir uuid ile çakışma olmadığı için etkilenmez; çakışırsa da sahibi ve tek başına olduğu için izin verilir.
- **Kalan risk (W3):** aramadan gelen bir kitabı kataloğa **ilk ekleyen**, başlığı yanlış girebilir. Bu bir değiştirme değil, ilk yazma.
  - Kesin çözüm: arama sonuçlarının katalog satırını `book-search` edge function'ının servis rolüyle, kaynaktan yeniden çekerek yazmasıdır.
  - Bu bir uygulama değişikliği gerektiriyor; [takip listesine](takip-listesi.md) ekledim.

### 3.3 Post-it: spam ve yetkisiz gönderim

| Risk | Bugün | Öneri |
|---|---|---|
| Tanımadığın biri gönderiyor | Herkes herkese gönderebiliyor | Yalnızca karşılıklı arkadaş (M2) |
| Rafında olmayan kitaba gönderme | Mümkün | Kitap alıcının rafında olmalı (M2) |
| Aynı kitaba yığma | Uygulama eskisini siliyor ama veritabanı sınırsız kabul ediyor | Kişi, alıcı ve kitap başına tek post-it (tekil indeks, M1) |
| Toplu gönderim | Sınır yok | Günde 30 post-it (tetikleyici, M1) |
| Arkadaşlık bitince | Post-it kalıyor | Kalır; alan kişi her zaman silebiliyor ✓ |
| Engelleme ve şikayet | Yok | Hâlâ eksik (App Store 1.2). Ayrı iş olarak takip listesinde |

### 3.4 Storage sınırları

| Bucket | Boyut | MIME | Gerekçe |
|---|---|---|---|
| `covers` | 3 MB | jpeg, png, webp | Kapak kırpılıp en çok 1200 px'e küçültülüyor (~0,5 MB) |
| `avatars`, `journal` | **15 MB** (M3'te 5 MB) | jpeg, png, webp | Bugün küçültülmeden %70 kaliteyle yükleniyor. Sıkı bir sınır yeni telefonlarda yüklemeyi bozardı |

- Storage MIME türünü istemcinin bildirdiği başlığa göre denetler, dosyanın içeriğine bakmaz. Uygulama her zaman `image/jpeg` gönderiyor.
- Yeni sınırlar mevcut dosyalara dokunmaz.
- 0.5 kontrolü gerçek boyutları gösterir; sınırlar ona göre ayarlanabilir.

### 3.5 `delete_account()`: yetkiler ve gerçekten çağrılabilir mi

- **Tanım** (`init.sql`): `security definer`, `search_path = ''`, gövdesi `delete from auth.users where id = (select auth.uid())`.
- **EXECUTE yetkisi:** `public` ve `anon`'dan alınmış, `authenticated`'a verilmiş. Bu yüzden **evet, çağrılabilir**: oturum açan her kullanıcı `POST /rest/v1/rpc/delete_account` ile çağırabilir. 0.2 kontrolü yetkileri production'da doğrular.
- **Fonksiyon içindeki yetkilendirme:**
  - Silinecek satır parametreden değil `auth.uid()`'den gelir. Yani yalnızca **çağıranın kendi** hesabı silinebilir.
  - Oturum yoksa `auth.uid()` boş olur ve hiçbir satır silinmez.
  - Başkasının hesabını silmek mümkün değil.
- **Asıl sorun:**
  - Bu yol storage temizliğini atlar. Edge function avatarları, günlük fotoğraflarını ve kimsenin kullanmadığı kapakları silip sonra `auth.admin.deleteUser` çağırıyor.
  - Bu SQL fonksiyonu ise yalnızca kullanıcıyı siliyor. Özel günlük fotoğrafları sahipsiz kalır, herkese açık avatar adresi çalışmaya devam eder. Bu bir silme hakkı (KVKK/GDPR) açığı.
  - Uygulama bu fonksiyonu çağırmıyor; edge function da çağırmıyor.
- **Öneri:** M1'de `revoke execute`, M3'te `drop`.
- **Deneyerek doğrulamadım,** çünkü çağırmak bir hesabı siler. Yerel bir stack'te deneme hesabıyla doğrulanabilir (bölüm 5).

Diğer SECURITY DEFINER fonksiyonlarının iç yetkilendirmesi:

| Fonksiyon | Yetki koşulu |
|---|---|
| `create_club`, `join_club`, `mark_seen` | `auth.uid()` boşsa hata ya da işlem yok |
| `start_club_book` | `is_club_owner` |
| `club_preview` | Geçerli bir kod gerekiyor |
| `admin_*` | Her sorguda `where is_admin()` |
| `fill_book_cover` | Adres ISBN'den kuruluyor, var olan kapak değişmiyor |
| `is_club_member`, `is_club_owner`, `is_admin` | Yalnızca çağıranın kendisi hakkında |
| `is_admin_account(uuid)` | Herhangi bir hesap hakkında yanıt veriyor (düşük risk; admin kimliği sorgulanabilir) |

Yeni fonksiyonlar (`private.*`, `club_progress`, `locked_note_markers`) yalnızca okur ve yalnızca `auth.uid()` ile çalışır.

### 3.6 Eski notların geçişi

- M1 her eski notu `legacy = true, shared = false` yapar. Görünürlük M2'ye kadar değişmez.
- OTA güncellemesindeki kart, eski notu olan yazara bir kez gösterilir (koşul: kendisine ait `legacy` bir not var).

| Seçim | Yapılan | Sonuç |
|---|---|---|
| "Paylaşmaya devam et" | `update notes set shared = true, legacy = false where user_id = me and legacy` | Arkadaşlar sayfasına gelince görür |
| "Gizli tut" | `update notes set legacy = false where user_id = me and legacy` | Yalnızca yazar görür |
| Seçim yok | Hiçbir şey | M2'den sonra gizli |

- İki seçim de mevcut "Owner updates" politikasıyla yapılır; yeni yetki gerekmez.
- Seçim cihazlar arasında aynıdır; kart, `legacy` not kalmayınca kendiliğinden kaybolur.

---

## 4. Eski ve yeni uygulama sürümleri birlikte

Güncellemeler EAS Update ile geliyor, `runtimeVersion: fingerprint`. Yani bir OTA güncellemesi yalnızca aynı native parmak izine sahip kurulumlara ulaşır. Native tarafı daha eski bir kurulum (eski bir TestFlight ya da App Store sürümü) eski JavaScript'te **süresiz** kalabilir. Bu yüzden her migration, eski sürümü en fazla **zayıflatmalı**, bozmamalı.

| | Eski sürüm (bugünkü JS) | Yeni sürüm (OTA) |
|---|---|---|
| **M1** | Değişiklik yok. Katalog düzenleme, post-it ve dosya boyutu sınırları eski sürümün yaptığı hiçbir işe takılmaz | Paylaşım anahtarı, kart, raf ayarı ve `club_progress` çalışır. Notlar, M2'ye kadar istemcide de `shared = true` ile süzülür |
| **M2** | Not düzenleyici hâlâ "arkadaşların görür" der ama not gizli kalır. Bu yanlış yönde bir sözdür; gizli içerik açılmaz. Arkadaş notları azalır. Görünmeyen raf "boş raf" görünür. Kulüp ilerlemesi geçici politika sayesinde çalışır. Arkadaş olmayana post-it hata verir ("kaydedilemedi" mesajı) | Tam davranış |
| **M3** | Kulüp ilerlemesinde, rafı görünmeyen üyeler 0 sayfa görünür | Etkilenmez |

---

## 5. Geri dönüş planı

Supabase migration'ları yalnızca ileri gider. Geri dönüş, önceki politikaları geri kuran yeni bir migration'dır. Kural: **geri dönüş hiçbir zaman kullanıcının seçtiğinden daha geniş bir erişim açmaz.**

| Ne bozulursa | Geri dönüş | Açmadığı şey |
|---|---|---|
| M2 notlar (ör. performans) | `using (user_id = auth.uid() or shared)`: arkadaş ve sayfa kapısı kalkar | Paylaşılmamış notlar hiçbir koşulda açılmaz |
| M2 raflar | `friends` geçici olarak `public` gibi değerlendirilir | `private` raflar kapalı kalır |
| M2 post-it | Eski INSERT politikası geri gelir | — |
| M1 katalog tetikleyicisi | `drop trigger books_guard` ve eski UPDATE politikası | — |
| M1 storage sınırları | `file_size_limit = null, allowed_mime_types = null` | — |
| M1 günlük tabloları | Önerilmez: geri dönüş günlüğü herkese açar. Sorun çıkarsa ilgili sorgu düzeltilir | — |
| Sütunlar (`shared`, `legacy`, `library_visibility`) | Silinmez; kullanıcı seçimlerini taşıyor | — |
| Uygulama | Önceki EAS Update yeniden yayınlanır. Eski JS, M1 ve M2 ile çalışır (tablo 4) | — |

- **Test:** Staging yok. Migration'ları production'dan önce yerel Supabase stack'inde (Docker gerekli) denemeyi öneriyorum.
- İki ya da üç deneme hesabı ve rol taklidiyle (`set local role authenticated; set local request.jwt.claims = ...`) SQL testleri yazarım. Örnek senaryolar:
  - arkadaş, tek taraflı takip ve yabancı not, raf ve post-it erişimi;
  - kulüp istisnası;
  - katalog tetikleyicisi;
  - `delete_account` yetkisi.

---

## 6. Etkilenecek uygulama dosyaları (OTA sürümü)

| Dosya | Değişiklik |
|---|---|
| [clubStore.ts](../src/features/club/clubStore.ts) | İlerleme `user_books` yerine `club_progress` RPC'sinden okunur |
| [feedStore.ts](../src/features/feed/feedStore.ts) | Arkadaş notları: `shared = true`, okurun kitaplarıyla sınırlı, `everyRow` ile sayfalı (1.000 sınırı da kalkar). Kilitli not işaretleri. `fetchFriendShelf`'te gizli raf durumu. `leavePostIt` hata mesajı |
| [PageNotes.tsx](../src/features/feed/PageNotes.tsx) | Bulanık satırlar not metninden değil işaretlerden çizilir |
| [book/[id].tsx](../src/app/book/[id].tsx) | Arkadaş notları ve kilitli işaretler. Post-it düğmesi yalnızca arkadaşta |
| [editors.tsx](../src/features/library/editors.tsx) | "Arkadaşlarımla paylaş" anahtarı (varsayılan kapalı), yeni metin |
| [libraryStore.ts](../src/features/library/libraryStore.ts) | `Note` türüne `shared` ve `legacy`. `saveNote` paylaşımı yazar. Eski notlar için toplu seçim fonksiyonu. **Dosyada commit edilmemiş kapak çalışman da var; dokunulmayacak** |
| Yeni: eski notlar kartı | Bir kez gösterilen kart. Yeri: raf ya da profilin üstü (Step 3 öncesi tasarımda netleşir) |
| [JournalPage.tsx](../src/features/journal/JournalPage.tsx) | Paylaşılan notta küçük işaret |
| [settings/index.tsx](../src/app/settings/index.tsx), [profileStore.ts](../src/features/profile/profileStore.ts) | "Rafımı kimler görebilir" (public / friends / private) |
| [friend/[id].tsx](../src/app/friend/[id].tsx), [postit.tsx](../src/app/postit.tsx) | Gizli ya da "yalnızca arkadaşlar" raf durumu, kitap sayısı gizleme, post-it yalnızca arkadaşa |
| Fotoğraf yükleme ([journal/[id].tsx](../src/app/journal/[id].tsx), [editors.tsx](../src/features/library/editors.tsx), [settings/profile.tsx](../src/app/settings/profile.tsx)) | Yüklemeden önce 2048 px'e küçültme. M3'teki 5 MB sınırının ön koşulu |

Değişmeyenler: admin ekranı (SECURITY DEFINER), widget, okuma günlüğü, istatistikler (yalnızca kendi verisini okur).
