-- Step 4: how a reading felt, picked by the reader when they log it.
--
-- One optional word per reading session. Sessions have been their owner's
-- alone since M1 (20261204000000), so nobody else sees a reader's moods;
-- challenge_progress() still shares only numbers.
--
-- The words are the reader's feelings, not a book's tone (books.moods,
-- used by picks, is a different list).

alter table public.reading_sessions
  add column mood text
  check (mood in ('merakli', 'huzurlu', 'duygulandim', 'heyecanli', 'dusunceli', 'sikildim'));
