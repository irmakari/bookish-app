-- A reader's wish list: books they would like to read or own one day,
-- kept apart from their shelf.
create table public.wishlist (
  user_id uuid not null references auth.users on delete cascade,
  book_id text not null references public.books on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

alter table public.wishlist enable row level security;

create policy "Readers see their own wish list"
  on public.wishlist for select to authenticated using (user_id = (select auth.uid()));

create policy "Readers add to their own wish list"
  on public.wishlist for insert to authenticated with check (user_id = (select auth.uid()));

create policy "Readers take from their own wish list"
  on public.wishlist for delete to authenticated using (user_id = (select auth.uid()));

-- Books the app suggests when a reader asks what to read next, by mood,
-- with a line on what each is about. Kept by the editors from the
-- dashboard; readers only read it.
create table public.picks (
  book_id text primary key references public.books on delete cascade,
  moods text[] not null default '{}'
    check (moods <@ array['huzunlu', 'merak', 'hafif', 'yogun', 'komik']::text[]),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);

alter table public.picks enable row level security;

create policy "Signed-in readers see the picks"
  on public.picks for select to authenticated using (true);

-- The first picks: the books the app ships with. They go into the shared
-- catalogue first, unless someone has already shelved them.
insert into public.books (id, title, author, pages, format, spine, ink, spine_style, year, publisher, moods)
values
  ('kurk-mantolu-madonna', 'Kürk Mantolu Madonna', 'Sabahattin Ali', 160, 'standard', '#8E2F2A', '#F3E3C8', 'banded', 1943, 'Yapı Kredi Yayınları', array[]::text[]),
  ('tutunamayanlar', 'Tutunamayanlar', 'Oğuz Atay', 724, 'tall', '#1F2A36', '#E9C46A', 'classic', 1972, 'İletişim Yayınları', array[]::text[]),
  ('icimizdeki-seytan', 'İçimizdeki Şeytan', 'Sabahattin Ali', 264, 'standard', '#2E4A3B', '#EBDDC3', 'plain', 1940, 'Yapı Kredi Yayınları', array[]::text[]),
  ('saatleri-ayarlama', 'Saatleri Ayarlama Enstitüsü', 'Ahmet Hamdi Tanpınar', 382, 'tall', '#C8A15A', '#2A1F1A', 'classic', 1961, 'Dergâh Yayınları', array[]::text[]),
  ('masumiyet-muzesi', 'Masumiyet Müzesi', 'Orhan Pamuk', 592, 'tall', '#D9C7A7', '#7A2E2E', 'banded', 2008, 'Yapı Kredi Yayınları', array[]::text[]),
  ('semaver', 'Semaver', 'Sait Faik Abasıyanık', 128, 'pocket', '#5E8C8A', '#F6EEDC', 'plain', 1936, 'Yapı Kredi Yayınları', array[]::text[]),
  ('ask', 'Aşk', 'Elif Şafak', 420, 'standard', '#B5485D', '#FBEFE6', 'plain', 2009, 'Doğan Kitap', array[]::text[]),
  ('kar', 'Kar', 'Orhan Pamuk', 436, 'standard', '#E8E4DA', '#2B3A55', 'banded', 2002, 'Yapı Kredi Yayınları', array[]::text[]),
  ('tehlikeli-oyunlar', 'Tehlikeli Oyunlar', 'Oğuz Atay', 480, 'tall', '#3A2E4F', '#E3B5A4', 'plain', 1973, 'İletişim Yayınları', array[]::text[]),
  ('huzur', 'Huzur', 'Ahmet Hamdi Tanpınar', 416, 'standard', '#4F6D8A', '#F1E6D2', 'classic', 1949, 'Dergâh Yayınları', array[]::text[]),
  ('sefiller', 'Sefiller', 'Victor Hugo', 1488, 'tall', '#6B2D2D', '#D9B25F', 'classic', 1862, 'İş Bankası Kültür', array[]::text[]),
  ('kucuk-prens', 'Küçük Prens', 'Antoine de Saint-Exupéry', 112, 'pocket', '#F0C987', '#28426B', 'plain', 1943, 'Can Yayınları', array[]::text[]),
  ('suc-ve-ceza', 'Suç ve Ceza', 'Fyodor Dostoyevski', 687, 'tall', '#262321', '#C9A46A', 'classic', 1866, 'İş Bankası Kültür', array[]::text[]),
  ('bir-gun-tek-basina', 'Bir Gün Tek Başına', 'Vüs''at O. Bener', 224, 'pocket', '#A3B18A', '#2A2F22', 'plain', 1984, 'Yapı Kredi Yayınları', array[]::text[]),
  ('yuzyillik-yalnizlik', 'Yüzyıllık Yalnızlık', 'Gabriel García Márquez', 464, 'standard', '#D9822B', '#2C1B10', 'banded', 1967, 'Can Yayınları', array[]::text[]),
  ('puslu-kitalar-atlasi', 'Puslu Kıtalar Atlası', 'İhsan Oktay Anar', 240, 'standard', '#7D5A3C', '#F1DFC0', 'classic', 1995, 'İletişim Yayınları', array[]::text[]),
  ('dava', 'Dava', 'Franz Kafka', 256, 'pocket', '#9AA3A8', '#1E2225', 'plain', 1925, 'Can Yayınları', array[]::text[]),
  ('donusum', 'Dönüşüm', 'Franz Kafka', 96, 'pocket', '#C25B3F', '#FBE9DA', 'plain', 1915, 'Can Yayınları', array[]::text[]),
  ('beyaz-dis', 'Beyaz Diş', 'Jack London', 296, 'standard', '#EDE6D6', '#5B3A29', 'banded', 1906, 'İş Bankası Kültür', array[]::text[]),
  ('madame-bovary', 'Madame Bovary', 'Gustave Flaubert', 400, 'standard', '#5C7457', '#F2E3C6', 'classic', 1857, 'İş Bankası Kültür', array[]::text[]),
  ('calikusu', 'Çalıkuşu', 'Reşat Nuri Güntekin', 544, 'standard', '#C98F9B', '#3B1F27', 'plain', 1922, 'İnkılâp Kitabevi', array[]::text[]),
  ('benim-adim-kirmizi', 'Benim Adım Kırmızı', 'Orhan Pamuk', 472, 'standard', '#A3262A', '#F2D8A8', 'banded', 1998, 'Yapı Kredi Yayınları', array[]::text[]),
  ('aylak-adam', 'Aylak Adam', 'Yusuf Atılgan', 184, 'pocket', '#E3D5B8', '#3B2A20', 'banded', 1959, 'Yapı Kredi Yayınları', array[]::text[]),
  ('anayurt-oteli', 'Anayurt Oteli', 'Yusuf Atılgan', 136, 'pocket', '#3F5A63', '#F0E2C8', 'plain', 1973, 'Yapı Kredi Yayınları', array[]::text[]),
  ('sinekli-bakkal', 'Sinekli Bakkal', 'Halide Edib Adıvar', 384, 'standard', '#9C5B3B', '#F6E7CF', 'classic', 1936, 'Can Yayınları', array[]::text[]),
  ('kuyucakli-yusuf', 'Kuyucaklı Yusuf', 'Sabahattin Ali', 232, 'standard', '#6E3B2E', '#F1DDBF', 'banded', 1937, 'Yapı Kredi Yayınları', array['huzunlu', 'yogun']::text[]),
  ('bir-bilim-adaminin-romani', 'Bir Bilim Adamının Romanı', 'Oğuz Atay', 296, 'standard', '#2F3E46', '#E8D5A9', 'classic', 1975, 'İletişim Yayınları', array['merak', 'yogun']::text[]),
  ('mai-ve-siyah', 'Mai ve Siyah', 'Halit Ziya Uşaklıgil', 344, 'standard', '#284B63', '#F2E8CF', 'classic', 1897, 'Can Yayınları', array['huzunlu']::text[]),
  ('ince-memed', 'İnce Memed', 'Yaşar Kemal', 436, 'standard', '#A44A3F', '#F6E7CB', 'banded', 1955, 'Yapı Kredi Yayınları', array['yogun', 'merak']::text[]),
  ('kafamda-bir-tuhaflik', 'Kafamda Bir Tuhaflık', 'Orhan Pamuk', 480, 'tall', '#E6B655', '#3A2A1E', 'plain', 2014, 'Yapı Kredi Yayınları', array['merak']::text[]),
  ('yaban', 'Yaban', 'Yakup Kadri Karaosmanoğlu', 216, 'pocket', '#7C8B5A', '#F4EBD6', 'plain', 1932, 'İletişim Yayınları', array['huzunlu', 'yogun']::text[]),
  ('yabanci', 'Yabancı', 'Albert Camus', 112, 'pocket', '#D8D2C2', '#1F1F1F', 'banded', 1942, 'Can Yayınları', array['merak', 'yogun']::text[]),
  ('korluk', 'Körlük', 'José Saramago', 336, 'standard', '#F2F0EA', '#9B2226', 'plain', 1995, 'Kırmızı Kedi', array['yogun', 'merak']::text[]),
  ('fareler-ve-insanlar', 'Fareler ve İnsanlar', 'John Steinbeck', 112, 'pocket', '#B07D48', '#2A1F1A', 'plain', 1937, 'Sel Yayıncılık', array['huzunlu']::text[]),
  ('bulbulu-oldurmek', 'Bülbülü Öldürmek', 'Harper Lee', 360, 'standard', '#5E6B7A', '#F5E6C8', 'classic', 1960, 'Sel Yayıncılık', array['merak']::text[]),
  ('kasagi', 'Kaşağı', 'Ömer Seyfettin', 96, 'pocket', '#D47A4B', '#FFF4E3', 'plain', 1919, 'Can Yayınları', array['huzunlu', 'hafif']::text[]),
  ('nasreddin-hoca', 'Nasreddin Hoca Fıkraları', 'Derleme', 144, 'pocket', '#E9C46A', '#5B3A29', 'banded', 1950, 'İş Bankası Kültür', array['komik', 'hafif']::text[])
on conflict (id) do nothing;

insert into public.picks (book_id, moods, note)
values
  ('kurk-mantolu-madonna', array['huzunlu']::text[], 'Berlin''de bir resim sergisinde başlayan, ömür boyu süren bir aşk.'),
  ('tutunamayanlar', array['yogun', 'komik']::text[], 'Hem güldüren hem yoran, Türk romanının en cesur kitaplarından.'),
  ('icimizdeki-seytan', array['huzunlu', 'merak']::text[], 'İnsanın kendi zaaflarıyla hesaplaşması.'),
  ('saatleri-ayarlama', array['komik', 'merak']::text[], 'Bürokrasiye ince ince gülen bir hiciv.'),
  ('masumiyet-muzesi', array['huzunlu', 'yogun']::text[], 'Bir aşkın eşyalarla tutulan uzun hikâyesi.'),
  ('semaver', array['hafif', 'huzunlu']::text[], 'Kısa, sıcak İstanbul öyküleri.'),
  ('ask', array['hafif', 'merak']::text[], 'Bugünün hikâyesiyle Mevlana ile Şems''in hikâyesi iç içe.'),
  ('kar', array['yogun', 'merak']::text[], 'Kar altında yolları kapanan Kars''ta bir şairin günleri.'),
  ('tehlikeli-oyunlar', array['yogun', 'komik']::text[], 'Bir gecekonduda kendi oyununu oynayan bir adam.'),
  ('huzur', array['huzunlu', 'yogun']::text[], 'İstanbul, musiki ve savaşın eşiğinde bir aşk.'),
  ('sefiller', array['yogun', 'huzunlu']::text[], 'Uzun ama her sayfasının karşılığını veren dev bir roman.'),
  ('kucuk-prens', array['hafif', 'huzunlu']::text[], 'Bir oturuşta biter, uzun süre akılda kalır.'),
  ('suc-ve-ceza', array['yogun', 'merak']::text[], 'Bir cinayetin ardından vicdanın peşinde.'),
  ('bir-gun-tek-basina', array['yogun', 'huzunlu']::text[], 'Darbe yıllarında yalnız kalmış bir adamın iç sesi.'),
  ('yuzyillik-yalnizlik', array['merak', 'yogun']::text[], 'Bir ailenin kuşaklar boyu hikâyesi, büyülü bir kasabada.'),
  ('puslu-kitalar-atlasi', array['merak', 'komik']::text[], 'Rüyayla gerçeğin karıştığı fantastik bir İstanbul.'),
  ('dava', array['merak', 'yogun']::text[], 'Neyle suçlandığını hiç öğrenemeyen bir adam.'),
  ('donusum', array['merak']::text[], 'Bir sabah böceğe dönüşmüş olarak uyanan Gregor.'),
  ('beyaz-dis', array['merak', 'hafif']::text[], 'Kuzeyin vahşi doğasında bir kurt köpeğinin hayatı.'),
  ('madame-bovary', array['huzunlu']::text[], 'Hayalleriyle hayatı arasında sıkışmış bir kadın.'),
  ('calikusu', array['huzunlu', 'hafif']::text[], 'Anadolu''da öğretmenlik yapan Feride''nin hikâyesi.'),
  ('benim-adim-kirmizi', array['merak', 'yogun']::text[], 'Osmanlı nakkaşları arasında işlenen bir cinayet.'),
  ('aylak-adam', array['yogun', 'huzunlu']::text[], 'İstanbul sokaklarında aradığını arayan bir adam.'),
  ('anayurt-oteli', array['yogun', 'merak']::text[], 'Taşra kasabasında bir otel kâtibinin tekinsiz dünyası.'),
  ('sinekli-bakkal', array['huzunlu', 'merak']::text[], 'Bir İstanbul mahallesi ve Rabia''nın büyüyüşü.'),
  ('kuyucakli-yusuf', array['huzunlu', 'yogun']::text[], 'Taşrada bir sevda ve haksızlıkla örülü bir hayat.'),
  ('bir-bilim-adaminin-romani', array['merak', 'yogun']::text[], 'Oğuz Atay''ın hocası Mustafa İnan''ın hayatından bir roman.'),
  ('mai-ve-siyah', array['huzunlu']::text[], 'Edebiyatçı olmayı düşleyen genç bir adamın hayal kırıklıkları.'),
  ('ince-memed', array['yogun', 'merak']::text[], 'Toroslarda ağaya karşı dağa çıkan bir köylü.'),
  ('kafamda-bir-tuhaflik', array['merak']::text[], 'İstanbul sokaklarında boza satan Mevlut''un ömrü.'),
  ('yaban', array['huzunlu', 'yogun']::text[], 'Kurtuluş Savaşı yıllarında köye düşmüş bir aydın.'),
  ('yabanci', array['merak', 'yogun']::text[], 'Kayıtsızlığıyla herkesi şaşırtan Meursault.'),
  ('korluk', array['yogun', 'merak']::text[], 'Bir kenti saran beyaz körlük salgını.'),
  ('fareler-ve-insanlar', array['huzunlu']::text[], 'İki gezgin tarım işçisinin küçük bir hayali.'),
  ('bulbulu-oldurmek', array['merak']::text[], 'Küçük bir kızın gözünden bir kasabadaki dava.'),
  ('kasagi', array['huzunlu', 'hafif']::text[], 'Çocuklukta bir yalanın bıraktığı iz.'),
  ('nasreddin-hoca', array['komik', 'hafif']::text[], 'Her biri birkaç satırlık, kuşaklar boyu anlatılan fıkralar.')
on conflict (book_id) do nothing;
