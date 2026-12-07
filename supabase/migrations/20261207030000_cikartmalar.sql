-- Eight more stickers for the journal: a bookmark, the moon, a candle,
-- reading glasses, a pressed flower, a cat, and the words "spoiler!" and
-- "would reread". The kinds a sticker may be are widened to take them.
alter table public.journal_stickers drop constraint if exists journal_stickers_kind_check;
alter table public.journal_stickers add constraint journal_stickers_kind_check check (
  kind in (
    'star', 'heart', 'cried', 'coffee', 'tape', 'favourite', 'smile', 'leaf',
    'bookmark', 'moon', 'candle', 'glasses', 'flower', 'cat', 'spoiler', 'reread'
  )
);
